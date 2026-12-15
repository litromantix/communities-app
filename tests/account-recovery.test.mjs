import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
function load(path, dependencies = {}, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path,"utf8"), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(code,{exports,URL,Headers,...globals,require(name){if(!(name in dependencies))throw new Error(`Unexpected dependency ${name}`);return dependencies[name];}});
  return exports;
}
const recovery=load("lib/auth/recovery.ts"), routes=load("lib/auth/routes.ts");
function form(values){const data=new FormData();for(const[k,v]of Object.entries(values))data.set(k,v);return data;}
function setup({emailError=null,userError=null,user={id:"user-1"},updateError=null,configured="https://comms.example",production=true,origin="https://untrusted.example"}={}){
  const calls=[],refreshes=[],redirects=[];
  const actions=load("app/actions/account-recovery.ts",{
    "next/headers":{headers:async()=>new Headers({origin})},
    "next/navigation":{redirect(path){redirects.push(path);throw new Error("redirect");}},
    "next/cache":{revalidatePath:(...args)=>refreshes.push(args)},
    "@/lib/auth/recovery":recovery,
    "@/lib/supabase/server":{createClient:async()=>({auth:{
      resetPasswordForEmail:async(...args)=>{calls.push({name:"reset",args});return{error:emailError};},
      resend:async(...args)=>{calls.push({name:"resend",args});return{error:emailError};},
      getUser:async()=>{calls.push({name:"getUser"});return{data:{user},error:userError};},
      updateUser:async(...args)=>{calls.push({name:"updateUser",args});return{error:updateError};},
    }})},
  },{process:{env:{NODE_ENV:production?"production":"development",NEXT_PUBLIC_SITE_URL:configured}}});
  return{...actions,calls,refreshes,redirects};
}

test("recovery pages are public without redirecting authenticated users away",()=>{
  for(const path of ["/forgot-password","/reset-password","/resend-verification"]){assert.equal(routes.isPublicPath(path),true);assert.equal(routes.isAuthPage(path),false);}
  assert.equal(routes.isPublicPath("/profile"),false);
});
test("callback redirects reject external, backslash, encoded slash and control-character destinations",()=>{
  for(const path of ["https://evil.test","//evil.test","/\\evil.test","/%5cevil.test","/%2f%2fevil.test","/\t/evil.test","/%0a/evil.test","/%ZZ"]){assert.equal(routes.safeNextPath(path),"/",path);}
  assert.equal(routes.safeNextPath("/communities?q=board%20games"),"/communities?q=board%20games");
});
test("email origin uses explicit configuration and only accepts loopback as a development fallback",()=>{
  assert.equal(recovery.authSiteOrigin("https://comms.example/path","https://evil.test",true),"https://comms.example");
  assert.equal(recovery.authSiteOrigin(undefined,"https://evil.test",false),null);
  assert.equal(recovery.authSiteOrigin(undefined,"http://localhost:3100",false),"http://localhost:3100");
  assert.equal(recovery.authSiteOrigin(undefined,"http://localhost:3000",true),null);
  assert.equal(recovery.authSiteOrigin("https://user:pass@comms.example",null,true),null);
});
test("invalid emails and missing production origin never send mail",async()=>{
  const s=setup();for(const email of ["bad","a@@x.test","x".repeat(255)])assert.ok((await s.requestPasswordReset({},form({email}))).error);
  assert.equal(s.calls.length,0);
  const missing=setup({configured:""});assert.ok((await missing.resendVerification({},form({email:"a@ug.bilkent.edu.tr"}))).error);assert.equal(missing.calls.length,0);
});
test("email requests normalize addresses and use the configured callbacks",async()=>{
  const s=setup();assert.equal((await s.requestPasswordReset({},form({email:" A@UG.BILKENT.EDU.TR "}))).sent,true);
  assert.equal(s.calls[0].args[0],"a@ug.bilkent.edu.tr");assert.equal(s.calls[0].args[1].redirectTo,"https://comms.example/auth/confirm?type=recovery");
  await s.resendVerification({},form({email:"a@ug.bilkent.edu.tr"}));
  assert.equal(s.calls[1].args[0].type,"signup");assert.equal(s.calls[1].args[0].options.emailRedirectTo,"https://comms.example/auth/confirm");
});
test("unknown and ineligible emails get neutral results; provider limits get a retry message",async()=>{
  for(const error of [null,{code:"user_not_found"},{code:"email_not_confirmed"}]){
    const s=setup({emailError:error});assert.equal((await s.requestPasswordReset({},form({email:"a@ug.bilkent.edu.tr"}))).sent,true);assert.equal((await s.resendVerification({},form({email:"a@ug.bilkent.edu.tr"}))).sent,true);
  }
  const s=setup({emailError:{status:429,message:"private details"}});const result=await s.requestPasswordReset({},form({email:"a@ug.bilkent.edu.tr"}));assert.match(result.error,/wait a few minutes/);assert.doesNotMatch(result.error,/private details/);
});
test("password validation never writes or returns password values",async()=>{
  for(const values of [{password:"short",confirmation:"short"},{password:"x".repeat(129),confirmation:"x".repeat(129)},{password:"valid-password",confirmation:"different"}]){
    const s=setup();const result=await s.resetPassword({},form(values));assert.ok(result.error);assert.equal(s.calls.length,0);assert.equal(result.values,undefined);
  }
});
test("missing or expired sessions cannot change passwords",async()=>{
  for(const config of [{user:null},{userError:{status:401}}]){
    const s=setup(config);assert.match((await s.resetPassword({},form({password:"new-password",confirmation:"new-password"}))).error,/expired/);assert.equal(s.calls.some(c=>c.name==="updateUser"),false);
  }
});
test("successful reset updates only the authenticated user and redirects without secrets",async()=>{
  const s=setup();await assert.rejects(s.resetPassword({},form({password:"new-password",confirmation:"new-password",user_id:"spoofed"})),/redirect/);
  assert.equal(JSON.stringify(s.calls[1].args),JSON.stringify([{password:"new-password"}]));
  assert.deepEqual(s.redirects,["/profile?passwordUpdated=1"]);assert.equal(s.refreshes.length,1);
});
test("failed password updates do not redirect or expose provider messages",async()=>{
  for(const code of ["same_password","weak_password","session_not_found","unknown"]){
    const s=setup({updateError:{code,message:"private"}});const result=await s.resetPassword({},form({password:"new-password",confirmation:"new-password"}));assert.ok(result.error);assert.doesNotMatch(result.error,/private/);assert.equal(s.redirects.length,0);
  }
});

function callback({otpError=null,codeError=null,redirectType=null}={}){
  const calls=[];
  const route=load("app/auth/confirm/route.ts",{
    "next/server":{NextResponse:{redirect:url=>({url:url.toString(),headers:new Headers()})}},
    "@/lib/auth/routes":routes,
    "@/lib/supabase/server":{createClient:async()=>({auth:{verifyOtp:async(args)=>{calls.push({name:"otp",args});return{error:otpError};},exchangeCodeForSession:async(...args)=>{calls.push({name:"code",args});return{data:{redirectType},error:codeError};}}})},
  });
  return{calls,get:url=>route.GET({nextUrl:new URL(url)})};
}
test("verified recovery hashes always lead to password reset, without forwarding tokens",async()=>{
  const s=callback();const response=await s.get("https://comms.example/auth/confirm?token_hash=secret&type=recovery&next=//evil.test");
  assert.equal(response.url,"https://comms.example/reset-password");assert.equal(s.calls[0].args.type,"recovery");assert.equal(response.headers.get("cache-control"),"no-store");assert.equal(response.headers.get("referrer-policy"),"no-referrer");
});
test("PKCE recovery uses SDK recovery metadata and forwards the flow identifier",async()=>{
  const s=callback({redirectType:"recovery"});const response=await s.get("https://comms.example/auth/confirm?code=secret&sb_flow_id=flow-1");
  assert.equal(response.url,"https://comms.example/reset-password");assert.equal(s.calls[0].args[1].flowId,"flow-1");
});
test("expired links lead to the appropriate request page",async()=>{
  const s=callback({otpError:{code:"otp_expired"},codeError:{code:"bad_code"}});
  assert.equal((await s.get("https://comms.example/auth/confirm?token_hash=secret&type=recovery")).url,"https://comms.example/forgot-password?error=recovery");
  assert.equal((await s.get("https://comms.example/auth/confirm?token_hash=secret&type=email")).url,"https://comms.example/resend-verification?error=verification");
  assert.equal((await s.get("https://comms.example/auth/confirm?code=secret&type=recovery")).url,"https://comms.example/forgot-password?error=recovery");
});
test("signup confirmation remains compatible and unsupported OTP types are rejected",async()=>{
  const s=callback();assert.equal((await s.get("https://comms.example/auth/confirm?token_hash=secret&type=email&next=/profile")).url,"https://comms.example/profile");
  const bad=callback();assert.match((await bad.get("https://comms.example/auth/confirm?token_hash=secret&type=sms")).url,/resend-verification/);assert.equal(bad.calls.length,0);
  assert.equal((await s.get("https://comms.example/auth/confirm?token_hash=secret&type=email&next=/%5cevil.test")).url,"https://comms.example/");
});

function proxy(signedIn){
  function jar(){const values=new Map();return{getAll:()=>[...values.values()],set(...args){const value=typeof args[0]==="object"?args[0]:{name:args[0],value:args[1],...args[2]};values.set(value.name,value);}};}
  const loadedProxy=load("lib/supabase/proxy.ts",{
    "@/lib/theme":load("lib/theme.ts"),
    "./session-options":load("lib/supabase/session-options.ts",{},{process:{env:{NEXT_PUBLIC_SITE_URL:"https://comms.example"}}}),
    "next/server":{NextResponse:{next:()=>({cookies:jar(),headers:new Headers(),url:null}),redirect:url=>({cookies:jar(),headers:new Headers(),url:url.toString()})}},
    "@/lib/auth/routes":routes,
    "@supabase/ssr":{createServerClient:(_url,_key,{cookies})=>({auth:{getClaims:async()=>{cookies.setAll([{name:"session",value:"refreshed",options:{httpOnly:true,path:"/"}}],{"Cache-Control":"private, no-store"});return{data:{claims:signedIn?{sub:"user-1"}:null}};}}})},
  },{process:{env:{NEXT_PUBLIC_SUPABASE_URL:"https://auth.example",NEXT_PUBLIC_SUPABASE_ANON_KEY:"public"}}});
  return path=>{const url=new URL(`https://comms.example${path}`);url.clone=()=>new URL(url);return loadedProxy.updateSession({nextUrl:url,url:url.toString(),cookies:jar()});};
}
test("proxy preserves refreshed cookies and cache headers on authentication redirects",async()=>{
  const response=await proxy(true)("/login");assert.equal(response.url,"https://comms.example/");assert.equal(response.cookies.getAll()[0].value,"refreshed");assert.equal(response.cookies.getAll()[0].httpOnly,true);assert.equal(response.headers.get("cache-control"),"private, no-store");
  const guest=await proxy(false)("/profile");assert.match(guest.url,/login\?next=%2Fprofile/);assert.equal(guest.cookies.getAll()[0].value,"refreshed");
});
test("proxy allows both signed-out recovery requests and signed-in reset forms",async()=>{
  for(const signedIn of [true,false])for(const path of ["/forgot-password","/reset-password","/resend-verification"])assert.equal((await proxy(signedIn)(path)).url,null);
});

test("shared event destinations survive the signed-out login redirect",async()=>{
  const path="/communities/20000000-0000-4000-8000-000000000002?event=10000000-0000-4000-8000-000000000001";
  const response=await proxy(false)(path);
  assert.equal(new URL(response.url).searchParams.get("next"),path);
  assert.equal(routes.safeNextPath(new URL(response.url).searchParams.get("next")),path);
  assert.equal(response.headers.get("cache-control"),"private, no-store");
});


test("existing signup uses canonical email redirects even with an untrusted request origin",async()=>{
  const sent=[];
  const actions=load("app/actions/auth.ts",{
    "@/lib/push/server":{clearCurrentPushDevice:async()=>{}},
    "next/headers":{headers:async()=>new Headers({origin:"https://untrusted.example"})},
    "next/navigation":{redirect:()=>{throw new Error("redirect");}},
    "@/lib/auth/routes":routes,
    "@/lib/auth/recovery":recovery,
    "@/lib/supabase/server":{createClient:async()=>({rpc:async()=>({data:"university-1",error:null}),auth:{signUp:async args=>{sent.push(args);return{error:null};}}})},
  },{process:{env:{NODE_ENV:"production",NEXT_PUBLIC_SITE_URL:"https://comms.example"}}});
  const result=await actions.signup({},form({fullName:"Student",email:"a@ug.bilkent.edu.tr",password:"valid-password"}));
  assert.equal(result.sentTo,"a@ug.bilkent.edu.tr");assert.equal(sent[0].options.emailRedirectTo,"https://comms.example/auth/confirm");
});
test("existing login cannot redirect through a backslash to another site",async()=>{
  const redirects=[];
  const actions=load("app/actions/auth.ts",{
    "@/lib/push/server":{clearCurrentPushDevice:async()=>{}},
    "next/headers":{headers:async()=>new Headers()},
    "next/navigation":{redirect:path=>{redirects.push(path);throw new Error("redirect");}},
    "@/lib/auth/routes":routes,
    "@/lib/auth/recovery":recovery,
    "@/lib/supabase/server":{createClient:async()=>({auth:{signInWithPassword:async()=>({error:null})}})},
  });
  await assert.rejects(actions.login({},form({email:"a@ug.bilkent.edu.tr",password:"valid-password",next:"/%5cevil.test"})),/redirect/);
  assert.deepEqual(redirects,["/"]);
});


test("explicit local production-build origins work without allowing deployed HTTP sites",()=>{
  for(const origin of ["http://localhost:3000","http://127.0.0.1:3100","http://[::1]:3000"])assert.equal(recovery.authSiteOrigin(origin,"https://untrusted.example",true),origin);
  for(const origin of ["http://comms.example","http://localhost.evil.test","http://192.168.1.5:3000"])assert.equal(recovery.authSiteOrigin(origin,null,true),null);
  assert.equal(recovery.authSiteOrigin(undefined,"http://localhost:3000",true),null);
});
test("a configured local production build can request recovery emails",async()=>{
  const s=setup({configured:"http://localhost:3000",production:true,origin:"http://localhost:3000"});
  assert.equal((await s.requestPasswordReset({},form({email:"a@ug.bilkent.edu.tr"}))).sent,true);
  assert.equal(s.calls[0].args[1].redirectTo,"http://localhost:3000/auth/confirm?type=recovery");
});
