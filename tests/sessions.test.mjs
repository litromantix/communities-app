import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import {createServerClient} from "@supabase/ssr";

function load(path,dependencies={},globals={}){
  const exports={};const code=ts.transpileModule(fs.readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(code,{exports,URL,Headers,...globals,require(name){if(!(name in dependencies))throw new Error(name);return dependencies[name];}});return exports;
}
const env={NEXT_PUBLIC_SUPABASE_URL:"https://session-test.supabase.co",NEXT_PUBLIC_SUPABASE_ANON_KEY:"test-key",NEXT_PUBLIC_SITE_URL:"https://comms.example"};
const policy=load("lib/supabase/session-options.ts",{},{process:{env}});

test("browser and server use the same long-lived cookie policy and the browser enables refresh",async()=>{
  const captured=[];
  const browser=load("lib/supabase/client.ts",{
    "@supabase/ssr":{createBrowserClient:(...args)=>{captured.push(args);return{};}},"./session-options":policy,
  },{process:{env}});
  browser.createClient();
  const server=load("lib/supabase/server.ts",{
    "next/headers":{cookies:async()=>({getAll:()=>[],set:()=>{}})},
    "@supabase/ssr":{createServerClient:(...args)=>{captured.push(args);return{};}},"./session-options":policy,
  },{process:{env}});
  await server.createClient();
  assert.equal(captured[0][2].cookieOptions,captured[1][2].cookieOptions);
  assert.equal(captured[0][2].cookieOptions.maxAge,400*86400);assert.equal(captured[0][2].cookieOptions.secure,true);
  assert.equal(captured[0][2].auth.persistSession,true);assert.equal(captured[0][2].auth.autoRefreshToken,true);
  assert.equal(captured[0][2].auth.detectSessionInUrl,false);
});

for(const {daysAway,revoked} of [{daysAway:0,revoked:false},{daysAway:11,revoked:false},{daysAway:11,revoked:true}])
test(`real SSR SDK ${revoked ? "rejects revoked refresh tokens" : "restores a persisted session"} after ${daysAway} days away`,async(t)=>{
  if(revoked)t.mock.method(console,"error",()=>{});
  const user={id:"10000000-0000-4000-8000-000000000001",aud:"authenticated",role:"authenticated",email:"test@ug.bilkent.edu.tr",app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};
  const token=expiry=>[Buffer.from(JSON.stringify({alg:"HS256",typ:"JWT"})).toString("base64url"),Buffer.from(JSON.stringify({sub:user.id,exp:expiry,aud:"authenticated",role:"authenticated"})).toString("base64url"),Buffer.from("test-signature").toString("base64url")].join(".");
  const storedAt=Date.now()-daysAway*86400000;
  const staleExpiry=Math.floor(storedAt/1000)-60;
  const stale={access_token:token(staleExpiry),refresh_token:"old-refresh-token",token_type:"bearer",expires_in:3600,expires_at:staleExpiry,user};
  // Model normal browser expiry: cookies kept at sign-in must survive the gap.
  const cookieExpiresAt=storedAt+policy.SESSION_COOKIE_OPTIONS.maxAge*1000;
  const jar=new Map(cookieExpiresAt>Date.now() ? [["sb-session-test-auth-token",`base64-${Buffer.from(JSON.stringify(stale)).toString("base64url")}`]] : []);
  const writes=[];let renewals=0;
  const fetch=async url=>{
    const address=new URL(String(url));
    if(address.pathname.endsWith("/token")){
      assert.equal(address.searchParams.get("grant_type"),"refresh_token");renewals++;
      if(revoked)return Response.json({code:"refresh_token_not_found",message:"Refresh token revoked"},{status:400});
      return Response.json({...stale,access_token:token(Math.floor(Date.now()/1000)+3600),refresh_token:"new-refresh-token",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600});
    }
    if(address.pathname.endsWith("/user"))return Response.json(user);
    throw new Error(`Unexpected mocked Auth endpoint ${address.pathname}`);
  };
  function client(){return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{
    cookieOptions:policy.SESSION_COOKIE_OPTIONS,global:{fetch},cookies:{getAll:()=>[...jar].map(([name,value])=>({name,value})),setAll(cookies){for(const cookie of cookies){writes.push(cookie);if(cookie.options.maxAge===0)jar.delete(cookie.name);else jar.set(cookie.name,cookie.value);}}},
  });}
  const first=await client().auth.getClaims();
  if(revoked){assert.ok(first.error);assert.equal(first.data,null);assert.equal(renewals,1);assert.equal(jar.size,0);return;}
  assert.equal(first.error,null);assert.equal(first.data.claims.sub,user.id);assert.equal(renewals,1);
  assert.ok(writes.some(cookie=>cookie.options.maxAge===400*86400&&cookie.options.sameSite==="lax"&&cookie.options.secure));
  const reopened=await client().auth.getClaims();assert.equal(reopened.data.claims.sub,user.id);assert.equal(renewals,1);
  assert.ok([...jar.values()].every(value=>!value.includes("password")));
});

test("logout requests local scope so separate devices are not globally signed out",async()=>{
  let scope;
  const actions=load("app/actions/auth.ts",{
    "@/lib/push/server":{clearCurrentPushDevice:async()=>{}},
    "next/headers":{},"next/navigation":{redirect:()=>{throw new Error("redirect");}},"@/lib/auth/routes":{},"@/lib/auth/recovery":{},
    "@/lib/supabase/server":{createClient:async()=>({auth:{signOut:async options=>{scope=options.scope;return{error:null};}}})},
  });
  await assert.rejects(actions.logout(),/redirect/);assert.equal(scope,"local");
});

test("temporary Auth errors return a private retry page without redirecting to login or clearing cookies",async()=>{
  function jar(){const values=[];return{getAll:()=>values,set(...args){values.push(typeof args[0]==="object"?args[0]:{name:args[0],value:args[1],...args[2]});}};}
  class NextResponse extends Response{
    constructor(body,options){super(body,options);this.cookies=jar();}
    static next(){return new NextResponse(null);}
    static redirect(){throw new Error("Unexpected login redirect during Auth outage");}
  }
  for(const error of [{status:503},{status:429},{name:"AuthRetryableFetchError"}]){
    const proxy=load("lib/supabase/proxy.ts",{
      "@/lib/theme":load("lib/theme.ts"),
      "next/server":{NextResponse},"@/lib/auth/routes":{},"./session-options":policy,
      "@supabase/ssr":{createServerClient:(_url,_key,{cookies})=>({auth:{getClaims:async()=>{cookies.setAll([{name:"session",value:"renewed",options:{maxAge:400*86400}}],{"Cache-Control":"private, no-store"});return{data:null,error};}}})},
    },{process:{env}});
    const url=new URL("https://comms.example/profile");url.clone=()=>new URL(url);
    const response=await proxy.updateSession({nextUrl:url,url:url.href,cookies:{getAll:()=>[],set:()=>{}}});
    assert.equal(response.status,503);assert.equal(response.headers.get("cache-control"),"private, no-store");
    assert.equal(response.cookies.getAll()[0].value,"renewed");assert.match(await response.text(),/couldn't check your sign-in/);
  }
});

test("session sync resumes refresh after returning online and does not reload on same-user token renewal",async()=>{
  const handlers=new Map();let callback,checks=0,refreshes=0,unsubscribed=false,cleanup;
  const router={refresh:()=>{refreshes++;}};
  const navigator={onLine:true};const document={visibilityState:"visible",addEventListener:(name,fn)=>handlers.set(name,fn),removeEventListener:name=>handlers.delete(name)};
  const client={auth:{onAuthStateChange:fn=>{callback=fn;return{data:{subscription:{unsubscribe:()=>{unsubscribed=true;}}}};},getSession:async()=>{checks++;throw new Error("temporary connection error");}}};
  const component=load("app/components/SessionSync.tsx",{
    react:{useEffect:fn=>{cleanup=fn();}},"next/navigation":{useRouter:()=>router},"@/lib/supabase/client":{createClient:()=>client},
  },{navigator,document,window:{addEventListener:(name,fn)=>handlers.set(name,fn),removeEventListener:name=>handlers.delete(name)}});
  component.default({userId:"actual-user"});await new Promise(resolve=>setTimeout(resolve,0));assert.equal(checks,1);assert.equal(refreshes,0);
  callback("TOKEN_REFRESHED",{user:{id:"actual-user"}});callback("SIGNED_IN",{user:{id:"actual-user"}});assert.equal(refreshes,0);
  navigator.onLine=false;await handlers.get("focus")();assert.equal(checks,1);navigator.onLine=true;await handlers.get("online")();assert.equal(checks,2);
  client.auth.getSession=async()=>{checks++;return{data:{session:null},error:null};};await handlers.get("focus")();assert.equal(refreshes,1);
  callback("SIGNED_OUT",null);assert.equal(refreshes,2);cleanup();assert.ok(unsubscribed);assert.equal(handlers.size,0);
});
