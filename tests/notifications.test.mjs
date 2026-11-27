import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(path,dependencies={},globals={}){
  const exports={};const source=ts.transpileModule(fs.readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(source,{exports,...globals,require(name){if(!(name in dependencies))throw new Error(name);return dependencies[name];}});return exports;
}
const shared=load("lib/notifications/shared.ts");
const id="10000000-0000-4000-8000-000000000001";
function setup({signedIn=true,error=null,data={id},count=3}={}){
  const writes=[],refreshes=[],filters=[];
  const result={data,error,count};
  const chain={eq:(key,value)=>{filters.push([key,value]);return chain;},is:(key,value)=>{filters.push([key,value]);return chain;},select:()=>chain,maybeSingle:async()=>result,then:(resolve,reject)=>Promise.resolve(result).then(resolve,reject)};
  const actions=load("app/actions/notifications.ts",{
    "next/cache":{revalidatePath:path=>refreshes.push(path)},
    "@/lib/profile":{getCurrentProfile:async()=>signedIn?{id:"actual-user"}:null},
    "@/lib/supabase/server":{createClient:async()=>({from(table){assert.equal(table,"notifications");return{select:()=>chain,update:values=>{writes.push(values);return chain;}};}})},
  });
  return{...actions,writes,refreshes,filters};
}
test("notification counts and mutations are scoped to the signed-in user",async()=>{
  const guest=setup({signedIn:false});assert.equal((await guest.getNotificationNotice()).count,0);assert.ok((await guest.setNotificationRead(id)).error);assert.equal(guest.writes.length,0);
  const s=setup();assert.equal((await s.getNotificationNotice()).count,3);
  assert.ok((await s.setNotificationRead(id,true)).saved);assert.ok(s.writes[0].read_at);assert.ok(s.filters.some(([key,value])=>key==="user_id"&&value==="actual-user"));
  await s.setNotificationRead(id,false);assert.equal(s.writes[1].read_at,null);assert.ok(s.refreshes.includes("/notifications"));
});
test("invalid, unavailable and inaccessible notifications never report a successful mutation",async()=>{
  const invalid=setup();assert.ok((await invalid.setNotificationRead("bad")).error);assert.equal(invalid.writes.length,0);
  for(const config of [{data:null},{error:{message:"private database details"}}]){
    const s=setup(config);const result=await s.setNotificationRead(id);assert.ok(result.error);assert.doesNotMatch(result.error,/private database/);assert.equal(result.saved,undefined);assert.equal(s.refreshes.length,0);
  }
  const failed=setup({error:{message:"private"}});assert.equal((await failed.getNotificationNotice()).unavailable,true);assert.ok((await failed.markAllNotificationsRead()).error);
});
test("mark-all only updates the current user's unread notifications",async()=>{
  const s=setup();assert.ok((await s.markAllNotificationsRead()).saved);assert.equal(JSON.stringify(s.filters),JSON.stringify([["user_id","actual-user"],["read_at",null]]));assert.deepEqual(Object.keys(s.writes[0]),["read_at"]);
});
test("notification links lead to the correct protected content without accepting arbitrary URLs",()=>{
  const base={community_id:id,event_id:null,announcement_id:null};
  assert.equal(shared.notificationHref({...base,kind:"community_request"}),"/admin");
  assert.equal(shared.notificationHref({...base,kind:"admin_removal_review"}),"/admin#removal-reviews");
  assert.match(shared.notificationHref({...base,kind:"event_reply",event_id:id}),/\?event=.*#event-/);
  assert.equal(shared.notificationHref({...base,kind:"announcement",announcement_id:id}),`/communities/${id}#announcement-${id}`);
});
test("inbox controls mark unread items read, read items unread, and mark opened items read before navigating",async()=>{
  for(const [readAt,open,expected]of [[null,false,true],["2026-11-27",false,false],[null,true,true]]){
    const calls=[],pushes=[];const jsx=(type,props)=>({type,props});
    const controls=load("app/notifications/NotificationControls.tsx",{
      react:{useState:()=>[undefined,()=>{}],useTransition:()=>[false,fn=>fn()]},"react/jsx-runtime":{jsx,jsxs:jsx},
      "next/navigation":{useRouter:()=>({push:path=>pushes.push(path)})},"@/lib/notifications/shared":shared,
      "@/app/actions/notifications":{setNotificationRead:async(...args)=>{calls.push(args);return{saved:true};}},
    },{window:{dispatchEvent:()=>{}},Event:class Event{}});
    const item={id,kind:"event_reply",community_id:id,event_id:id,read_at:readAt,created_at:"2026-11-27",community_name:"Chess"};
    const tree=controls.NotificationItem({item,dateText:"Today"});
    function nodes(node){if(!node||typeof node!=="object")return[];return[node,...[node.props?.children].flat(Infinity).flatMap(nodes)];}
    const label=open?"Open":readAt?"Mark as unread":"Mark as read";
    const button=nodes(tree).find(n=>n.type==="button"&&n.props.children===label);
    await button.props.onClick();await new Promise(resolve=>setTimeout(resolve,0));
    assert.equal(calls[0][1],expected);assert.equal(pushes.length,open?1:0);
  }
});
