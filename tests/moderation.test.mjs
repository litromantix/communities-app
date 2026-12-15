import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
function load(path, dependencies={}) {
  const exports={};const code=ts.transpileModule(fs.readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(code,{exports,require(name){if(!(name in dependencies))throw new Error(`Unexpected dependency ${name}`);return dependencies[name];}});return exports;
}
const shared=load("lib/governance/shared.ts");const pagination=load("lib/moderation/shared.ts");
const id="10000000-0000-4000-8000-000000000001";
function setup({profile={id:"actual-admin",is_platform_admin:true},error=null}={}) {
  const calls=[],refreshes=[];
  const actions=load("app/actions/moderation.ts",{
    "next/cache":{ updateTag() {},revalidatePath:(...args)=>refreshes.push(args)},
    "@/lib/profile":{getCurrentProfile:async()=>profile},
    "@/lib/governance/shared":shared,
    "@/lib/supabase/server":{createClient:async()=>({rpc:async(name,args)=>{calls.push({name,args});return{error};}})},
  });return{...actions,calls,refreshes};
}
function form(overrides={}){const f=new FormData();for(const[k,v]of Object.entries({decision:"suspend",reason:" A platform rule violation requires review. ",confirmed:"yes",...overrides}))f.set(k,v);return f;}
test("moderation requires a valid action, reason and explicit confirmation",async()=>{
  const s=setup();for(const f of [form({decision:"approve"}),form({reason:"short"}),form({reason:"x".repeat(1001)}),form({confirmed:""})])assert.ok((await s.moderateCommunity(id,f)).error);
  assert.ok((await s.moderateCommunity("bad",form())).error);assert.equal(s.calls.length,0);
});
test("signed-out and non-platform-admin callers cannot moderate",async()=>{
  for(const profile of [null,{id:"community-admin",is_platform_admin:false}]){const s=setup({profile});assert.match((await s.moderateCommunity(id,form())).error,/Only platform admins/);assert.equal(s.calls.length,0);}
});
test("moderation ignores forged actor/status fields and refreshes all affected views",async()=>{
  const s=setup();assert.equal((await s.moderateCommunity(id,form({performed_by:"fake",communityId:"fake",status:"approved"}))).saved,true);
  assert.equal(JSON.stringify(s.calls),JSON.stringify([{name:"moderate_community",args:{target_community:id,decision:"suspend",explanation:"A platform rule violation requires review."}}]));
  assert.ok(s.refreshes.some(args=>args[0]===`/communities/${id}/votes`));assert.ok(s.refreshes.some(args=>args[0]==="/communities"));assert.ok(s.refreshes.some(args=>args[0]==="/profile"));
});
test("restoration uses the same protected RPC",async()=>{
  const s=setup();assert.equal((await s.moderateCommunity(id,form({decision:"restore"}))).saved,true);assert.equal(s.calls[0].args.decision,"restore");
});
test("denied or stale moderation never reports success or leaks provider errors",async()=>{
  for(const code of ["42501","55000","P0002","unknown"]){const s=setup({error:{code,message:"private database detail"}});const r=await s.moderateCommunity(id,form());assert.ok(r.error);assert.doesNotMatch(r.error,/private database detail/);assert.equal(r.saved,undefined);assert.equal(s.refreshes.length,0);}
});
test("moderation pagination rejects malformed or excessive page values",()=>{
  for(const value of [undefined,"bad","0","-1","1.5","100001",["2"]])assert.equal(pagination.moderationPage(value),1);
  assert.equal(pagination.moderationPage("3"),3);
});
