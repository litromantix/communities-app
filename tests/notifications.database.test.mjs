import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {readdir,readFile} from "node:fs/promises";
import {PGlite} from "@electric-sql/pglite";

test("notification delivery, ownership, and current-access checks in PostgreSQL",async t=>{
  const db=new PGlite();await db.waitReady;
  const admin=randomUUID(),member=randomUUID(),other=randomUUID(),platform=randomUUID(),outsider=randomUUID(),community=randomUUID(),event=randomUUID();
  async function user(id){await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);await db.exec("set local role authenticated");}
  async function root(){await db.exec("reset role");}
  async function denied(action,code="42501"){await db.exec("savepoint denied");try{await assert.rejects(action,e=>e.code===code);}finally{await db.exec("rollback to savepoint denied;release savepoint denied");}}
  async function check(name,body){await t.test(name,async()=>{await db.exec("begin");try{await body();}finally{await db.exec("rollback");}});}
  const feed=async()=>(await db.query("select * from public.list_notifications() ")).rows;
  const announce=()=>db.query("insert into public.community_announcements(community_id,author_id,title,body) values($1,$2,'A new update','Private announcement contents') returning id",[community,admin]);
  const note=()=>db.query("select public.save_event_note($1,'Private question: can I bring a friend?')",[event]);
  try{
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
      create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated,service_role;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;`);
    for(const file of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile(`supabase/migrations/${file}`,"utf8"));
    for(const id of [admin,member,other,platform,outsider])await db.query("insert into auth.users(id,email) values($1,$2)",[id,`${id}@ug.bilkent.edu.tr`]);
    await db.query("update public.profiles set is_platform_admin=true where id=$1",[platform]);
    await db.query("insert into public.communities(id,university_id,name,description,category,status,created_by) select $1,university_id,'Notification tests','A community for notification tests','other','approved',id from public.profiles where id=$2",[community,admin]);
    for(const [id,role] of [[admin,"admin"],[member,"member"],[other,"member"]])await db.query("insert into public.community_members(community_id,user_id,role) values($1,$2,$3)",[community,id,role]);
    await db.query("insert into public.community_events(id,community_id,created_by,title,description,location,starts_at) values($1,$2,$3,'Test meetup','Test event','Campus',now()+interval '1 day')",[event,community,admin]);
    await db.exec("delete from public.notifications");

    await check("new announcements notify members except the author and never outsiders",async()=>{
      await user(admin);await announce();assert.equal((await feed()).length,0);
      await user(member);assert.equal((await feed())[0].kind,"announcement");
      assert.ok(!JSON.stringify(await feed()).includes("Private announcement contents"));
      await user(other);assert.equal((await feed()).length,1);await user(outsider);assert.equal((await feed()).length,0);
      await db.exec("set local role anon");await denied(()=>db.query("select * from public.notifications"));
    });
    await check("clients cannot forge alerts, change their recipient, or mark someone else's alert read",async()=>{
      await user(admin);await announce();await user(member);const item=(await feed())[0];
      await denied(()=>db.query("insert into public.notifications(user_id,kind,community_id) values($1,'community_request',$2)",[member,community]));
      await denied(()=>db.query("update public.notifications set user_id=$1 where id=$2",[other,item.id]));
      await db.query("update public.notifications set read_at=now() where id=$1",[item.id]);assert.ok((await feed())[0].read_at);
      await db.query("update public.notifications set read_at=null where id=$1",[item.id]);assert.equal((await feed())[0].read_at,null);
      await user(other);assert.equal((await db.query("update public.notifications set read_at=now() where id=$1 returning id",[item.id])).rows.length,0);
    });
    await check("leaving, suspension, and deleting the source revoke access",async()=>{
      await user(admin);const announcement=(await announce()).rows[0].id;
      await user(member);assert.equal((await feed()).length,1);
      await root();await db.query("update public.communities set status='suspended' where id=$1",[community]);await user(member);assert.equal((await feed()).length,0);
      await root();await db.query("update public.communities set status='approved' where id=$1",[community]);await user(member);
      await db.query("delete from public.community_members where community_id=$1 and user_id=$2",[community,member]);assert.equal((await feed()).length,0);
      await user(other);assert.equal((await feed()).length,1);await user(admin);await db.query("delete from public.community_announcements where id=$1",[announcement]);await user(other);assert.equal((await feed()).length,0);
    });
    await check("event creation reaches members but edits and cancellation notify only attendees",async()=>{
      await user(admin);const second=(await db.query("insert into public.community_events(community_id,created_by,title,description,location,starts_at) values($1,$2,'Another event','Another meetup','Campus',now()+interval '2 days') returning id",[community,admin])).rows[0].id;
      await user(member);assert.equal((await feed())[0].kind,"event_created");
      await db.query("insert into public.community_event_rsvps(event_id,community_id,user_id) values($1,$2,$3)",[second,community,member]);
      await user(admin);await db.query("update public.community_events set location='Library' where id=$1",[second]);
      await db.query("update public.community_events set location='Library' where id=$1",[second]);
      await db.query("update public.community_events set status='cancelled' where id=$1",[second]);
      await user(member);assert.deepEqual((await feed()).map(n=>n.kind),["event_cancelled","event_updated","event_created"]);
      await user(other);assert.deepEqual((await feed()).map(n=>n.kind),["event_created"]);
    });
    await check("private questions and replies reach only their intended recipients",async()=>{
      await user(member);await note();assert.equal((await feed()).length,0);
      await user(admin);assert.equal((await feed())[0].kind,"event_note");assert.ok(!JSON.stringify(await feed()).includes("Private question"));
      const stamp=(await db.query("select updated_at::text as version from public.event_participant_notes where event_id=$1 and user_id=$2",[event,member])).rows[0].version;
      await db.query("select public.reply_to_event_note($1,$2,$3,'Private organizer reply')",[event,member,stamp]);
      await user(member);assert.equal((await feed())[0].kind,"event_reply");assert.ok(!JSON.stringify(await feed()).includes("Private organizer reply"));
      await user(other);assert.equal((await feed()).length,0);await user(platform);assert.equal((await feed()).length,0);
      await user(member);await db.query("select public.save_event_note($1,'')",[event]);assert.equal((await feed()).length,0);await user(admin);assert.equal((await feed()).length,0);
    });
    await check("community admin handover hides private note alerts from the former admin",async()=>{
      await user(member);await note();await user(admin);assert.equal((await feed()).length,1);
      await db.query("select public.transfer_community_admin($1,$2)",[community,other]);assert.equal((await feed()).length,0);
    });
    await check("new community requests notify platform admins and decisions notify creators",async()=>{
      await user(member);const request=(await db.query("insert into public.communities(university_id,created_by,name,description,category) select university_id,id,'Requested group','A requested community','other' from public.profiles where id=$1 returning id",[member])).rows[0].id;
      await user(platform);assert.equal((await feed())[0].kind,"community_request");await db.query("select public.review_community($1,true,null)",[request]);assert.equal((await feed()).length,0);
      await user(member);assert.equal((await feed())[0].kind,"community_review");await user(other);assert.equal((await feed()).length,0);
    });
    await check("admin-removal queue alerts require current platform privileges",async()=>{
      await root();await db.query("insert into public.removal_proposals(community_id,target_id,target_joined_at,target_was_admin,proposed_by,reason,eligible_count) select $1,$2,joined_at,true,$3,'A sufficiently detailed concern',2 from public.community_members where community_id=$1 and user_id=$2",[community,admin,member]);
      await db.exec("update public.removal_proposals set status='pending_review'");await user(platform);assert.equal((await feed())[0].kind,"admin_removal_review");
      await root();await db.query("update public.communities set status='suspended' where id=$1",[community]);await user(platform);assert.equal((await feed()).length,0);
      await root();await db.query("update public.communities set status='approved' where id=$1",[community]);await user(platform);assert.equal((await feed()).length,1);
      await root();await db.query("update public.profiles set is_platform_admin=false where id=$1",[platform]);await user(platform);assert.equal((await feed()).length,0);
    });
    await check("cursor pagination is bounded and handles equal timestamps without repeating rows",async()=>{
      await root();await db.query("insert into public.notifications(user_id,kind,community_id,event_id,created_at) select $1,'event_created',$2,$3,'2026-11-27T00:00:00Z' from generate_series(1,65)",[member,community,event]);
      await user(member);const first=await feed();assert.equal(first.length,31);const cursor=first[29];
      const second=(await db.query("select * from public.list_notifications($1,$2)",[cursor.created_at,cursor.id])).rows;
      assert.equal(second.length,31);assert.ok(second.every(row=>!first.slice(0,30).some(item=>item.id===row.id)));
    });
  }finally{await db.close();}
});
