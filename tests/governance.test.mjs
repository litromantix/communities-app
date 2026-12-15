import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
function load(path, dependencies = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(code, { exports, require(name) { if (!(name in dependencies)) throw new Error(`Unexpected dependency ${name}`); return dependencies[name]; } });
  return exports;
}
const shared = load("lib/governance/shared.ts");
const id = "10000000-0000-4000-8000-000000000001";
function setup({ signedIn = true, platform = false, error = null, data = [], pending = 0, countError = null } = {}) {
  const calls = [], refreshes = [], countReads = [];
  const actions = load("app/actions/governance.ts", {
    "next/cache": { updateTag() {}, revalidatePath: (...args) => refreshes.push(args) },
    "@/lib/profile": { getCurrentProfile: async () => signedIn ? { id, is_platform_admin: platform } : null },
    "@/lib/governance/shared": shared,
    "@/lib/supabase/server": { createClient: async () => ({
      rpc: async (rpc, args) => { calls.push({ rpc, args }); return { error, data }; },
      from(table) { return { select(columns, options) { return { eq: async (column, value) => {
        countReads.push({ table, columns, options, column, value });
        return { count: pending, error: countError };
      } }; } }; },
    }) },
  });
  return { ...actions, calls, refreshes, countReads };
}
function form(values) { const data = new FormData(); for (const [k,v] of Object.entries(values)) data.set(k,v); return data; }
const proposalForm = () => form({ target: id, reason: "A clear and fair explanation of the concern.", confirmed: "yes" });
const reviewForm = () => form({ decision: "keep", note: "Reviewed the community concern.", confirmed: "yes" });

test("strict majority thresholds include every eligible voter", () => {
  assert.equal(shared.removalThreshold(2), 2); assert.equal(shared.removalThreshold(3), 2); assert.equal(shared.removalThreshold(4), 3);
});
test("all voting mutations reject signed-out callers", async () => {
  const s = setup({ signedIn: false });
  const results = [await s.proposeRemoval(id, proposalForm()), await s.castRemovalVote(id,id,"yes"), await s.respondToRemoval(id,id,form({ response:"My response" })), await s.finalizeRemovalVote(id,id), await s.reviewAdminRemoval(id,id,reviewForm())];
  for (const r of results) assert.match(r.error,/signed out/);
  assert.equal(s.calls.length,0);
});
test("proposal validation and acknowledgement prevent accidental creation", async () => {
  const s=setup();
  for (const data of [form({target:id,reason:"short",confirmed:"yes"}),form({target:id,reason:"x".repeat(1001),confirmed:"yes"}),form({target:"bad",reason:"x".repeat(20),confirmed:"yes"}),form({target:id,reason:"x".repeat(20)})]) assert.ok((await s.proposeRemoval(id,data)).error);
  assert.equal(s.calls.length,0);
});
test("ballots reject arbitrary choices and never accept a spoofed voter", async () => {
  const s=setup(); assert.ok((await s.castRemovalVote(id,id,"maybe")).error);
  await s.castRemovalVote(id,id,"no");
  assert.equal(JSON.stringify(s.calls[0]),JSON.stringify({rpc:"cast_removal_vote",args:{proposal:id,support_removal:false}}));
});
test("responses enforce content limits", async () => {
  const s=setup();
  assert.ok((await s.respondToRemoval(id,id,form({response:"  "}))).error);
  assert.ok((await s.respondToRemoval(id,id,form({response:"x".repeat(1001)}))).error);
  assert.equal(s.calls.length,0);
});
test("community admins cannot invoke platform decisions", async () => {
  const s=setup(); assert.match((await s.reviewAdminRemoval(id,id,reviewForm())).error,/Only platform admins/); assert.equal(s.calls.length,0);
});
test("platform decisions require a note, confirmation and a whitelisted decision", async () => {
  const s=setup({platform:true});
  for (const data of [form({decision:"remove",note:"brief",confirmed:"yes"}),form({decision:"unknown",note:"x".repeat(10),confirmed:"yes"}),form({decision:"remove",note:"x".repeat(10)})]) assert.ok((await s.reviewAdminRemoval(id,id,data)).error);
  assert.equal(s.calls.length,0);
  await s.reviewAdminRemoval(id,id,reviewForm());
  assert.equal(s.calls[0].args.remove_member,false); assert.equal(s.calls[0].args.replacement,null);
});
test("denied and stale proposals do not report success or refresh", async () => {
  for (const code of ["42501","55000","22023","23505","network"]) {
    const s=setup({error:{code,message:"private details"}});
    const r=await s.castRemovalVote(id,id,"yes"); assert.ok(r.error); assert.doesNotMatch(r.error,/private details/); assert.equal(r.saved,undefined); assert.equal(s.refreshes.length,0);
  }
});

test("notification polling exposes counts only to platform admins", async () => {
  for (const config of [{signedIn:false},{platform:false}]) {
    const s=setup(config); assert.equal((await s.getReviewNotice()).count,0); assert.equal(s.calls.length,0); assert.equal(s.countReads.length,0);
  }
  const s=setup({platform:true,pending:3,data:[{reason:"private review"},{reason:"another review"}]});
  const notice=await s.getReviewNotice(); assert.equal(notice.count,5); assert.equal(notice.unavailable,false);
  assert.equal(JSON.stringify(Object.keys(notice)),JSON.stringify(["count","unavailable"]));
  assert.equal(JSON.stringify(s.countReads[0]),JSON.stringify({table:"communities",columns:"id",options:{count:"exact",head:true},column:"status",value:"pending"}));
});

test("community requests alone produce a notice and partial failures are explicit", async () => {
  const onlyCommunities = await setup({ platform:true, pending:2 }).getReviewNotice();
  assert.equal(onlyCommunities.count,2); assert.equal(onlyCommunities.unavailable,false);
  const failedRemovals = await setup({ platform:true, pending:2, error:{message:"private"} }).getReviewNotice();
  assert.equal(failedRemovals.count,2); assert.equal(failedRemovals.unavailable,true);
  const failedCommunities = await setup({ platform:true, countError:{message:"private"}, data:[{}] }).getReviewNotice();
  assert.equal(failedCommunities.count,1); assert.equal(failedCommunities.unavailable,true);
  assert.ok(!JSON.stringify(failedCommunities).includes("private"));
});

test("review badge shows pending numbers on the main navigation and links to all reviews", () => {
  const { default: Badge } = load("app/components/ModerationBadge.tsx", {
    react: React,
    "react/jsx-runtime": jsxRuntime,
    "next/link": { default: props => React.createElement("a", props) },
    "@/lib/notices/client": { getReviewNotice: async () => ({count:0,unavailable:false}) },
  });
  const render = (count, unavailable = false) => renderToStaticMarkup(React.createElement(Badge,{initialCount:count,initialUnavailable:unavailable}));
  assert.doesNotMatch(render(0), /<a /);
  assert.match(render(1), /href="\/admin"/);
  assert.match(render(1), /1 review requests pending/);
  assert.match(render(2), />2<\/a>/);
  assert.match(render(70), />50\+<\/a>/);
  assert.match(render(0,true), /count may be incomplete/);
  assert.match(render(2,true), />2<\/a>/);
});
