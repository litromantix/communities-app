import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir,readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
async function user(db,id){await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);await db.exec("set local role authenticated");}
async function root(db){await db.exec("reset role");}
async function denied(db,action,code="42501"){await db.exec("savepoint rejected");try{await assert.rejects(action,e=>e.code===code);}finally{await db.exec("rollback to savepoint rejected; release savepoint rejected");}}
async function fixture(db){
  const f={admin:randomUUID(),member:randomUUID(),other:randomUUID(),platform:randomUUID(),outsider:randomUUID(),community:randomUUID(),event:randomUUID()};
  for(const id of [f.admin,f.member,f.other,f.platform,f.outsider])await db.query("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)",[id,`${id}@ug.bilkent.edu.tr`,JSON.stringify({full_name:id})]);
  await db.query("update public.profiles set is_platform_admin=true where id=$1",[f.platform]);
  await db.query("insert into public.communities(id,university_id,name,description,category,status,created_by,reviewed_by,reviewed_at) select $1,university_id,$2,'An isolated moderation test community','other','approved',$3,$4,now() from public.profiles where id=$3",[f.community,`Moderation ${f.community}`,f.admin,f.platform]);
  for(const [id,role] of [[f.admin,"admin"],[f.member,"member"],[f.other,"member"]])await db.query("insert into public.community_members(community_id,user_id,role) values($1,$2,$3)",[f.community,id,role]);
  await db.query("insert into public.community_announcements(community_id,author_id,title,body) values($1,$2,'Welcome','An existing announcement')",[f.community,f.admin]);
  await db.query("insert into public.community_events(id,community_id,created_by,title,description,location,starts_at) values($1,$2,$3,'A future event','Existing event details','Campus',now()+interval '1 day')",[f.event,f.community,f.admin]);
  await db.query("insert into public.community_event_rsvps(event_id,community_id,user_id) values($1,$2,$3)",[f.event,f.community,f.member]);
  return f;
}
async function moderate(db,f,decision){await user(db,f.platform);await db.query("select public.moderate_community($1,$2,'A documented platform moderation reason.')",[f.community,decision]);}

test("PostgreSQL community moderation integration",async(t)=>{
  const db=new PGlite();await db.waitReady;
  try{
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
      create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated,service_role;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;`);
    for(const file of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile(`supabase/migrations/${file}`,"utf8"));
    async function check(name,body){await t.test(name,async()=>{await db.exec("begin");try{await body(await fixture(db));}finally{await db.exec("rollback");}});}
    await check("community admins, members and anonymous callers cannot suspend or restore",async(f)=>{
      for(const id of [f.admin,f.member,f.outsider]){await user(db,id);await denied(db,()=>db.query("select public.moderate_community($1,'suspend','A reason with enough detail.')",[f.community]));}
      await db.exec("set local role anon");await denied(db,()=>db.query("select public.moderate_community($1,'restore','A reason with enough detail.')",[f.community]));
    });
    await check("suspension hides discovery but shows members the reason and retains approval/membership data",async(f)=>{
      await moderate(db,f,"suspend");await root(db);
      const row=(await db.query("select * from public.communities where id=$1",[f.community])).rows[0];
      assert.equal(row.status,"suspended");assert.match(row.suspension_reason,/documented/);assert.equal(row.created_by,f.admin);assert.equal(row.reviewed_by,f.platform);assert.equal(row.member_count,3);
      assert.equal((await db.query("select * from public.community_members where community_id=$1",[f.community])).rows.length,3);
      await user(db,f.member);assert.equal((await db.query("select suspension_reason from public.communities where id=$1",[f.community])).rows.length,1);
      assert.equal((await db.query("select * from public.search_communities('','other')")).rows.length,0);
      await user(db,f.outsider);assert.equal((await db.query("select * from public.communities where id=$1",[f.community])).rows.length,0);
      await denied(db,()=>db.query("insert into public.community_members(community_id,user_id) values($1,$2)",[f.community,f.outsider]));
      await db.exec("set local role anon");assert.equal((await db.query("select * from public.communities where id=$1",[f.community])).rows.length,0);
    });
    await check("suspended communities block posts, events, settings, transfer and votes",async(f)=>{
      await moderate(db,f,"suspend");await user(db,f.admin);
      await denied(db,()=>db.query("insert into public.community_announcements(community_id,author_id,title,body) values($1,$2,'Not allowed','A new announcement')",[f.community,f.admin]));
      await denied(db,()=>db.query("insert into public.community_events(community_id,created_by,title,description,location,starts_at) values($1,$2,'Not allowed','A new event','Campus',now()+interval '1 day')",[f.community,f.admin]));
      assert.equal((await db.query("update public.communities set name='Changed name' where id=$1 returning id",[f.community])).rows.length,0);
      await denied(db,()=>db.query("select public.transfer_community_admin($1,$2)",[f.community,f.member]),"55000");
      await denied(db,()=>db.query("select public.propose_member_removal($1,$2,'A detailed community concern for review.')",[f.community,f.member]));
      await user(db,f.member);await denied(db,()=>db.query("insert into public.community_event_rsvps(event_id,community_id,user_id) values($1,$2,$3)",[f.event,f.community,f.other]));
      assert.equal((await db.query("select * from public.community_announcements where community_id=$1",[f.community])).rows.length,0);
      assert.equal((await db.query("select * from public.list_community_events($1)",[f.community])).rows.length,0);
    });
    await check("members can leave during suspension; restore retains remaining roles and content",async(f)=>{
      await moderate(db,f,"suspend");await user(db,f.member);
      assert.equal((await db.query("delete from public.community_members where community_id=$1 and user_id=$2 returning user_id",[f.community,f.member])).rows.length,1);
      await moderate(db,f,"restore");await root(db);
      const row=(await db.query("select * from public.communities where id=$1",[f.community])).rows[0];assert.equal(row.status,"approved");assert.equal(row.suspension_reason,null);assert.equal(row.suspended_at,null);assert.equal(row.member_count,2);
      assert.equal((await db.query("select role from public.community_members where community_id=$1 and user_id=$2",[f.community,f.admin])).rows[0].role,"admin");
      assert.equal((await db.query("select * from public.community_event_rsvps where event_id=$1",[f.event])).rows.length,0);
      await user(db,f.other);assert.equal((await db.query("select * from public.community_announcements where community_id=$1",[f.community])).rows.length,1);assert.equal((await db.query("select * from public.list_community_events($1)",[f.community])).rows.length,1);
      await user(db,f.outsider);await db.query("insert into public.community_members(community_id,user_id) values($1,$2)",[f.community,f.outsider]);
    });
    await check("history is server-attributed and private; stale actions do not create duplicate entries",async(f)=>{
      await moderate(db,f,"suspend");await denied(db,()=>db.query("select public.moderate_community($1,'suspend','Repeated stale suspension request.')",[f.community]),"55000");
      const history=(await db.query("select * from public.community_moderation_log where community_id=$1",[f.community])).rows;assert.equal(history.length,1);assert.equal(history[0].performed_by,f.platform);
      await user(db,f.admin);assert.equal((await db.query("select * from public.community_moderation_log")).rows.length,0);
      await denied(db,()=>db.query("insert into public.community_moderation_log(community_id,decision,reason,performed_by) values($1,'restore','A forged moderation record.',$2)",[f.community,f.admin]));
      await denied(db,()=>db.query("update public.communities set status='approved',suspension_reason=null where id=$1",[f.community]));
      await moderate(db,f,"restore");assert.equal((await db.query("select * from public.community_moderation_log where community_id=$1",[f.community])).rows.length,2);
      await denied(db,()=>db.query("select public.moderate_community($1,'restore','Repeated stale restoration request.')",[f.community]),"55000");
    });
    await check("moderation cannot bypass pending or rejected approval, or accept invalid actions",async(f)=>{
      await user(db,f.platform);await denied(db,()=>db.query("select public.moderate_community($1,'approve','A reason with enough detail.')",[f.community]),"22023");
      await denied(db,()=>db.query("select public.moderate_community($1,'suspend','short')",[f.community]),"22023");
      for(const status of ["pending","rejected"]){await root(db);await db.query("update public.communities set status=$1 where id=$2",[status,f.community]);await user(db,f.platform);await denied(db,()=>db.query("select public.moderate_community($1,'restore','Do not bypass approval review.')",[f.community]),"55000");}
    });
    await check("new requests use defaults and cannot spoof moderation fields",async(f)=>{
      await user(db,f.member);
      const uni=(await db.query("select university_id from public.profiles where id=$1",[f.member])).rows[0].university_id;
      const query="insert into public.communities(university_id,created_by,name,description,category) values($1,$2,$3,'A legitimate community request','other') returning status";
      const row=(await db.query(query,[uni,f.member,`Request ${randomUUID()}`])).rows[0];assert.equal(row.status,"pending");
      await denied(db,()=>db.query("insert into public.communities(university_id,created_by,name,description,category,suspension_reason) values($1,$2,'Forged request','A misleading community request','other','A fake reason')",[uni,f.member]));
    });
  }finally{await db.close();}
});
