import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

async function setup(){
  const states=[],refs=[],effects=[],posts=[];let cursor=0,refCursor=0,mounted=false,reloads=0;
  const workerEvents=new Map();
  const waiting={postMessage:value=>posts.push(value)};
  const registration={waiting,installing:null,addEventListener(){},removeEventListener(){}};
  const navigator={serviceWorker:{controller:{},register:async()=>registration,addEventListener:(name,fn)=>workerEvents.set(name,fn),removeEventListener:name=>workerEvents.delete(name)}};
  const jsx=(type,props)=>({type,props});
  const dependencies={react:{
    createContext:()=>({Provider:"provider"}),useContext:()=>({}),
    useState(initial){const index=cursor++;if(!(index in states))states[index]=initial;return[states[index],value=>{states[index]=value;}];},
    useRef(initial){const index=refCursor++;if(!(index in refs))refs[index]={current:initial};return refs[index];},
    useSyncExternalStore:()=>false,useEffect(fn){if(!mounted)effects.push(fn);},
  },"react/jsx-runtime":{jsx,jsxs:jsx}};
  const exports={};const source=ts.transpileModule(fs.readFileSync("app/components/PwaProvider.tsx","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(source,{exports,navigator,document:{readyState:"complete"},window:{isSecureContext:true,location:{reload:()=>{reloads++;}},addEventListener(){},removeEventListener(){}},process:{env:{NODE_ENV:"production"}},require:name=>dependencies[name]});
  function render(){cursor=0;refCursor=0;return exports.default({children:"App form"});}
  function nodes(node){if(!node||typeof node!=="object")return[];return[node,...[node.props?.children].flat(Infinity).flatMap(nodes)];}
  render();mounted=true;const cleanup=effects.map(fn=>fn());await new Promise(resolve=>setTimeout(resolve,0));
  const button=label=>nodes(render()).find(node=>node.type==="button"&&node.props.children===label);
  return{button,posts,reloads:()=>reloads,controllerChanged:()=>workerEvents.get("controllerchange")(),cleanup:()=>cleanup.forEach(fn=>fn?.())};
}

test("an available worker update never reloads a form without the user's approval",async()=>{
  const s=await setup();try{
    assert.ok(s.button("Update app"));s.controllerChanged();assert.equal(s.reloads(),0);assert.equal(s.posts.length,0);
    s.button("Later").props.onClick();assert.equal(s.button("Update app"),undefined);s.controllerChanged();assert.equal(s.reloads(),0);
  }finally{s.cleanup();}
});
test("Update app activates the waiting worker and reloads only after it takes control",async()=>{
  const s=await setup();try{
    s.button("Update app").props.onClick();assert.equal(s.posts[0].type,"SKIP_WAITING");assert.equal(s.reloads(),0);
    s.controllerChanged();assert.equal(s.reloads(),1);
  }finally{s.cleanup();}
});
