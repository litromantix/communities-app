import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
function load(path, dependencies, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports, ...globals, require(name) {
    if (!(name in dependencies)) throw new Error(`Unexpected dependency ${name}`);
    return dependencies[name];
  } });
  return exports;
}

function publicReads() {
  const env = { NEXT_PUBLIC_SUPABASE_URL: "https://frankfurt.example", NEXT_PUBLIC_SUPABASE_ANON_KEY: "public-key", SUPABASE_SERVICE_ROLE_KEY: "must-never-be-used" };
  const reads = [], configs = [], entries = new Map();
  let error = null;
  const rows = [{ id: "one", status: "approved" }, { id: "hidden", status: "pending" }];
  const cache = {
    unstable_cache(fn, keys, options) {
      configs.push(options);
      return async (...args) => {
        const id = JSON.stringify([keys, args]);
        if (!entries.has(id)) entries.set(id, { tags: options.tags ?? [], value: fn(...args).catch(error => { entries.delete(id); throw error; }) });
        return entries.get(id).value;
      };
    },
    updateTag(tag) { for (const [id, entry] of entries) if (entry.tags.includes(tag)) entries.delete(id); },
    revalidatePath() {},
  };
  const data = load("lib/communities/public.ts", {
    "server-only": {}, react: { cache: fn => fn }, "next/cache": cache,
    "@supabase/supabase-js": { createClient(url, key, options) {
      assert.equal(key, "public-key");
      assert.equal(options.auth.persistSession, false);
      assert.equal(options.auth.autoRefreshToken, false);
      return { from(table) {
        const filters = [];
        const chain = { select: () => chain, order: () => chain, limit: () => chain,
          eq(field, value) { filters.push([field, value]); return chain; },
          then(resolve, reject) {
            reads.push({ url, table, filters });
            return Promise.resolve({ error, data: table === "categories" ? [{ slug: "gaming", name: "Gaming", emoji: "G" }] : rows.filter(row => filters.every(([field, value]) => row[field] === value)) }).then(resolve, reject);
          },
        };
        return chain;
      } };
    } },
  }, { process: { env } });
  return { data, env, reads, configs, cache, rows, fail(value) { error = value; } };
}

test("public caches reuse anonymous reads, exclude pending communities, and isolate Supabase projects", async () => {
  const s = publicReads();
  await s.data.getCategories();
  await s.data.getCategories();
  assert.equal(s.reads.length, 1);
  assert.equal((await s.data.getPopularCommunities()).length, 1);
  await s.data.getPopularCommunities();
  assert.equal(s.reads.length, 2);
  assert.deepEqual(s.reads[1].filters, [["status", "approved"]]);
  await s.data.getRecentCommunities();
  assert.equal(s.reads.length, 3);
  s.env.NEXT_PUBLIC_SUPABASE_URL = "https://another-project.example";
  await s.data.getPopularCommunities();
  assert.equal(s.reads.length, 4);
  assert.equal(s.reads[3].url, "https://another-project.example");
  assert.equal(s.configs[0].revalidate, 3600);
  assert.equal(s.configs[1].revalidate, 60);
});

test("backend failures do not become cached empty directories", async () => {
  const s = publicReads();
  s.fail({ message: "private provider details" });
  await assert.rejects(s.data.getPopularCommunities(), /temporarily unavailable/);
  s.fail(null);
  assert.equal((await s.data.getPopularCommunities()).length, 1);
  assert.equal(s.reads.length, 2);
});

test("approving a community immediately expires public directory caches", async () => {
  const s = publicReads();
  await s.data.getPopularCommunities();
  const actions = load("app/actions/communities.ts", {
    "next/cache": s.cache, "next/navigation": { redirect() {} },
    "@/lib/communities/shared": {},
    "@/lib/profile": { getCurrentProfile: async () => ({ id: "admin", is_platform_admin: true }) },
    "@/lib/supabase/server": { createClient: async () => ({ rpc: async () => {
      s.rows.push({ id: "newly-approved", status: "approved" });
      return { error: null };
    } }) },
  });
  const form = new FormData();
  form.set("communityId", "10000000-0000-4000-8000-000000000001");
  form.set("decision", "approve");
  assert.equal((await actions.reviewCommunity({}, form)).saved, true);
  assert.equal((await s.data.getPopularCommunities()).length, 2);
  assert.equal(s.reads.length, 2);
});

test("suspending a community immediately removes it from cached public lists", async () => {
  const s = publicReads();
  await s.data.getPopularCommunities();
  const actions = load("app/actions/moderation.ts", {
    "next/cache": s.cache,
    "@/lib/governance/shared": { isUuid: () => true },
    "@/lib/profile": { getCurrentProfile: async () => ({ id: "admin", is_platform_admin: true }) },
    "@/lib/supabase/server": { createClient: async () => ({ rpc: async () => {
      s.rows[0].status = "suspended";
      return { error: null };
    } }) },
  });
  const form = new FormData();
  form.set("decision", "suspend");
  form.set("reason", "Community requires a platform review.");
  form.set("confirmed", "yes");
  assert.equal((await actions.moderateCommunity("community", form)).saved, true);
  assert.equal((await s.data.getPopularCommunities()).length, 0);
});

function courseReads({ mine = false, joined = true, failMembership = false } = {}) {
  const started = [], filters = [];
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const courseData = load("lib/courses/index.ts", {
    "server-only": {}, "./shared": { normalizeCourseCode: value => value },
    "@/lib/supabase/server": { createClient: async () => ({ from(table) {
      const chain = { select: () => chain, order: () => chain, limit: () => chain, ilike: () => chain,
        in(field, values) { filters.push([field, values]); return chain; },
        async then(resolve, reject) {
          started.push(table);
          if (table === "course_members") await gate;
          return Promise.resolve({ data: table === "course_members" ? (joined ? [{ space_id: "joined-course" }] : []) : [{ id: "joined-course" }], error: table === "course_members" && failMembership ? { code: "denied" } : null }).then(resolve, reject);
        },
      };
      return chain;
    } }) },
  });
  return { started, filters, release, result: courseData.getCourses("", mine) };
}

test("all-course reads start before memberships finish; personal filters wait for membership IDs", async () => {
  const all = courseReads();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(all.started, ["course_members", "course_spaces"]);
  all.release();
  assert.equal((await all.result).courses.length, 1);
  const mine = courseReads({ mine: true });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(mine.started, ["course_members"]);
  mine.release();
  assert.equal((await mine.result).courses.length, 1);
  assert.deepEqual(mine.filters, [["id", ["joined-course"]]]);
  const empty = courseReads({ mine: true, joined: false });
  empty.release();
  assert.equal((await empty.result).courses.length, 0);
  assert.deepEqual(empty.started, ["course_members"]);
  const denied = courseReads({ failMembership: true });
  denied.release();
  assert.ok((await denied.result).error);
});
