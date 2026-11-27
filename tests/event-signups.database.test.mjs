import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir,readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("event signup forms enforce validation and private answers in PostgreSQL",async t=>{
  const db=new PGlite();await db.waitReady;
  const admin=randomUUID(),member=randomUUID(),other=randomUUID(),platform=randomUUID(),community=randomUUID(),event=randomUUID();
  const questions=[{id:"equipment",label:"Do you need equipment?",required:true},{id:"experience",label:"Experience level?",required:false}];
  async function user(id){await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);await db.exec("set local role authenticated");}
  async function denied(action,code="42501"){await db.exec("savepoint denied");try{await assert.rejects(action,e=>e.code===code);}finally{await db.exec("rollback to savepoint denied;release savepoint denied");}}
  async function check(name,body){await t.test(name,async()=>{await db.exec("begin");try{await body();}finally{await db.exec("rollback");}});}
  async function register(answers={equipment:"Yes"}){return db.query("select public.register_for_event($1,$2::jsonb)",[event,JSON.stringify(answers)]);}
  try{
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
      create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated,service_role;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;`);
    for(const file of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile(`supabase/migrations/${file}`,"utf8"));
    for(const id of [admin,member,other,platform])await db.query("insert into auth.users(id,email) values($1,$2)",[id,`${id}@ug.bilkent.edu.tr`]);
    await db.query("update public.profiles set is_platform_admin=true where id=$1",[platform]);
    await db.query("insert into public.communities(id,university_id,name,description,category,status,created_by) select $1,university_id,'Signup tests','A community for signup tests','other','approved',id from public.profiles where id=$2",[community,admin]);
    for(const [id,role] of [[admin,"admin"],[member,"member"],[other,"member"]])await db.query("insert into public.community_members(community_id,user_id,role) values($1,$2,$3)",[community,id,role]);
    await db.query("insert into public.community_events(id,community_id,created_by,title,description,location,starts_at,signup_questions) values($1,$2,$3,'Equipment meetup','Play with us','Campus',now()+interval '1 day',$4::jsonb)",[event,community,admin,JSON.stringify(questions)]);

    await check("required answers cannot be skipped or bypassed through direct inserts",async()=>{
      await user(member);
      for(const answers of [{},{equipment:" \n "},{equipment:3},{equipment:"x".repeat(501)},{equipment:"Yes",unknown:"No"}])await denied(()=>register(answers),"22023");
      await denied(()=>db.query("insert into public.community_event_rsvps(event_id,community_id,user_id) values($1,$2,$3)",[event,community,member]));
      assert.equal((await db.query("select going_count from public.list_community_events($1)",[community])).rows[0].going_count,0);
    });
    await check("answers are visible to their author and current community admins only",async()=>{
      await user(member);await register();
      assert.equal((await db.query("select * from public.event_signup_answers")).rows.length,1);
      await user(other);assert.equal((await db.query("select * from public.event_signup_answers")).rows.length,0);
      assert.equal((await db.query("select my_answers from public.list_community_events($1)",[community])).rows[0].my_answers,null);
      await user(admin);assert.equal((await db.query("select * from public.event_signup_answers")).rows[0].answers.equipment,"Yes");
      await user(platform);assert.equal((await db.query("select * from public.event_signup_answers")).rows.length,0);await denied(()=>register());
      await db.exec("set local role anon");await denied(()=>register());
    });
    await check("updates are self-attributed and do not duplicate attendance",async()=>{
      await user(member);await register();await register({equipment:"No",experience:"Beginner"});
      const row=(await db.query("select user_id,answers from public.event_signup_answers")).rows[0];assert.equal(row.user_id,member);assert.equal(row.answers.equipment,"No");
      assert.equal((await db.query("select going_count,my_answers from public.list_community_events($1)",[community])).rows[0].going_count,1);
      await denied(()=>db.query("update public.event_signup_answers set answers='{}'"));
      await denied(()=>db.query("insert into public.event_signup_answers(event_id,community_id,user_id,answers) values($1,$2,$3,'{}')",[event,community,other]));
    });
    await check("admin handover changes answer access immediately",async()=>{
      await user(member);await register();await user(admin);
      await db.query("select public.transfer_community_admin($1,$2)",[community,other]);
      assert.equal((await db.query("select * from public.event_signup_answers")).rows.length,0);
      await user(other);assert.equal((await db.query("select * from public.event_signup_answers")).rows.length,1);
    });
    await check("questions freeze after signup but event details remain editable",async()=>{
      await user(member);await register();await user(admin);
      await denied(()=>db.query("update public.community_events set signup_questions='[]' where id=$1",[event]),"55000");
      assert.equal((await db.query("update public.community_events set location='Library' where id=$1 returning id",[event])).rows.length,1);
    });
    await check("cancelling attendance or leaving deletes answers",async()=>{
      await user(member);await register();await db.query("delete from public.community_event_rsvps where event_id=$1 and user_id=$2",[event,member]);
      assert.equal((await db.query("select * from public.event_signup_answers")).rows.length,0);
      await register();await db.query("delete from public.community_members where community_id=$1 and user_id=$2",[community,member]);
      await db.exec("reset role");assert.equal((await db.query("select * from public.event_signup_answers")).rows.length,0);
    });
    await check("cancelled, past and suspended events reject registrations",async()=>{
      for(const change of ["update public.community_events set status='cancelled'", "update public.community_events set starts_at=now()-interval '1 day'"]){
        await db.exec("savepoint state");await db.exec("reset role");await db.exec(change);await user(member);await denied(()=>register(),"55000");await db.exec("rollback to savepoint state");
      }
      await db.exec("reset role");await db.query("update public.communities set status='suspended' where id=$1",[community]);await user(member);await denied(()=>register());
    });
    await check("optional forms and question-free events still support attendance",async()=>{
      await user(admin);await db.query("update public.community_events set signup_questions='[]' where id=$1",[event]);await user(member);await register({});
      assert.equal((await db.query("select going_count from public.list_community_events($1)",[community])).rows[0].going_count,1);
    });
    await check("malformed or duplicate questions are rejected by the database",async()=>{
      await user(admin);
      for(const value of [{},[{id:"a",label:" ",required:true}],[questions[0],questions[0]],Array(6).fill(questions[0])]){
        await denied(()=>db.query("update public.community_events set signup_questions=$1::jsonb where id=$2",[JSON.stringify(value),event]),"23514");
      }
    });
  }finally{await db.close();}
});
