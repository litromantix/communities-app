import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

async function user(db,id) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);
  await db.exec("set local role authenticated");
}
async function root(db) { await db.exec("reset role"); }
async function denied(db, action, code="42501") {
  await db.exec("savepoint denied");
  try { await assert.rejects(action, (error) => error.code===code); }
  finally { await db.exec("rollback to savepoint denied; release savepoint denied"); }
}
async function fixture(db) {
  const ids={a:randomUUID(),b:randomUUID(),c:randomUUID(),d:randomUUID(),platform:randomUUID(),outsider:randomUUID(),community:randomUUID()};
  for (const id of [ids.a,ids.b,ids.c,ids.d,ids.platform,ids.outsider]) await db.query("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)",[id,`${id}@ug.bilkent.edu.tr`,JSON.stringify({full_name:id})]);
  await db.query("update public.profiles set is_platform_admin=true where id=$1",[ids.platform]);
  await db.query("insert into public.communities(id,university_id,name,description,category,status,created_by) select $1,university_id,$2,'An isolated governance test community','other','approved',id from public.profiles where id=$3",[ids.community,`Test ${ids.community}`,ids.a]);
  for (const [id,role] of [[ids.a,"admin"],[ids.b,"member"],[ids.c,"member"],[ids.d,"member"]]) await db.query("insert into public.community_members(community_id,user_id,role) values($1,$2,$3)",[ids.community,id,role]);
  return ids;
}
async function propose(db,f,target=f.d) {
  await user(db,f.b);
  await db.query("select public.propose_member_removal($1,$2,'A sufficiently detailed community concern.')",[f.community,target]);
  await root(db);
  return (await db.query("select id from public.removal_proposals where community_id=$1",[f.community])).rows[0].id;
}
async function vote(db,f,p,id,support=true) { await user(db,id); await db.query("select public.cast_removal_vote($1,$2)",[p,support]); }
async function expire(db,p) { await root(db); await db.query("update public.removal_proposals set expires_at=now()-interval '1 second' where id=$1",[p]); }
async function status(db,p) { await root(db); return (await db.query("select status from public.removal_proposals where id=$1",[p])).rows[0].status; }

test("PostgreSQL governance integration", async (t) => {
  const db=new PGlite();
  await db.waitReady;
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth;
      create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated,service_role;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;`);
    for (const file of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort()) await db.exec(await readFile(`supabase/migrations/${file}`,"utf8"));
    async function check(name,body) {
      await t.test(name,async()=>{ await db.exec("begin"); try { const f=await fixture(db); await body(f); } finally { await db.exec("rollback"); } });
    }
    await check("ballots stay private; targets and late/rejoined members cannot vote",async(f)=>{
      const p=await propose(db,f);
      await vote(db,f,p,f.b);
      await denied(db,()=>db.query("select * from public.removal_ballots"));
      const own=(await db.query("select public.get_removal_proposals($1) as proposals",[f.community])).rows[0].proposals[0];
      assert.equal(own.my_vote,true); assert.equal(own.yes_count,null); assert.equal(own.eligible_count,3);
      await user(db,f.d); await denied(db,()=>db.query("select public.cast_removal_vote($1,true)",[p]));
      await db.query("select public.respond_to_removal($1,'My side of the concern.')",[p]);
      await user(db,f.outsider);
      await db.query("insert into public.community_members(community_id,user_id) values($1,$2)",[f.community,f.outsider]);
      await denied(db,()=>db.query("select public.cast_removal_vote($1,true)",[p]));
      await denied(db,()=>db.query("insert into public.community_members(community_id,user_id,joined_at) values($1,$2,now())",[f.community,randomUUID()]));
      await user(db,f.b);
      await db.query("delete from public.community_members where community_id=$1 and user_id=$2",[f.community,f.b]);
      await db.query("insert into public.community_members(community_id,user_id) values($1,$2)",[f.community,f.b]);
      await denied(db,()=>db.query("select public.cast_removal_vote($1,true)",[p]));
    });
    await check("strict majority removes a regular member, clears RSVPs and blocks immediate rejoin",async(f)=>{
      const event=randomUUID();
      await db.query("insert into public.community_events(id,community_id,created_by,title,description,location,starts_at) values($1,$2,$3,'Test event','Testing cascades','Campus',now()+interval '1 day')",[event,f.community,f.a]);
      await db.query("insert into public.community_event_rsvps(event_id,community_id,user_id) values($1,$2,$3)",[event,f.community,f.d]);
      const p=await propose(db,f); await vote(db,f,p,f.a); await vote(db,f,p,f.b); await expire(db,p);
      await user(db,f.b); await db.query("select public.finalize_removal_vote($1)",[p]);
      assert.equal(await status(db,p),"removed");
      assert.equal((await db.query("select member_count from public.communities where id=$1",[f.community])).rows[0].member_count,3);
      assert.equal((await db.query("select * from public.community_event_rsvps where event_id=$1",[event])).rows.length,0);
      await user(db,f.d); await denied(db,()=>db.query("insert into public.community_members(community_id,user_id) values($1,$2)",[f.community,f.d]));
    });
    await check("non-participation counts in the denominator; failed votes trigger cooldown",async(f)=>{
      const p=await propose(db,f); await vote(db,f,p,f.a); await expire(db,p);
      await user(db,f.b); await db.query("select public.finalize_removal_vote($1)",[p]); assert.equal(await status(db,p),"rejected");
      await user(db,f.b); await denied(db,()=>db.query("select public.propose_member_removal($1,$2,'Another sufficiently detailed explanation.')",[f.community,f.d]),"55000");
    });
    await check("admin majority notifies platform queue and requires replacement before removal",async(f)=>{
      const p=await propose(db,f,f.a); await vote(db,f,p,f.b); await vote(db,f,p,f.c); await expire(db,p);
      await root(db); await db.query("select public.finalize_due_removal_votes()"); assert.equal(await status(db,p),"pending_review");
      assert.equal((await db.query("select role from public.community_members where community_id=$1 and user_id=$2",[f.community,f.a])).rows[0].role,"admin");
      await user(db,f.b); await denied(db,()=>db.query("select public.review_admin_removal($1,true,$2,'A platform review explanation.')",[p,f.b]));
      await user(db,f.platform);
      const queue=(await db.query("select public.get_admin_removal_reviews() as reviews")).rows[0].reviews;
      assert.equal(queue.length,1); assert.equal(queue[0].yes_count,2);
      await denied(db,()=>db.query("select * from public.removal_ballots"));
      await denied(db,()=>db.query("select public.review_admin_removal($1,true,null,'A platform review explanation.')",[p]),"22023");
      await db.query("select public.review_admin_removal($1,true,$2,'A platform review explanation.')",[p,f.b]);
      assert.equal(await status(db,p),"removed");
      assert.equal((await db.query("select role from public.community_members where community_id=$1 and user_id=$2",[f.community,f.b])).rows[0].role,"admin");
    });
    await check("platform can keep admin directly from overdue-vote notification",async(f)=>{
      const p=await propose(db,f,f.a); await vote(db,f,p,f.b); await vote(db,f,p,f.c); await expire(db,p);
      await user(db,f.platform);
      assert.equal((await db.query("select public.get_admin_removal_reviews() as reviews")).rows[0].reviews.length,1);
      await db.query("select public.review_admin_removal($1,false,null,'Evidence does not justify removal.')",[p]);
      assert.equal(await status(db,p),"kept");
      assert.equal((await db.query("select role from public.community_members where community_id=$1 and user_id=$2",[f.community,f.a])).rows[0].role,"admin");
    });
    await check("leaving and rejoining does not let an old vote remove a new membership",async(f)=>{
      const p=await propose(db,f); await vote(db,f,p,f.a); await vote(db,f,p,f.b);
      await user(db,f.d); await db.query("delete from public.community_members where community_id=$1 and user_id=$2",[f.community,f.d]);
      await db.query("insert into public.community_members(community_id,user_id) values($1,$2)",[f.community,f.d]);
      await expire(db,p); await user(db,f.b); await db.query("select public.finalize_removal_vote($1)",[p]);
      assert.equal(await status(db,p),"target_left");
      assert.equal((await db.query("select * from public.community_members where community_id=$1 and user_id=$2",[f.community,f.d])).rows.length,1);
    });
    await check("promotion during voting forces platform review instead of automatic removal",async(f)=>{
      const p=await propose(db,f); await vote(db,f,p,f.a); await vote(db,f,p,f.b);
      await user(db,f.a); await db.query("select public.transfer_community_admin($1,$2)",[f.community,f.d]);
      await expire(db,p); await user(db,f.b); await db.query("select public.finalize_removal_vote($1)",[p]);
      assert.equal(await status(db,p),"pending_review");
      assert.equal((await db.query("select role from public.community_members where community_id=$1 and user_id=$2",[f.community,f.d])).rows[0].role,"admin");
    });
    await check("a departed admin closes the platform request without removing a new membership",async(f)=>{
      const p=await propose(db,f,f.a); await vote(db,f,p,f.b); await vote(db,f,p,f.c);
      await user(db,f.a); await db.query("select public.transfer_community_admin($1,$2)",[f.community,f.d]);
      await db.query("delete from public.community_members where community_id=$1 and user_id=$2",[f.community,f.a]);
      await expire(db,p); await user(db,f.platform);
      await db.query("select public.review_admin_removal($1,false,null,'The affected admin already left.')",[p]);
      assert.equal(await status(db,p),"target_left");
      await user(db,f.platform); assert.equal((await db.query("select public.get_admin_removal_reviews() as reviews")).rows[0].reviews.length,0);
    });
    await check("internal finalization and service worker cannot be called by ordinary members",async(f)=>{
      const p=await propose(db,f); await user(db,f.b);
      await denied(db,()=>db.query("select public._finalize_removal_vote($1)",[p]));
      await denied(db,()=>db.query("select public.finalize_due_removal_votes()"));
      await denied(db,()=>db.query("select public.finalize_removal_vote($1)",[p]),"55000");
      await db.exec("set local role anon"); await denied(db,()=>db.query("select public.get_removal_proposals($1)",[f.community]));
    });
  } finally { await db.close(); }
});
