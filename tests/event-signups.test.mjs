import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(path,dependencies={}){
  const exports={};const source=ts.transpileModule(fs.readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(source,{exports,require(name){if(!(name in dependencies))throw new Error(`Unexpected dependency ${name}`);return dependencies[name];}});return exports;
}
const shared=load("lib/events/shared.ts");
const event={id:"event",community_id:"community",status:"scheduled",is_going:false,signup_questions:[{id:"equipment",label:"Equipment needed?",required:true}]};
function setup(result){
  const states=[],calls=[];let cursor=0;
  const jsx=(type,props)=>({type,props});
  const react={
    useState(initial){const index=cursor++;if(!(index in states))states[index]=initial;return[states[index],value=>{states[index]=typeof value==="function"?value(states[index]):value;}];},
    useActionState(fn,initial){const index=cursor++;if(!(index in states))states[index]=initial;return[states[index],async data=>{states[index]=await fn(states[index],data);},false];},
  };
  const components=load("app/communities/[id]/EventSignup.tsx",{
    react,"react/jsx-runtime":{jsx,jsxs:jsx},"@/app/components/AuthCard":{FormError:"error"},
    "@/app/actions/events":{setEventRsvp:async(...args)=>{calls.push(args);return result;},getEventSignupResponses:async()=>({responses:[],next:null})},
  });
  function render(){cursor=0;return components.AttendanceControl({event});}
  function nodes(node){if(!node||typeof node!=="object")return[];return[node,...[node.props?.children].flat(Infinity).flatMap(nodes)];}
  return{render,calls,nodes,button:label=>nodes(render()).find(n=>n.type==="button"&&n.props.children===label)};
}

test("events with a form ask questions before submitting attendance and preserve answers on failure",async()=>{
  const s=setup({error:"Please try again."});
  assert.equal(s.nodes(s.render()).filter(n=>n.type==="form").length,0);
  s.button("I'm going").props.onClick();
  const textarea=s.nodes(s.render()).find(n=>n.type==="textarea");
  assert.equal(textarea.props.required,true);assert.equal(textarea.props.maxLength,500);
  textarea.props.onChange({target:{value:"I need a board"}});
  const form=s.nodes(s.render()).find(n=>n.type==="form");
  const data=new FormData();data.set("equipment","I need a board");await form.props.action(data);
  assert.equal(s.calls[0][2],true);assert.equal(s.calls[0][3].equipment,"I need a board");
  const after=s.nodes(s.render());assert.equal(after.find(n=>n.type==="textarea").props.value,"I need a board");
  assert.equal(after.find(n=>n.type==="error"&&n.props.message).props.message,"Please try again.");
});

test("a successful form submission closes the form",async()=>{
  const s=setup({saved:true});s.button("I'm going").props.onClick();
  const data=new FormData();data.set("equipment","No equipment needed");
  await s.nodes(s.render()).find(n=>n.type==="form").props.action(data);
  assert.equal(s.nodes(s.render()).some(n=>n.type==="textarea"),false);
});

test("signup response reads require current community admin access, not platform status",async()=>{
  for(const signedIn of [false,true]){
    const reads=[];const actions=load("app/actions/events.ts",{
      "next/cache":{revalidatePath:()=>{}},"@/lib/events/shared":shared,
      "@/lib/profile":{getCurrentProfile:async()=>signedIn?{id:"platform",is_platform_admin:true}:null},
      "@/lib/supabase/server":{createClient:async()=>({rpc:async(name,args)=>{reads.push({name,args});return{data:false,error:null};},from(){throw new Error("Unauthorized table read");}})},
    });
    const result=await actions.getEventSignupResponses("community","event");
    assert.ok(result.error);assert.equal(result.responses.length,0);assert.equal(reads.length,signedIn?1:0);
  }
});
