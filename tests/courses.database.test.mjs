import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {readdir,readFile} from "node:fs/promises";
import {PGlite} from "@electric-sql/pglite";

test("course spaces and named exam scores enforce membership, ownership, consent and cleanup", async t => {
  const db = new PGlite(); await db.waitReady;
  const creator = randomUUID(), member = randomUUID(), outsider = randomUUID(), otherUniversity = randomUUID();
  async function root() { await db.exec("reset role"); }
  async function user(id) {
    await root(); await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);
    await db.exec("set local role authenticated");
  }
  async function denied(action, code = "42501") {
    await db.exec("savepoint denied");
    try { await assert.rejects(action, error => error.code === code); }
    finally { await db.exec("rollback to savepoint denied; release savepoint denied"); }
  }
  async function check(name, body) {
    await t.test(name, async () => {
      await db.exec("begin");
      try {
        await user(creator);
        const space = (await db.query("select public.create_course_space('cs101','Algorithms and Programming I',2026,'fall','1') as id")).rows[0].id;
        const exam = (await db.query("select public.create_course_exam($1,'Midterm 1',100) as id",[space])).rows[0].id;
        await body({space,exam});
      } finally { await db.exec("rollback"); }
    });
  }
  const share = (space,exam,score,confirmed=true) => db.query("select public.save_course_score($1,$2,$3,$4)",[space,exam,score,confirmed]);
  const scores = () => db.query("select * from public.course_scores");
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated,service_role;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;`);
    for (const file of (await readdir("supabase/migrations")).filter(name => name.endsWith(".sql")).sort()) {
      await db.exec(await readFile(`supabase/migrations/${file}`,"utf8"));
    }
    await db.exec("insert into public.universities(name,email_domain) values('Other University','other.edu')");
    for (const id of [creator,member,outsider,otherUniversity]) {
      await db.query("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)",[
        id,`${id}@${id === otherUniversity ? "other.edu" : "ug.bilkent.edu.tr"}`,JSON.stringify({full_name:id === member ? "Test Classmate" : "Test Student"}),
      ]);
    }

    await check("creation normalizes codes and enrolls the creator atomically", async ({space}) => {
      const row = (await db.query("select * from public.course_spaces where id=$1",[space])).rows[0];
      assert.equal(row.code,"CS 101"); assert.equal(row.created_by,creator);
      assert.equal((await db.query("select * from public.course_members")).rows.length,1);
      await denied(() => db.query("select public.create_course_space('CS 101','Duplicate title',2026,'fall','1')"),"23505");
      await db.query("select public.create_course_space('CS101','Next semester',2027,'spring','1')");
      await db.query("select public.create_course_space('CS101','Other section',2026,'fall','2')");
      assert.equal((await db.query("select * from public.course_spaces")).rows.length,3);
    });
    await check("same-university outsiders discover spaces but cannot read exams or scores", async ({space,exam}) => {
      await share(space,exam,75);
      await user(outsider);
      assert.equal((await db.query("select * from public.course_spaces")).rows.length,1);
      assert.equal((await db.query("select * from public.course_exams")).rows.length,0);
      assert.equal((await scores()).rows.length,0);
      assert.equal((await db.query("select * from public.list_course_exams($1)",[space])).rows.length,0);
      await denied(() => share(space,exam,90));
      await denied(() => db.query("select public.create_course_exam($1,'Forged exam',100)",[space]));
    });
    await check("other universities cannot discover, join or read a space", async ({space,exam}) => {
      await user(otherUniversity);
      assert.equal((await db.query("select * from public.course_spaces")).rows.length,0);
      await denied(() => db.query("select public.join_course_space($1)",[space]));
      await denied(() => share(space,exam,70));
    });
    await check("anonymous users cannot read or enroll through the API", async ({space}) => {
      await root(); await db.exec("set local role anon");
      for (const table of ["course_spaces","course_members","course_exams","course_scores"]) {
        await denied(() => db.query(`select * from public.${table}`));
      }
      await denied(() => db.query("select public.join_course_space($1)",[space]));
    });
    await check("joined classmates see names and scores; membership alone shares nothing", async ({space,exam}) => {
      await share(space,exam,75.5);
      await user(member); await db.query("select public.join_course_space($1)",[space]);
      await db.query("select public.join_course_space($1)",[space]);
      assert.equal((await db.query("select * from public.course_members")).rows.length,1);
      const rows = (await db.query("select r.score,p.full_name from public.course_scores r join public.profiles p on p.id=r.user_id")).rows;
      assert.equal(rows.length,1); assert.equal(Number(rows[0].score),75.5); assert.equal(rows[0].full_name,"Test Student");
      const examRow = (await db.query("select * from public.list_course_exams($1)",[space])).rows[0];
      assert.equal(examRow.my_score,null); assert.equal(Number(examRow.shared_count),1);
    });
    await check("sharing requires explicit consent and the score must fit the fixed scale", async ({space,exam}) => {
      await denied(() => share(space,exam,70,false),"22023");
      await denied(() => share(space,exam,70,null),"22023");
      for (const score of [-1,100.01,1.234,"NaN","Infinity"]) await denied(() => share(space,exam,score),"22023");
      await share(space,exam,0); assert.equal(Number((await scores()).rows[0].score),0);
      await share(space,exam,100); assert.equal((await scores()).rows.length,1);
      assert.equal(Number((await scores()).rows[0].score),100);
    });
    await check("direct writes cannot spoof a student, membership, exam scale or course identity", async ({space,exam}) => {
      await share(space,exam,80);
      await denied(() => db.query("insert into public.course_scores(space_id,exam_id,user_id,score) values($1,$2,$3,99)",[space,exam,member]));
      await denied(() => db.query("update public.course_scores set score=99"));
      await denied(() => db.query("delete from public.course_scores"));
      await denied(() => db.query("insert into public.course_members(space_id,user_id) values($1,$2)",[space,member]));
      await denied(() => db.query("update public.course_exams set max_score=50 where id=$1",[exam]));
      await denied(() => db.query("update public.course_spaces set code='CS 999' where id=$1",[space]));
    });
    await check("each member can update or withdraw only their own score", async ({space,exam}) => {
      await share(space,exam,80);
      await user(member); await db.query("select public.join_course_space($1)",[space]); await share(space,exam,90);
      await share(space,exam,95);
      const summary = (await db.query("select * from public.list_course_exams($1)",[space])).rows[0];
      assert.equal(Number(summary.shared_count),2); assert.equal(Number(summary.average_score),87.5); assert.equal(Number(summary.my_score),95);
      await share(space,exam,null,false);
      const remaining = (await scores()).rows; assert.equal(remaining.length,1); assert.equal(remaining[0].user_id,creator);
      await share(space,exam,null,false); assert.equal((await scores()).rows.length,1);
    });
    await check("leaving removes scores and access; rejoining does not restore them", async ({space,exam}) => {
      await user(member); await db.query("select public.join_course_space($1)",[space]); await share(space,exam,90);
      await db.query("delete from public.course_members where space_id=$1 and user_id=$2",[space,creator]);
      assert.equal((await db.query("select public.is_course_member($1) as joined",[space])).rows[0].joined,true);
      await db.query("delete from public.course_members where space_id=$1 and user_id=$2",[space,member]);
      assert.equal((await scores()).rows.length,0);
      await root(); assert.equal((await scores()).rows.length,0);
      await user(member); await db.query("select public.join_course_space($1)",[space]);
      assert.equal((await scores()).rows.length,0);
      await user(creator); assert.equal((await db.query("select * from public.course_exams")).rows.length,1);
    });
    await check("exam IDs cannot move scores between course spaces or sections", async ({space,exam}) => {
      const second = (await db.query("select public.create_course_space('CS101','Section two',2026,'fall','2') as id")).rows[0].id;
      await denied(() => share(second,exam,70),"22023");
      await user(member); await db.query("select public.join_course_space($1)",[second]);
      assert.equal((await db.query("select * from public.list_course_exams($1)",[space])).rows.length,0);
    });
    await check("any current member can add exams, but cannot create duplicates or invalid scales", async ({space}) => {
      await user(member); await db.query("select public.join_course_space($1)",[space]);
      await db.query("select public.create_course_exam($1,'Final',50)",[space]);
      await denied(() => db.query("select public.create_course_exam($1,' MIDTERM 1 ',100)",[space]),"23505");
      for (const maximum of [0,-1,10001,1.234,"NaN"]) await denied(() => db.query("select public.create_course_exam($1,'Bad scale',$2)",[space,maximum]),"22023");
    });
    await check("score rows obey stable cursor ordering and disappear on account deletion", async ({space,exam}) => {
      await share(space,exam,80);
      await user(member); await db.query("select public.join_course_space($1)",[space]); await share(space,exam,90);
      const first = (await db.query("select user_id from public.course_scores order by user_id limit 1")).rows[0].user_id;
      const next = (await db.query("select user_id from public.course_scores where user_id>$1 order by user_id limit 1",[first])).rows;
      assert.equal(next.length,1); assert.notEqual(first,next[0].user_id);
      await root(); await db.query("delete from auth.users where id=$1",[member]);
      assert.equal((await scores()).rows.length,1);
    });
    await check("deleting a course creator removes their scores without deleting classmates' course definitions", async ({space,exam}) => {
      await share(space,exam,80);
      await root(); await db.query("delete from auth.users where id=$1",[creator]);
      assert.equal((await scores()).rows.length,0);
      assert.equal((await db.query("select created_by from public.course_spaces where id=$1",[space])).rows[0].created_by,null);
      assert.equal((await db.query("select created_by from public.course_exams where id=$1",[exam])).rows[0].created_by,null);
    });
    await check("course exam limits are enforced in the database", async ({space}) => {
      await root();
      await db.query("insert into public.course_exams(space_id,title,max_score,created_by) select $1,'Exam '||n,100,$2 from generate_series(1,99) n",[space,creator]);
      await user(creator);
      await denied(() => db.query("select public.create_course_exam($1,'One too many',100)",[space]),"22023");
    });
  } finally { await db.close(); }
});
