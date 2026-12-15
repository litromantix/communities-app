import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(path, dependencies = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, { exports, require(name) {
    if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  } }, { filename: path });
  return exports;
}
const shared = load("lib/communities/shared.ts");
function setup({ signedIn = true, error = null, row = { id: "community-1" } } = {}) {
  const writes = [], refreshes = [];
  const actions = load("app/actions/communities.ts", {
    "next/cache": { updateTag() {}, revalidatePath: (path) => refreshes.push(path) },
    "next/navigation": { redirect: (path) => { throw new Error(`Redirect: ${path}`); } },
    "@/lib/profile": { getCurrentProfile: async () => signedIn ? { id: "actual-user", university_id: "university-1" } : null },
    "@/lib/communities/shared": shared,
    "@/lib/supabase/server": { createClient: async () => ({ from(table) {
      assert.equal(table, "communities");
      const mutate = (operation, values) => {
        const request = { operation, values, filters: [] };
        writes.push(request);
        const chain = {
          eq: (key, value) => { request.filters.push([key, value]); return chain; },
          select: () => chain,
          maybeSingle: async () => ({ data: error ? null : row, error }),
          single: async () => ({ data: error ? null : row, error }),
        };
        return chain;
      };
      return { update: (values) => mutate("update", values), insert: (values) => mutate("insert", values) };
    } }) },
  });
  return { ...actions, writes, refreshes };
}
function form(overrides = {}) {
  const values = { name: " Chess Club ", description: " Weekly chess games for everyone. ", category: "gaming", tags: " Chess, board games, chess ", icon: "??", color: "indigo", ...overrides };
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

test("settings reject signed-out requests without writing", async () => {
  const s = setup({ signedIn: false });
  assert.match((await s.updateCommunity("community-1", {}, form())).error, /signed out/);
  assert.equal(s.writes.length, 0);
  assert.equal(s.refreshes.length, 0);
});

test("creation and settings share validation, including inherited colour keys and oversized tags", async () => {
  const invalid = [{ name: "Hi" }, { name: "x".repeat(61) }, { description: "short" }, { description: "x".repeat(1001) }, { category: "" }, { tags: "1,2,3,4,5,6" }, { tags: "x".repeat(25) }, { color: "constructor" }, { color: "__proto__" }, { icon: "" }, { icon: "x".repeat(17) }];
  for (const values of invalid) {
    const s = setup();
    assert.ok((await s.updateCommunity("community-1", {}, form(values))).error);
    assert.ok((await s.createCommunity({}, form(values))).error);
    assert.equal(s.writes.length, 0);
  }
});

test("settings whitelist editable fields, normalize tags, and scope the update", async () => {
  const s = setup();
  const data = form({ status: "approved", created_by: "fake", member_count: "999", reviewed_by: "fake", university_id: "fake" });
  assert.equal((await s.updateCommunity("community-1", {}, data)).saved, true);
  assert.equal(JSON.stringify(s.writes), JSON.stringify([{
    operation: "update", values: { name: "Chess Club", description: "Weekly chess games for everyone.", category: "gaming", tags: ["chess", "board games"], icon: "??", color: "indigo" },
    filters: [["id", "community-1"], ["status", "approved"]],
  }]));
  assert.deepEqual(s.refreshes, ["/", "/communities", "/communities/community-1", "/communities/community-1/settings", "/profile"]);
});

test("zero rows or permission failures never report a successful save", async () => {
  for (const config of [{ row: null }, { error: { code: "42501" } }]) {
    const s = setup(config);
    const result = await s.updateCommunity("community-1", {}, form());
    assert.ok(result.error);
    assert.equal(result.saved, undefined);
    assert.equal(result.values.name, "Chess Club");
    assert.equal(s.refreshes.length, 0);
  }
});

test("duplicate names and missing categories produce useful errors", async () => {
  for (const [code, pattern] of [["23505", /name already exists/], ["23503", /valid category/]]) {
    const s = setup({ error: { code } });
    assert.match((await s.updateCommunity("community-1", {}, form())).error, pattern);
    assert.equal(s.refreshes.length, 0);
  }
});

test("creation still uses the authenticated user and redirects to the new community", async () => {
  const s = setup();
  await assert.rejects(s.createCommunity({}, form({ created_by: "fake", university_id: "fake" })), /Redirect: \/communities\/community-1/);
  assert.equal(s.writes[0].values.created_by, "actual-user");
  assert.equal(s.writes[0].values.university_id, "university-1");
});
