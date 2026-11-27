import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function setup({error,leaving=false,role="member"}={}){
  const calls=[],states=[];let cursor=0,opened=0,closed=0,focused=0,refIndex=0;
  const dialog={showModal(){opened++;},close(){closed++;}},trigger={focus(){focused++;}};
  const refs=[{current:dialog},{current:trigger}];
  const jsx=(type,props)=>({type,props});
  const dependencies={
    react:{useRef(){return refs[refIndex++];},useId:()=>"confirmation",
      useActionState(fn,initial){const index=cursor++;if(!(index in states))states[index]=initial;return[states[index],async()=>{states[index]=await fn(states[index]);},index===1&&leaving];}},
    "react/jsx-runtime":{jsx,jsxs:jsx},
    "@/app/actions/membership":{joinCommunity:async()=>{calls.push("join");return{};},leaveCommunity:async id=>{calls.push(id);return error?{error}:{};}},
  };
  const exports={};const source=ts.transpileModule(fs.readFileSync("app/communities/[id]/MembershipButton.tsx","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(source,{exports,require:name=>dependencies[name]});
  function render(){cursor=0;refIndex=0;return exports.default({communityId:"community",communityName:"Chess Club",role});}
  function nodes(node){if(!node||typeof node!=="object")return[];return[node,...[node.props?.children].flat(Infinity).flatMap(nodes)];}
  const find=(type,label)=>nodes(render()).find(n=>n.type===type&&(label===undefined||n.props.children===label));
  return{calls,find,nodes,render,counts:()=>({opened,closed,focused})};
}

test("Leave opens confirmation without submitting, and Stay does not remove membership",()=>{
  const s=setup();const leave=s.find("button","Leave");assert.equal(leave.props.type,"button");leave.props.onClick();
  assert.equal(s.counts().opened,1);assert.equal(s.calls.length,0);
  const stay=s.find("button","Stay in community");assert.equal(stay.props.autoFocus,true);stay.props.onClick();
  assert.equal(s.counts().closed,1);assert.equal(s.calls.length,0);
  s.find("dialog").props.onClose();assert.equal(s.counts().focused,1);
});
test("only confirming the leave form calls the server and failures keep the dialog open",async()=>{
  for(const error of [undefined,"You cannot leave right now."]){
    const s=setup({error});await s.find("form").props.action();assert.deepEqual(s.calls,["community"]);
    assert.equal(s.counts().closed,error?0:1);
    if(error)assert.equal(s.nodes(s.render()).find(n=>n.props?.role==="alert").props.children,error);
  }
});
test("pending confirmation disables both choices and prevents Escape dismissal",()=>{
  const s=setup({leaving:true});assert.equal(s.find("button","Stay in community").props.disabled,true);assert.equal(s.find("button","Leaving...").props.disabled,true);
  let prevented=false;s.find("dialog").props.onCancel({preventDefault(){prevented=true;}});assert.equal(prevented,true);
});
test("admins and non-members do not get leave controls",()=>{
  for(const role of ["admin",null]){const s=setup({role});assert.equal(s.find("dialog"),undefined);assert.equal(s.find("button","Leave"),undefined);}
});
