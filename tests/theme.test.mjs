import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function setup({preference=null,systemDark=false,blocked=false}={}) {
  const values=new Map(preference===null?[]:[["bilkent-comms-theme",preference]]);
  const attributes=new Map(),events=new Map(),mediaEvents=new Set();
  const media={matches:systemDark,addEventListener:(_name,listener)=>mediaEvents.add(listener),removeEventListener:(_name,listener)=>mediaEvents.delete(listener)};
  const globals={exports:{},document:{documentElement:{setAttribute:(key,value)=>attributes.set(key,value),getAttribute:key=>attributes.get(key)}},
    localStorage:{getItem:key=>{if(blocked)throw Error("Storage blocked");return values.get(key)??null;},setItem:(key,value)=>{if(blocked)throw Error("Storage blocked");values.set(key,value);}},
    matchMedia:()=>media,Event:class{constructor(type){this.type=type;}},
    window:{matchMedia:()=>media,addEventListener:(name,fn)=>{if(!events.has(name))events.set(name,new Set());events.get(name).add(fn);},removeEventListener:(name,fn)=>events.get(name)?.delete(fn),dispatchEvent:event=>events.get(event.type)?.forEach(fn=>fn(event))},
  };
  const source=ts.transpileModule(fs.readFileSync("lib/theme.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(source,globals);
  return {theme:globals.exports,values,attributes,events,media,mediaEvents,
    bootstrap:()=>vm.runInNewContext(globals.exports.THEME_BOOTSTRAP,globals),
    storage:key=>globals.window.dispatchEvent({type:"storage",key}),
  };
}

test("theme bootstrap respects saved choices before hydration and otherwise follows the system",()=>{
  for(const [preference,systemDark,expected]of[[null,false,"light"],[null,true,"dark"],["light",true,"light"],["dark",false,"dark"],["invalid",true,"dark"]]){
    const s=setup({preference,systemDark});s.bootstrap();assert.equal(s.theme.getTheme(),expected);
  }
});
test("unavailable storage does not prevent applying a theme",()=>{
  const s=setup({blocked:true,systemDark:true});s.bootstrap();assert.equal(s.theme.getTheme(),"dark");
  s.theme.setTheme("light");assert.equal(s.theme.getTheme(),"light");
});
test("manual theme changes persist and notify mounted controls",()=>{
  const s=setup();s.bootstrap();let notifications=0;
  const unsubscribe=s.theme.subscribeTheme(()=>notifications++);
  const previous=notifications;s.theme.setTheme("dark");
  assert.equal(s.values.get(s.theme.THEME_STORAGE_KEY),"dark");assert.equal(s.theme.getTheme(),"dark");assert.ok(notifications>previous);
  unsubscribe();assert.equal(s.mediaEvents.size,0);assert.ok([...s.events.values()].every(listeners=>listeners.size===0));
});
test("system changes and other tabs update the theme without overriding an explicit preference",()=>{
  const s=setup();s.bootstrap();const unsubscribe=s.theme.subscribeTheme(()=>{});
  s.media.matches=true;s.mediaEvents.forEach(listener=>listener());assert.equal(s.theme.getTheme(),"dark");
  s.theme.setTheme("light");s.mediaEvents.forEach(listener=>listener());assert.equal(s.theme.getTheme(),"light");
  s.values.set(s.theme.THEME_STORAGE_KEY,"dark");s.storage(s.theme.THEME_STORAGE_KEY);assert.equal(s.theme.getTheme(),"dark");
  s.values.clear();s.media.matches=false;s.storage(null);assert.equal(s.theme.getTheme(),"light");unsubscribe();
});
test("the self-contained offline page shares the same preference bootstrap and fallback palette",()=>{
  const {theme}=setup();const html=fs.readFileSync("public/offline.html","utf8");
  assert.ok(html.includes(`<script>${theme.THEME_BOOTSTRAP}</script>`));
  assert.ok(html.includes(theme.THEME_FALLBACK_CSS));
});
