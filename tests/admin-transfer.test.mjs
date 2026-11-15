import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const actor = "10000000-0000-4000-8000-000000000001";
const recipient = "10000000-0000-4000-8000-000000000002";
function setup({ signedIn = true, error = null } = {}) {
  const calls = [], refreshes = [], redirects = [];
  const dependencies = {
    "next/cache": { revalidatePath: (path) => refreshes.push(path) },
    "next/navigation": { redirect: (path) => { redirects.push(path); throw new Error("redirect"); } },
    "@/lib/profile": { getCurrentProfile: async () => signedIn ? { id: actor } : null },
    "@/lib/supabase/server": { createClient: async () => ({ rpc: async (name, args) => { calls.push({ name, args }); return { error }; } }) },
  };
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync("app/actions/admin-transfer.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, { exports, require: (name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  } });
  return { transfer: exports.transferCommunityAdmin, calls, refreshes, redirects };
}
function form(newAdmin = recipient, confirmed = "yes") {
  const data = new FormData(); data.set("newAdmin", newAdmin); data.set("confirmed", confirmed); return data;
}

test("handover rejects missing or malformed recipients before any write", async () => {
  for (const id of ["", "invalid", "../other-community"]) {
    const s = setup();
    assert.match((await s.transfer("community-1", {}, form(id))).error, /existing member/);
    assert.equal(s.calls.length, 0);
  }
});
test("handover requires explicit confirmation", async () => {
  const s = setup();
  assert.match((await s.transfer("community-1", {}, form(recipient, ""))).error, /Confirm/);
  assert.equal(s.calls.length, 0);
});
test("signed-out users and self-transfers cannot invoke the database", async () => {
  const guest = setup({ signedIn: false });
  assert.match((await guest.transfer("community-1", {}, form())).error, /signed out/);
  assert.equal(guest.calls.length, 0);
  const s = setup();
  assert.match((await s.transfer("community-1", {}, form(actor))).error, /yourself/);
  assert.equal(s.calls.length, 0);
});
test("handover sends only the bound community and chosen recipient to the atomic RPC", async () => {
  const s = setup(); const data = form();
  data.set("actor", "spoofed"); data.set("communityId", "spoofed"); data.set("role", "admin");
  await assert.rejects(s.transfer("community-1", {}, data), /redirect/);
  assert.equal(JSON.stringify(s.calls), JSON.stringify([{ name: "transfer_community_admin", args: { target_community: "community-1", new_admin: recipient } }]));
  assert.deepEqual(s.refreshes, ["/communities/community-1", "/communities/community-1/settings", "/profile"]);
  assert.deepEqual(s.redirects, ["/communities/community-1?adminTransferred=1"]);
});
test("denied, ineligible, and unavailable community failures never redirect", async () => {
  for (const [code, pattern] of [["42501", /current community admin/], ["22023", /eligible member/], ["55000", /no longer available/], ["P0002", /no longer available/]]) {
    const s = setup({ error: { code } });
    assert.match((await s.transfer("community-1", {}, form())).error, pattern);
    assert.equal(s.refreshes.length, 0); assert.equal(s.redirects.length, 0);
  }
});
test("unknown failures advise checking current ownership before retrying", async () => {
  const s = setup({ error: { code: "network", message: "sensitive details" } });
  const result = await s.transfer("community-1", {}, form());
  assert.match(result.error, /check the current admin/);
  assert.doesNotMatch(result.error, /sensitive details/);
  assert.equal(s.redirects.length, 0);
});
