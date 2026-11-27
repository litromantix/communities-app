import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
const community="10000000-0000-4000-8000-000000000001",event="20000000-0000-4000-8000-000000000002",participant="30000000-0000-4000-8000-000000000003";
function setup({signedIn=true,allowed=false,error=null}={}){
  const calls=[],refreshes=[];const exports={};
  const dependencies={
    "next/cache":{revalidatePath:path=>refreshes.push(path)},
    "@/lib/profile":{getCurrentProfile:async()=>signedIn?{id:participant,is_platform_admin:true}:null},
    "@/lib/supabase/server":{createClient:async()=>({rpc:async(name,args)=>{calls.push({name,args});return{data:allowed,error};},from(){throw new Error("Unauthorized table read");}})},
  };
  const code=ts.transpileModule(fs.readFileSync("app/actions/event-notes.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(code,{exports,require:name=>{if(!(name in dependencies))throw new Error(name);return dependencies[name];}});
  return{...exports,calls,refreshes};
}
function form(values){const data=new FormData();for(const [key,value]of Object.entries(values))data.set(key,value);return data;}
test("notes are optional, self-attributed and never register event attendance",async()=>{
  const s=setup();assert.ok((await s.saveParticipantNote(community,event,{},form({message:" Can I bring a friend? ",user_id:"someone-else"}))).saved);
  assert.equal(s.calls[0].name,"save_event_note");assert.equal(s.calls[0].args.note,"Can I bring a friend?");assert.equal(s.calls[0].args.target_event,event);assert.equal(s.calls[0].args.user_id,undefined);
  await s.saveParticipantNote(community,event,{},form({message:""}));assert.equal(s.calls[1].args.note,"");
});
test("signed-out and invalid submissions never write",async()=>{
  const guest=setup({signedIn:false});assert.ok((await guest.saveParticipantNote(community,event,{},form({message:"Hello"}))).error);assert.equal(guest.calls.length,0);
  const s=setup();assert.ok((await s.saveParticipantNote(community,event,{},form({message:"x".repeat(1001)}))).error);
  assert.ok((await s.replyToParticipantNote(community,event,participant,"invalid",{},form({reply:"Yes"}))).error);assert.equal(s.calls.length,0);
});
test("private list reads require community admin access rather than platform status",async()=>{
  const s=setup();const result=await s.getParticipantNotes(community,event);assert.ok(result.error);assert.equal(result.notes.length,0);assert.equal(s.calls[0].name,"can_manage_community_announcements");
});
test("replies carry the displayed message version and stale failures never claim success",async()=>{
  const s=setup({error:{code:"55000",message:"private database details"}});
  const version="2026-11-27T12:00:00.123456Z";
  const result=await s.replyToParticipantNote(community,event,participant,version,{},form({reply:"Yes, bring a friend.",replied_by:"forged"}));
  assert.ok(result.error);assert.equal(result.saved,undefined);assert.doesNotMatch(result.error,/private database/);assert.equal(s.calls[0].args.expected_updated_at,version);assert.equal(s.calls[0].args.replied_by,undefined);assert.equal(s.refreshes.length,0);
});
