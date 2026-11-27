import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID,createECDH,randomBytes} from "node:crypto";
import {readdir,readFile} from "node:fs/promises";
import {PGlite} from "@electric-sql/pglite";

test("push enrollment and background delivery enforce opt-in, access, sessions, and leases",async t=>{
  const db=new PGlite();await db.waitReady;
  const admin=randomUUID(),member=randomUUID(),other=randomUUID(),community=randomUUID(),event=randomUUID();
  const sessions=new Map([admin,member,other].map(id=>[id,randomUUID()]));
  const key=createECDH("prime256v1");key.generateKeys();const pub=key.getPublicKey().toString("base64url"),auth=randomBytes(16).toString("base64url");
  async function root(){await db.exec("reset role");}
  async function user(id){await root();await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[id,JSON.stringify({sub:id,session_id:sessions.get(id)})]);await db.exec("set local role authenticated");}
  async function service(){await root();await db.exec("set local role service_role");}
  async function denied(action,code="42501"){await db.exec("savepoint denied");try{await assert.rejects(action,e=>e.code===code);}finally{await db.exec("rollback to savepoint denied;release savepoint denied");}}
  async function check(name,body){await t.test(name,async()=>{await db.exec("begin");try{await body();}finally{await db.exec("rollback");}});}
  const register=async(endpoint=`https://fcm.googleapis.com/fcm/send/${randomUUID()}`)=>(await db.query("select public.register_push_device($1,$2,$3) as id",[endpoint,pub,auth])).rows[0].id;
  async function notify(recipient=member,read=false){await root();return(await db.query("insert into public.notifications(user_id,kind,community_id,event_id,read_at) values($1,'event_created',$2,$3,case when $4 then now() else null end) returning id",[recipient,community,event,read])).rows[0].id;}
  async function job(){await root();return(await db.query("select id from public.push_deliveries order by created_at desc limit 1")).rows[0].id;}
  const claim=async id=>(await db.query("select * from public.claim_push_delivery($1)",[id])).rows;
  const finish=(id,token,outcome)=>db.query("select public.finish_push_delivery($1,$2,$3)",[id,token,outcome]);
  try{
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
      create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
      create table auth.sessions(id uuid primary key,user_id uuid not null);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated,service_role;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;`);
    for(const file of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile(`supabase/migrations/${file}`,"utf8"));
    for(const id of [admin,member,other]){await db.query("insert into auth.users(id,email) values($1,$2)",[id,`${id}@ug.bilkent.edu.tr`]);await db.query("insert into auth.sessions(id,user_id) values($1,$2)",[sessions.get(id),id]);}
    await db.query("insert into public.communities(id,university_id,name,description,category,status,created_by) select $1,university_id,'Push tests','A community for testing push','other','approved',id from public.profiles where id=$2",[community,admin]);
    for(const [id,role]of[[admin,"admin"],[member,"member"],[other,"member"]])await db.query("insert into public.community_members(community_id,user_id,role) values($1,$2,$3)",[community,id,role]);
    await db.query("insert into public.community_events(id,community_id,created_by,title,description,location,starts_at) values($1,$2,$3,'Push event','Event details','Campus',now()+interval '1 day')",[event,community,admin]);await db.exec("delete from public.notifications");
    await check("enrollment requires a session and cannot hijack another account's endpoint",async()=>{
      await user(member);const endpoint=`https://fcm.googleapis.com/fcm/send/${randomUUID()}`;const device=await register(endpoint);
      assert.equal((await db.query("select session_id from public.push_subscriptions where id=$1",[device])).rows[0].session_id,sessions.get(member));
      await denied(()=>db.query("select p256dh,auth_key from public.push_subscriptions"));await denied(()=>claim(randomUUID()));
      await user(other);await denied(()=>register(endpoint));assert.equal((await db.query("delete from public.push_subscriptions where id=$1 returning id",[device])).rows.length,0);
      await denied(()=>register("https://127.0.0.1/private"),"23514");
      await db.query("select set_config('request.jwt.claims','{}',true)");await denied(()=>register());
    });
    await check("only enabled devices receive new jobs; old notifications are not backfilled",async()=>{
      await notify();await user(member);await register();await root();assert.equal((await db.query("select * from public.push_deliveries")).rows.length,0);
      await notify();const id=await job();await service();const first=await claim(id);assert.equal(first.length,1);assert.equal((await claim(id)).length,0);
      await finish(id,first[0].claim_token,"sent");assert.equal((await claim(id)).length,0);
      await user(member);await denied(()=>db.query("select * from public.push_deliveries"));await denied(()=>finish(id,randomUUID(),"sent"));
    });
    await check("read notifications are skipped before sending",async()=>{
      await user(member);await register();await notify(member,true);const id=await job();await service();assert.equal((await claim(id)).length,0);
      assert.equal((await db.query("select status from public.push_deliveries where id=$1",[id])).rows[0].status,"skipped");
    });
    await check("leaving and suspension revoke queued delivery access",async()=>{
      await user(member);await register();await notify();const id=await job();await user(member);
      await db.query("delete from public.community_members where community_id=$1 and user_id=$2",[community,member]);await service();assert.equal((await claim(id)).length,0);
      await user(other);await register();await notify(other);const second=await job();await root();await db.query("update public.communities set status='suspended' where id=$1",[community]);await service();assert.equal((await claim(second)).length,0);
    });
    await check("sign-out removes the Auth session and invalidates its push device",async()=>{
      await user(member);const device=await register();await notify();const id=await job();await root();await db.query("delete from auth.sessions where id=$1",[sessions.get(member)]);
      await service();assert.equal((await claim(id)).length,0);assert.equal((await db.query("select * from public.push_subscriptions where id=$1",[device])).rows.length,0);
    });
    await check("temporary failures back off, leases recover, and stale completions cannot win",async()=>{
      await user(member);await register();await notify();const id=await job();await service();const first=(await claim(id))[0];
      await finish(id,first.claim_token,"retry");assert.equal((await claim(id)).length,0);
      await root();await db.query("update public.push_deliveries set next_attempt_at=now()-interval '1 second' where id=$1",[id]);await service();const second=(await claim(id))[0];assert.notEqual(second.claim_token,first.claim_token);
      await finish(id,first.claim_token,"sent");assert.equal((await db.query("select status from public.push_deliveries where id=$1",[id])).rows[0].status,"processing");
      await root();await db.query("update public.push_deliveries set locked_until=now()-interval '1 second' where id=$1",[id]);await service();const recovered=(await claim(id))[0];assert.notEqual(recovered.claim_token,second.claim_token);
      await finish(id,recovered.claim_token,"sent");assert.equal((await claim(id)).length,0);
    });
    await check("retry attempts are bounded and disabling a device removes its queued jobs",async()=>{
      await user(member);const device=await register();await notify();const id=await job();await root();await db.query("update public.push_deliveries set attempts=4 where id=$1",[id]);await service();const active=(await claim(id))[0];await finish(id,active.claim_token,"retry");
      assert.equal((await db.query("select status from public.push_deliveries where id=$1",[id])).rows[0].status,"failed");
      await user(member);await db.query("delete from public.push_subscriptions where id=$1",[device]);await service();assert.equal((await db.query("select * from public.push_deliveries")).rows.length,0);
    });
    await check("private-note push stops after community admin handover",async()=>{
      await user(admin);await register();await user(member);await db.query("select public.save_event_note($1,'A private question')",[event]);const id=await job();
      await user(admin);await db.query("select public.transfer_community_admin($1,$2)",[community,other]);await service();assert.equal((await claim(id)).length,0);
    });
    await check("device enrollment is bounded to ten devices per account",async()=>{
      await user(member);for(let index=0;index<10;index++)await register();await denied(()=>register(),"22023");
    });
    await check("delivery fails closed if Auth sessions cannot be verified",async()=>{
      await user(member);await register();await notify();const id=await job();await root();await db.exec("alter table auth.sessions rename to sessions_temporarily_unavailable");
      await service();await denied(()=>claim(id),"55000");
      await root();await db.exec("alter table auth.sessions_temporarily_unavailable rename to sessions");await service();assert.equal((await claim(id)).length,1);
    });
    await check("a worker crash after the final attempt becomes terminal instead of retrying forever",async()=>{
      await user(member);await register();await notify();const id=await job();await root();
      await db.query("update public.push_deliveries set status='processing',attempts=5,locked_until=now()-interval '1 second' where id=$1",[id]);
      await service();assert.equal((await db.query("select * from public.pending_push_deliveries()")).rows.length,0);
      assert.equal((await db.query("select status from public.push_deliveries where id=$1",[id])).rows[0].status,"failed");
    });
  }finally{await db.close();}
});
