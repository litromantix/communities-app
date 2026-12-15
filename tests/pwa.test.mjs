import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

function worker({offline=false}={}){
  const handlers={},deleted=[],fetches=[],assets=[],alerts=[],opened=[];let skipped=0,claimed=0;
  const fallback=new Response("Generic offline notice");
  const cache={addAll:async requests=>assets.push(...requests),match:async url=>url==="/offline.html"?fallback:undefined};
  const self={location:{origin:"https://comms.example"},registration:{showNotification:async(...args)=>alerts.push(args)},clients:{claim:async()=>{claimed++;},matchAll:async()=>[],openWindow:async url=>opened.push(url)},skipWaiting:async()=>{skipped++;},addEventListener:(name,fn)=>{handlers[name]=fn;}};
  class PublicRequest{constructor(url,options){this.url=new URL(url,self.location.origin).href;Object.assign(this,options);}}
  vm.runInNewContext(fs.readFileSync("public/sw.js","utf8"),{self,URL,Request:PublicRequest,Response,
    caches:{open:async()=>cache,keys:async()=>["bilkent-comms-pwa-v0","bilkent-comms-pwa-v1","bilkent-comms-pwa-v2","another-app"],delete:async name=>deleted.push(name)},
    fetch:async request=>{fetches.push(request);if(offline)throw new Error("offline");return new Response("Private response for this user");},
  });
  async function lifecycle(name,data){let promise;handlers[name]({data,waitUntil:value=>{promise=value;}});await promise;}
  async function request(path,{method="GET",mode="navigate"}={}){let response;handlers.fetch({request:{url:new URL(path,self.location.origin).href,method,mode},respondWith:promise=>{response=promise;}});return response?await response:undefined;}
  async function push(data){let pending;handlers.push({data:{json:()=>data},waitUntil:value=>{pending=value;}});await pending;}
  async function click(){let pending;handlers.notificationclick({notification:{close:()=>{},data:{url:"https://attacker.test"}},waitUntil:value=>{pending=value;}});await pending;}
  return{assets,deleted,fetches,lifecycle,request,push,click,alerts,opened,counts:()=>({skipped,claimed})};
}

test("PWA installation caches only public fallback files without credentials",async()=>{
  const s=worker();await s.lifecycle("install");assert.equal(s.assets.length,5);
  assert.ok(s.assets.every(request=>request.credentials==="omit"&&request.cache==="reload"));
  assert.ok(s.assets.every(request=>/^https:\/\/comms.example\/(offline.html|icons\/[^/]+\.png)$/.test(request.url)));
  assert.equal(s.counts().skipped,0);
});
test("activation deletes only older app caches and updates activate on explicit approval",async()=>{
  const s=worker();await s.lifecycle("activate");assert.deepEqual(s.deleted,["bilkent-comms-pwa-v0","bilkent-comms-pwa-v1"]);assert.equal(s.counts().claimed,1);
  await s.lifecycle("message",{type:"unrelated"});assert.equal(s.counts().skipped,0);
  await s.lifecycle("message",{type:"SKIP_WAITING"});assert.equal(s.counts().skipped,1);
});
test("private navigations use the network without writing to the offline cache",async()=>{
  const s=worker();const response=await s.request("/profile?private=1");assert.match(await response.text(),/Private response/);assert.equal(s.assets.length,0);
  assert.equal(await s.request("/communities/id?_rsc=secret",{mode:"cors"}),undefined);
  assert.equal(await s.request("/communities/id",{method:"POST"}),undefined);
  assert.equal(await s.request("https://project.supabase.co/rest/v1/profiles",{mode:"cors"}),undefined);
});
test("offline fallback is generic and authentication callbacks are never intercepted",async()=>{
  const s=worker({offline:true});assert.equal(await (await s.request("/admin")).text(),"Generic offline notice");
  for(const path of ["/auth/confirm?code=private","/login","/reset-password"]){assert.equal(await s.request(path),undefined);}
  assert.equal(s.assets.length,0);
});
test("phone previews stay generic and clicks only open the protected inbox",async()=>{
  const s=worker();await s.push({notificationId:"10000000-0000-4000-8000-000000000001",title:"Private community",body:"Private note",url:"https://attacker.test"});
  assert.equal(s.alerts[0][0],"Bilkent Comms");assert.equal(s.alerts[0][1].body,"You have a new notification. Open your inbox to view it.");
  assert.ok(!JSON.stringify(s.alerts).includes("Private"));assert.equal(s.assets.length,0);
  await s.click();assert.deepEqual(s.opened,["https://comms.example/notifications"]);
});
