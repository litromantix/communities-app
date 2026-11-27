import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(path,dependencies,globals={}){
  const exports={};const source=ts.transpileModule(fs.readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(source,{exports,...globals,require:name=>{if(!(name in dependencies))throw new Error(name);return dependencies[name];}});return exports;
}
function nodes(node){if(!node||typeof node!=="object")return[];return[node,...[node.props?.children].flat(Infinity).flatMap(nodes)];}
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
async function setup({choice="granted",saveError=false}={}){
  const states=[],trace=[],effects=[];let cursor=0,mounted=false;
  const subscription={toJSON:()=>({endpoint:"test"}),unsubscribe:async()=>{trace.push("unsubscribe");}};
  const registration={waiting:null,pushManager:{getSubscription:async()=>null,subscribe:async options=>{trace.push("subscribe");assert.equal(options.userVisibleOnly,true);return subscription;}}};
  const notification={permission:"default",requestPermission:async()=>{trace.push("permission");return choice;}};
  const jsx=(type,props)=>({type,props});
  const loaded=load("app/notifications/PushControls.tsx",{
    react:{useState(initial){const index=cursor++;if(!(index in states))states[index]=initial;return[states[index],value=>{states[index]=value;}];},useEffect(fn){if(!mounted)effects.push(fn);}},
    "react/jsx-runtime":{jsx,jsxs:jsx},"next/link":{},
    "@/lib/push/client":{readyPushRegistration:async()=>registration,pushApplicationKey:()=>new Uint8Array(65)},
    "@/app/actions/push":{getPushDeviceState:async()=>({enabled:false}),enablePushDevice:async()=>{trace.push("save");return saveError?{error:"Couldn't save device"}:{saved:true};},disablePushDevice:async()=>{trace.push("disable");return{saved:true};}},
  },{navigator:{userAgent:"Chrome",platform:"Linux",maxTouchPoints:0,serviceWorker:{}},Notification:notification,window:{isSecureContext:true,PushManager:{},Notification:notification,matchMedia:()=>({matches:false})}});
  function render(){cursor=0;return loaded.default({configured:true,publicKey:"public-key"});}
  render();mounted=true;const cleanup=effects.map(fn=>fn());await tick();
  const button=label=>nodes(render()).find(n=>n.type==="button"&&n.props.children===label);
  return{button,trace,render,cleanup:()=>cleanup.forEach(fn=>fn?.())};
}
test("push permission is requested only after an explicit tap, before subscription network work",async()=>{
  const s=await setup();try{
    assert.deepEqual(s.trace,[]);s.button("Enable phone notifications").props.onClick();await tick();
    assert.deepEqual(s.trace,["permission","subscribe","save"]);assert.ok(s.button("Disable on this device"));
    s.button("Disable on this device").props.onClick();await tick();assert.ok(s.trace.includes("disable"));assert.ok(s.button("Enable phone notifications"));
  }finally{s.cleanup();}
});
test("denying permission creates no device and failed enrollment removes the browser subscription",async()=>{
  const denied=await setup({choice:"denied"});try{denied.button("Enable phone notifications").props.onClick();await tick();assert.deepEqual(denied.trace,["permission"]);assert.equal(denied.button("Enable phone notifications").props.disabled,true);}finally{denied.cleanup();}
  const failed=await setup({saveError:true});try{failed.button("Enable phone notifications").props.onClick();await tick();assert.deepEqual(failed.trace,["permission","subscribe","save","unsubscribe"]);assert.ok(failed.button("Enable phone notifications"));}finally{failed.cleanup();}
});

test("device status clears enrollment after an account or Auth session changes",async()=>{
  let cleared=0;
  const actions=load("app/actions/push.ts",{
    "next/headers":{cookies:async()=>({get:()=>({value:"device"})})},"@/lib/profile":{getCurrentProfile:async()=>({id:"new-user"})},"@/lib/supabase/session-options":{},
    "@/lib/supabase/server":{createClient:async()=>({auth:{getClaims:async()=>({data:{claims:{session_id:"new-session"}},error:null})}})},
    "@/lib/push/server":{PUSH_DEVICE_COOKIE:"device",isUuid:()=>true,clearCurrentPushDevice:async()=>{cleared++;},pushAdmin:()=>({from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{user_id:"old-user",session_id:"old-session"},error:null})})})})})},
  });
  const state=await actions.getPushDeviceState();assert.equal(state.enabled,false);assert.equal(state.error,undefined);assert.equal(cleared,1);assert.ok(!JSON.stringify(state).includes("old-user"));
});
