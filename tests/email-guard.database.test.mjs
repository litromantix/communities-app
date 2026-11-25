import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("email changes preserve verified university boundaries", async () => {
  const db = new PGlite(); await db.waitReady;
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated,service_role;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;`);
    for (const file of (await readdir("supabase/migrations")).filter(f => f.endsWith(".sql")).sort()) {
      await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
    }
    const id = randomUUID();
    await db.query("insert into auth.users(id,email) values($1,'test@ug.bilkent.edu.tr')", [id]);
    const original = (await db.query("select university_id from public.profiles where id=$1", [id])).rows[0];
    for (const email of ["test@bilkent.edu.tr", "test@cs.bilkent.edu.tr", "test@UG.BILKENT.EDU.TR"]) {
      await db.query("update auth.users set email=$1 where id=$2", [email, id]);
    }
    await db.exec("insert into public.universities(name,email_domain) values('Other University','other.edu.tr')");
    for (const email of [null, "test@gmail.com", "test@bilkent.edu.tr.evil.test", "test@fakebilkent.edu.tr", "test@other.edu.tr"]) {
      await assert.rejects(() => db.query("update auth.users set email=$1 where id=$2", [email, id]), e => e.code === "22023");
    }
    // Normal Auth metadata updates continue to work.
    await db.query("update auth.users set raw_user_meta_data='{}'::jsonb where id=$1", [id]);
    assert.deepEqual((await db.query("select university_id from public.profiles where id=$1", [id])).rows[0], original);
    assert.equal((await db.query("select email from auth.users where id=$1", [id])).rows[0].email, "test@UG.BILKENT.EDU.TR");
  } finally { await db.close(); }
});
