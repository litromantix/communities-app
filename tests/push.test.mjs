import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as crypto from "node:crypto";

function load(path,dependencies={},globals={}){
  const exports={};const source=ts.transpileModule(fs.readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(source,{exports,Buffer,URL,Response,...globals,require(name){if(!(name in dependencies))throw new Error(name);return dependencies[name];}});return exports;
}
const key=crypto.createECDH("prime256v1");key.generateKeys();
const subscription={endpoint:"https://fcm.googleapis.com/fcm/send/fixture",keys:{p256dh:key.getPublicKey().toString("base64url"),auth:crypto.randomBytes(16).toString("base64url")}};
const id="10000000-0000-4000-8000-000000000001";
const secret="a".repeat(64);
const env={NEXT_PUBLIC_VAPID_PUBLIC_KEY:subscription.keys.p256dh,VAPID_PRIVATE_KEY:key.getPrivateKey().toString("base64url"),VAPID_SUBJECT:"mailto:support@example.test",PUSH_DELIVERY_SECRET:secret,SUPABASE_SERVICE_ROLE_KEY:"test-service-key",NEXT_PUBLIC_SUPABASE_URL:"https://project.supabase.co"};
const server=load("lib/push/server.ts",{"server-only":{},"node:crypto":crypto,"@supabase/supabase-js":{},"next/headers":{},"@/lib/supabase/session-options":{}},{process:{env}});

test("push subscriptions accept browser keys and reject SSRF endpoints, credentials, ports, and invalid points",()=>{
  assert.equal(server.parseSubscription(subscription).endpoint,subscription.endpoint);
  for(const endpoint of ["http://fcm.googleapis.com/fcm/send/a","https://localhost/secret","https://127.0.0.1/secret","https://fcm.googleapis.com.attacker.test/path","https://fcm.googleapis.com:8443/path","https://user:pass@fcm.googleapis.com/path","https://fcm.googleapis.com/path#secret"]){assert.equal(server.parseSubscription({...subscription,endpoint}),null);}
  assert.equal(server.parseSubscription({...subscription,keys:{p256dh:"A".repeat(87),auth:subscription.keys.auth}}),null);
  assert.equal(server.parseSubscription({...subscription,keys:{...subscription.keys,auth:"bad"}}),null);
});
test("delivery authentication requires the configured bearer secret",()=>{
  assert.equal(server.pushConfigured(),true);assert.equal(server.authorizedPushRequest(`Bearer ${secret}`),true);
  for(const value of [null,"",`Bearer ${"b".repeat(64)}`,secret,"Bearer short"])assert.equal(server.authorizedPushRequest(value),false);
});

function delivery({status=null,claim=true}={}){
  const sends=[],calls=[],deletions=[];
  const job={notification_id:id,subscription_id:id,endpoint:subscription.endpoint,p256dh:subscription.keys.p256dh,auth_key:subscription.keys.auth,claim_token:id};
  const client={rpc:async(name,args)=>{calls.push({name,args});return{data:name==="claim_push_delivery"?(claim?[job]:[]):null,error:null};},from:()=>({delete:()=>({eq:async(column,value)=>{deletions.push({column,value});return{error:null};}})})};
  const loaded=load("lib/push/delivery.ts",{"server-only":{},"./server":{parseSubscription:server.parseSubscription,pushAdmin:()=>client},"web-push":{sendNotification:async(...args)=>{sends.push(args);if(status)throw{statusCode:status};}}},{process:{env}});
  return{...loaded,sends,calls,deletions};
}
test("the sender sends only an opaque notification ID and acknowledges a claimed delivery",async()=>{
  const s=delivery();assert.equal(await s.deliverPush(id),"sent");assert.equal(s.sends.length,1);
  assert.deepEqual(JSON.parse(s.sends[0][1]),{notificationId:id});assert.equal(s.sends[0][2].timeout,8000);
  assert.equal(s.calls.at(-1).args.token,id);assert.equal(s.calls.at(-1).args.outcome,"sent");
  const duplicate=delivery({claim:false});assert.equal(await duplicate.deliverPush(id),"skipped");assert.equal(duplicate.sends.length,0);
});
test("expired endpoints are removed, provider outages retry, and permanent failures stop",async()=>{
  for(const [status,outcome]of [[404,"skipped"],[410,"skipped"],[429,"retry"],[503,"retry"],[400,"failed"]]){
    const s=delivery({status});assert.equal(await s.deliverPush(id),outcome);
    if(outcome==="skipped")assert.equal(s.deletions[0].value,id);else assert.equal(s.calls.at(-1).args.outcome,outcome);
  }
});
test("webhook payloads cannot choose recipients or message content and unauthorized requests never run the worker",async()=>{
  const sent=[];
  const route=load("app/api/push/route.ts",{
    "@/lib/push/server":{authorizedPushRequest:server.authorizedPushRequest,isUuid:server.isUuid,pushConfigured:()=>true,pushAdmin:()=>({rpc:async()=>({data:[],error:null})})},
    "@/lib/push/delivery":{deliverPush:async value=>{sent.push(value);return"sent";}},
  });
  const body={type:"INSERT",schema:"public",table:"push_deliveries",record:{id,user_id:"forged",message:"Private text must be ignored"}};
  const request=(value,authorization)=>new Request("https://comms.example/api/push",{method:"POST",headers:{"content-type":"application/json",...(authorization?{authorization}:{})},body:JSON.stringify(value)});
  assert.equal((await route.POST(request(body))).status,401);assert.equal(sent.length,0);
  assert.equal((await route.POST(request({...body,table:"notifications"},`Bearer ${secret}`))).status,400);
  const response=await route.POST(request(body,`Bearer ${secret}`));assert.equal(response.status,200);assert.deepEqual(sent,[id]);assert.equal(response.headers.get("cache-control"),"private, no-store");
});
