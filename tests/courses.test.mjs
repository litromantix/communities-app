import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import {renderToStaticMarkup} from "react-dom/server";

function load(path,dependencies = {},globals = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path,"utf8"), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(source,{exports,...globals,require(name){if (!(name in dependencies)) throw new Error(name); return dependencies[name];}});
  return exports;
}
const shared = load("lib/courses/shared.ts",{}, {Intl});
const space = "10000000-0000-4000-8000-000000000001", exam = "20000000-0000-4000-8000-000000000002";
const form = values => {const data=new FormData();for(const [key,value] of Object.entries(values))data.set(key,value);return data;};
function setup({signedIn=true,error=null,data=space,deleted=[{space_id:space}]}={}) {
  const calls=[],refreshes=[],filters=[];
  const chain={delete:()=>chain,eq:(key,value)=>{filters.push([key,value]);return chain;},select:async()=>({data:deleted,error})};
  const actions=load("app/actions/courses.ts",{
    "next/navigation":{redirect:path=>{throw new Error(`REDIRECT:${path}`);}},
    "next/cache":{revalidatePath:path=>refreshes.push(path)},
    "@/lib/profile":{getCurrentProfile:async()=>signedIn?{id:"actual-student"}:null},
    "@/lib/supabase/server":{createClient:async()=>({rpc:async(name,args)=>{calls.push({name,args});return{data,error};},from:table=>{assert.equal(table,"course_members");return chain;}})},
    "@/lib/courses/shared":shared,
  });
  return {...actions,calls,refreshes,filters};
}

test("course normalization and score parsing reject blank, nonfinite and excess-precision input",()=>{
  for(const value of ["cs101"," CS 101 ","cs   101"])assert.equal(shared.normalizeCourseCode(value),"CS 101");
  for(const value of ["", " ","NaN","Infinity","1e2","-1","75.123","10001"])assert.equal(shared.parseScore(value),null);
  assert.equal(shared.parseScore("0"),0);assert.equal(shared.parseScore("75.25"),75.25);
  const values={code:"CS 101",title:"Programming",year:"2026",term:"fall",section:"1"};
  assert.equal(shared.validateCourse(values),null);
  for(const change of [{year:"2026.5"},{term:"winter"},{section:"1<script>"},{code:"bad"},{title:"\n\n\n"}])assert.ok(shared.validateCourse({...values,...change}));
  assert.equal(shared.courseLabel({academic_year:2027,term:"spring",section:""}),"Spring 2027 · All sections");
});

test("creating a course uses normalized metadata and the database-derived identity",async()=>{
  const s=setup();
  const data=form({code:"cs101",title:"Programming",year:"2026",term:"fall",section:" 1 ",user_id:"forged",university_id:"forged"});
  await assert.rejects(()=>s.createCourse({},data),new RegExp(`REDIRECT:/courses/${space}`));
  assert.equal(s.calls[0].name,"create_course_space");assert.equal(s.calls[0].args.course_code,"CS 101");
  assert.equal(s.calls[0].args.user_id,undefined);assert.equal(s.calls[0].args.university_id,undefined);
  assert.ok(s.refreshes.includes("/courses"));
  const duplicate=setup({error:{code:"23505"}});assert.match((await duplicate.createCourse({},data)).error,/already exist/);
  const guest=setup({signedIn:false});assert.ok((await guest.createCourse({},data)).error);assert.equal(guest.calls.length,0);
});

test("sharing and withdrawing require confirmation and never accept another student's identity",async()=>{
  const s=setup();
  assert.ok((await s.saveCourseScore(space,exam,{},form({score:"75"}))).error);assert.equal(s.calls.length,0);
  for(const score of ["", "NaN", "80.555"])assert.ok((await s.saveCourseScore(space,exam,{},form({score,confirmed:"yes"}))).error);
  assert.equal(s.calls.length,0);
  assert.ok((await s.saveCourseScore(space,exam,{},form({score:"0",confirmed:"yes",user_id:"another-student"}))).saved);
  assert.equal(s.calls[0].args.submitted_score,0);assert.equal(s.calls[0].args.share_confirmed,true);assert.equal(s.calls[0].args.user_id,undefined);
  assert.ok((await s.saveCourseScore(space,exam,{},form({intent:"withdraw",confirmed:"yes"}))).saved);
  assert.equal(s.calls[1].args.submitted_score,null);
  assert.ok(s.refreshes.every(path=>path===`/courses/${space}`));
  const denied=setup({error:{code:"42501",message:"private provider message"}});
  const result=await denied.saveCourseScore(space,exam,{},form({score:"75",confirmed:"yes"}));
  assert.ok(result.error);assert.equal(result.saved,undefined);assert.doesNotMatch(result.error,/private provider/);
  const guest=setup({signedIn:false});assert.ok((await guest.saveCourseScore(space,exam,{},form({score:"75",confirmed:"yes"}))).error);assert.equal(guest.calls.length,0);
});

test("exam creation validates marking scales and handles duplicates without fake success",async()=>{
  const s=setup();
  for(const maximum of ["0","-1","10001","100.005",""])assert.ok((await s.createCourseExam(space,{},form({title:"Midterm 1",maximum}))).error);
  assert.equal(s.calls.length,0);
  assert.ok((await s.createCourseExam(space,{},form({title:"Midterm 1",maximum:"50"}))).saved);
  assert.equal(s.calls[0].args.maximum,50);
  assert.ok((await setup({error:{code:"23505"}}).createCourseExam(space,{},form({title:"Midterm 1",maximum:"100"}))).error);
});

test("leaving is confirmed, scoped to the actual user, and checks that a row was removed",async()=>{
  const s=setup();assert.ok((await s.changeCourseMembership(space,true,{},form({}))).error);assert.equal(s.filters.length,0);
  assert.ok((await s.changeCourseMembership(space,true,{},form({confirmed:"yes",user_id:"forged"}))).saved);
  assert.equal(JSON.stringify(s.filters),JSON.stringify([["space_id",space],["user_id","actual-student"]]));
  const stale=setup({deleted:[]});assert.ok((await stale.changeCourseMembership(space,true,{},form({confirmed:"yes"}))).error);assert.equal(stale.refreshes.length,0);
  const join=setup();assert.ok((await join.changeCourseMembership(space,false,{},form({}))).saved);assert.equal(join.calls[0].name,"join_course_space");
});

test("score sharing UI requires named consent and always handles a zero score as shared",()=>{
  const forms=load("app/courses/CourseForms.tsx",{
    react:React,"react/jsx-runtime":jsxRuntime,
    "@/app/actions/courses":setup(),"@/lib/courses/shared":shared,
  });
  const examData={id:exam,title:"Midterm 1",max_score:100,my_score:0,shared_count:1,average_score:0};
  const html=renderToStaticMarkup(React.createElement(forms.ShareScoreForm,{spaceId:space,exam:examData}));
  assert.match(html,/Your current shared score is 0/);assert.match(html,/profile name/);assert.match(html,/Everyone who joins/);
  assert.match(html,/<input[^>]*type="checkbox"[^>]*required/);assert.match(html,/Update my shared score/);
  const remove=renderToStaticMarkup(React.createElement(forms.WithdrawScoreForm,{spaceId:space,examId:exam}));
  assert.match(remove,/value="withdraw"/);assert.match(remove,/Remove my score/);
});
