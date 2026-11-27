import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir,readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("private event participant notes and organizer replies",async t=>{
  const db=new PGlite();await db.waitReady;
  const admin=randomUUID(),member=randomUUID(),other=randomUUID(),platform=randomUUID(),community=randomUUID(),event=randomUUID();
  async function user(id){await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);await db.exec("set local role authenticated");}
  async function denied(action,code="42501"){await db.exec("savepoint denied");try{await assert.rejects(action,e=>e.code===code);}finally{await db.exec("rollback to savepoint denied;release savepoint denied");}}
  async function check(name,body){await t.test(name,async()=>{await db.exec("begin");try{await body();}finally{await db.exec("rollback");}});}
  const save=(message="Can I bring a friend?")=>db.query("select public.save_event_note($1,$2)",[event,message]);
  const version=async()=>(await db.query("select updated_at::text as version from public.event_participant_notes where event_id=$1 and user_id=$2",[event,member])).rows[0].version;
  const reply=(stamp,message="Yes, your friend can come.")=>db.query("select public.reply_to_event_note($1,$2,$3,$4)",[event,member,stamp,message]);
  try{
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
      create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated,service_role;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;`);
    for(const file of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile(`supabase/migrations/${file}`,"utf8"));
    for(const id of [admin,member,other,platform])await db.query("insert into auth.users(id,email) values($1,$2)",[id,`${id}@ug.bilkent.edu.tr`]);
    await db.query("update public.profiles set is_platform_admin=true where id=$1",[platform]);
    await db.query("insert into public.communities(id,university_id,name,description,category,status,created_by) select $1,university_id,'Participant notes','A community for testing notes','other','approved',id from public.profiles where id=$2",[community,admin]);
    for(const [id,role] of [[admin,"admin"],[member,"member"],[other,"member"]])await db.query("insert into public.community_members(community_id,user_id,role) values($1,$2,$3)",[community,id,role]);
    await db.query("insert into public.community_events(id,community_id,created_by,title,description,location,starts_at) values($1,$2,$3,'Campus meetup','Join us','Campus',now()+interval '1 day')",[event,community,admin]);
    await check("a participant can send preferences without registering attendance",async()=>{
      await user(member);await save(" I prefer pizza. ");
      const item=(await db.query("select * from public.list_community_events($1)",[community])).rows[0];
      assert.equal(item.my_note.message,"I prefer pizza.");assert.equal(item.going_count,0);assert.equal(item.is_going,false);assert.equal(item.note_count,1);
      await db.query("insert into public.community_event_rsvps(event_id,community_id,user_id) values($1,$2,$3)",[event,community,member]);
      await db.query("delete from public.community_event_rsvps where event_id=$1 and user_id=$2",[event,member]);
      assert.equal((await db.query("select * from public.event_participant_notes")).rows.length,1);
    });
    await check("only the author and current community admin can read the note",async()=>{
      await user(member);await save();assert.equal((await db.query("select * from public.event_participant_notes")).rows[0].user_id,member);
      await user(other);assert.equal((await db.query("select * from public.event_participant_notes")).rows.length,0);
      const row=(await db.query("select my_note,note_count from public.list_community_events($1)",[community])).rows[0];assert.equal(row.my_note,null);assert.equal(row.note_count,0);
      await user(admin);assert.equal((await db.query("select * from public.event_participant_notes")).rows.length,1);
      await user(platform);assert.equal((await db.query("select * from public.event_participant_notes")).rows.length,0);await denied(()=>save());
      await db.exec("set local role anon");await denied(()=>save());
    });
    await check("organizer replies are attributed and only admins can send them",async()=>{
      await user(member);await save();const stamp=await version();await denied(()=>reply(stamp));
      await user(admin);await reply(stamp);
      await user(member);const row=(await db.query("select reply,replied_by from public.event_participant_notes")).rows[0];assert.equal(row.replied_by,admin);assert.match(row.reply,/friend can come/);
      await denied(()=>db.query("update public.event_participant_notes set reply='Forged approval'"));
    });
    await check("edits clear prior approvals and stale replies cannot target a changed request",async()=>{
      await user(member);await save();const original=await version();await user(admin);await reply(original);
      const beforeEdit=await version();await user(member);await save("Can I bring five friends?");
      const row=(await db.query("select reply,replied_by from public.event_participant_notes")).rows[0];assert.equal(row.reply,null);assert.equal(row.replied_by,null);
      await user(admin);await denied(()=>reply(beforeEdit),"55000");await reply(await version(),"Please bring only one friend.");
    });
    await check("authors can remove their notes; leaving also removes them",async()=>{
      await user(member);await save();await save("");assert.equal((await db.query("select * from public.event_participant_notes")).rows.length,0);
      await save();await db.query("delete from public.community_members where community_id=$1 and user_id=$2",[community,member]);
      await db.exec("reset role");assert.equal((await db.query("select * from public.event_participant_notes")).rows.length,0);
    });
    await check("handover changes access and ordinary members cannot directly write another person's note",async()=>{
      await user(member);await save();await denied(()=>db.query("insert into public.event_participant_notes(event_id,community_id,user_id,message) values($1,$2,$3,'Forged')",[event,community,other]));
      await user(admin);await db.query("select public.transfer_community_admin($1,$2)",[community,other]);assert.equal((await db.query("select * from public.event_participant_notes")).rows.length,0);
      await denied(()=>reply(new Date().toISOString()));await user(other);assert.equal((await db.query("select * from public.event_participant_notes")).rows.length,1);await reply(await version());
    });
    await check("cancelled events block new notes and replies, but authors can remove an old note",async()=>{
      await user(member);await save();const stamp=await version();await user(admin);
      await db.query("update public.community_events set status='cancelled' where id=$1",[event]);await denied(()=>reply(stamp),"55000");
      await user(member);await denied(()=>save("A new request"),"55000");await save("");assert.equal((await db.query("select * from public.event_participant_notes")).rows.length,0);
    });
    await check("suspended communities and oversized messages are rejected",async()=>{
      await user(member);await denied(()=>save("x".repeat(1001)),"22023");
      await db.exec("reset role");await db.query("update public.communities set status='suspended' where id=$1",[community]);await user(member);await denied(()=>save());
    });
  }finally{await db.close();}
});
