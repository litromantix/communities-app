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

function setup({ signedIn = true, databaseError = null, mutationRow = { id: "announcement-1" } } = {}) {
  const writes = [];
  const mutations = [];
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
          function mutation(operation, values) {
            const request = { operation, values, filters: [] };
            mutations.push(request);
            const chain = {
              eq: (column, value) => { request.filters.push([column, value]); return chain; },
              select: (columns) => { assert.equal(columns, "id"); return chain; },
              maybeSingle: async () => ({ data: databaseError ? null : mutationRow, error: databaseError }),
            };
            return chain;
          }
          return {
            insert: async (row) => { writes.push(row); return { error: databaseError }; },
            update: (row) => mutation("update", row),
            delete: () => mutation("delete"),
          };
        },
      }),
    },
  });
  return { publish: action.publishAnnouncement, update: action.updateAnnouncement, remove: action.deleteAnnouncement, writes, mutations, refreshes };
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


test("signed-out callers cannot edit or delete", async () => {
  const { update, remove, mutations, refreshes } = setup({ signedIn: false });
  assert.match((await update("community-1", "announcement-1", form())).error, /signed out/);
  assert.match((await remove("community-1", "announcement-1")).error, /signed out/);
  assert.equal(mutations.length, 0);
  assert.equal(refreshes.length, 0);
});

test("invalid edits do not reach the database", async () => {
  for (const data of [form("Hi"), form("x".repeat(121)), form("Valid", " \n "), form("Valid", "x".repeat(5001))]) {
    const { update, mutations } = setup();
    assert.ok((await update("community-1", "announcement-1", data)).error);
    assert.equal(mutations.length, 0);
  }
});

test("edits constrain both IDs and cannot change author, community, or timestamps", async () => {
  const { update, mutations, refreshes } = setup();
  const data = form();
  for (const field of ["author_id", "community_id", "created_at", "updated_at"]) data.set(field, "spoofed");
  const result = await update("community-1", "announcement-1", data);
  assert.equal(result.updated, true);
  assert.equal(JSON.stringify(mutations), JSON.stringify([{
    operation: "update", values: { title: "Welcome!", body: "First community update." },
    filters: [["community_id", "community-1"], ["id", "announcement-1"]],
  }]));
  assert.deepEqual(refreshes, ["/communities/community-1"]);
});

test("deletion constrains both IDs and refreshes after a confirmed deletion", async () => {
  const { remove, mutations, refreshes } = setup();
  assert.equal((await remove("community-1", "announcement-1")).deleted, true);
  assert.equal(JSON.stringify(mutations[0].filters), JSON.stringify([["community_id", "community-1"], ["id", "announcement-1"]]));
  assert.equal(mutations[0].operation, "delete");
  assert.deepEqual(refreshes, ["/communities/community-1"]);
});

test("zero affected rows are not treated as successful edits or deletions", async () => {
  const { update, remove, refreshes } = setup({ mutationRow: null });
  const edited = await update("community-1", "announcement-1", form());
  const deleted = await remove("community-1", "announcement-1");
  assert.match(edited.error, /not found.*permission/);
  assert.match(deleted.error, /not found.*permission/);
  assert.equal(edited.updated, undefined);
  assert.equal(deleted.deleted, undefined);
  assert.equal(refreshes.length, 0);
});

test("database errors never report successful edits or deletions", async () => {
  const { update, remove, refreshes } = setup({ databaseError: { code: "42501", message: "private details" } });
  const edited = await update("community-1", "announcement-1", form());
  const deleted = await remove("community-1", "announcement-1");
  assert.ok(edited.error);
  assert.ok(deleted.error);
  assert.doesNotMatch(edited.error + deleted.error, /private details/);
  assert.equal(edited.updated, undefined);
  assert.equal(deleted.deleted, undefined);
  assert.equal(refreshes.length, 0);
});
