import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

// Exercise the server action without a live database or a signed-in account.
function loadModule(path, dependencies) {
  const source = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(source, {
    exports,
    require(name) {
      if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`);
      return dependencies[name];
    },
  }, { filename: path });
  return exports;
}

function setup({ signedIn = true, databaseError = null } = {}) {
  const writes = [];
  const refreshes = [];
  const shared = loadModule("lib/announcements/shared.ts", {});
  const action = loadModule("app/actions/announcements.ts", {
    "next/cache": { revalidatePath: (path) => refreshes.push(path) },
    "@/lib/profile": { getCurrentProfile: async () => signedIn ? { id: "actual-user" } : null },
    "@/lib/announcements/shared": shared,
    "@/lib/supabase/server": {
      createClient: async () => ({
        from(table) {
          assert.equal(table, "community_announcements");
          return { insert: async (row) => { writes.push(row); return { error: databaseError }; } };
        },
      }),
    },
  });
  return { publish: action.publishAnnouncement, writes, refreshes };
}

function form(title = " Welcome! ", body = " First community update. ") {
  const data = new FormData();
  data.set("title", title);
  data.set("body", body);
  return data;
}

test("signed-out callers cannot write", async () => {
  const { publish, writes, refreshes } = setup({ signedIn: false });
  const result = await publish("community-1", form());
  assert.match(result.error, /signed out/);
  assert.equal(writes.length, 0);
  assert.equal(refreshes.length, 0);
});

test("blank and oversized submissions never reach the database", async () => {
  for (const data of [form("  "), form("Hi"), form("x".repeat(121)), form("Valid", " \n "), form("Valid", "x".repeat(5001))]) {
    const { publish, writes } = setup();
    const result = await publish("community-1", data);
    assert.ok(result.error);
    assert.equal(writes.length, 0);
  }
});

test("publishing uses the authenticated author and refreshes only after success", async () => {
  const { publish, writes, refreshes } = setup();
  const data = form();
  data.set("author_id", "spoofed-user");
  data.set("community_id", "spoofed-community");
  data.set("created_at", "2000-01-01");
  const result = await publish("community-1", data);
  assert.equal(result.published, true);
  assert.equal(JSON.stringify(writes), JSON.stringify([{
    community_id: "community-1", author_id: "actual-user",
    title: "Welcome!", body: "First community update.",
  }]));
  assert.deepEqual(refreshes, ["/communities/community-1"]);
});

test("database permission failures are shown without reporting success", async () => {
  const { publish, refreshes } = setup({ databaseError: { code: "42501" } });
  const result = await publish("community-1", form());
  assert.match(result.error, /Only community admins/);
  assert.equal(result.published, undefined);
  assert.equal(refreshes.length, 0);
});

test("missing migration and database outages produce a retry message", async () => {
  const { publish, refreshes } = setup({ databaseError: { code: "PGRST205", message: "internal details" } });
  const result = await publish("community-1", form());
  assert.match(result.error, /please try again/);
  assert.doesNotMatch(result.error, /internal details/);
  assert.equal(refreshes.length, 0);
});
