import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(path, dependencies, globals = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
  }).outputText;
  vm.runInNewContext(source, {exports, ...globals, require(name) {
    if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  }});
  return exports;
}

function notices({profile = {id: "current-user", is_platform_admin: false}, fail = false} = {}) {
  const calls = [];
  const countReads = [];
  let profileReads = 0;
  const client = {from(table) {
    countReads.push(table);
    const result = {count: table === "notifications" ? 3 : 7, error: null};
    const chain = {select: () => chain, eq: () => chain, is: () => chain,
      then: (resolve, reject) => Promise.resolve(result).then(resolve, reject)};
    return chain;
  }, rpc: async () => ({data: [], error: null})};
  const dependencies = {
    "next/cache": { updateTag() {},revalidatePath() {}},
    "@/lib/profile": {getCurrentProfile: async () => {
      profileReads++;
      if (fail) throw new Error("private provider details");
      return profile;
    }},
    "@/lib/supabase/server": {createClient: async () => client},
    "@/lib/governance/shared": {isUuid: () => true},
  };
  const notifications = load("app/actions/notifications.ts", dependencies);
  const governance = load("app/actions/governance.ts", dependencies);
  const {GET} = load("app/api/notices/route.ts", {
    "@/app/actions/notifications": {getNotificationNotice: async () => {calls.push("notifications"); return notifications.getNotificationNotice();}},
    "@/app/actions/governance": {getReviewNotice: async () => {calls.push("reviews"); return governance.getReviewNotice();}},
  }, {URL, Response});
  return {calls, countReads, profileReads: () => profileReads, get: kind => GET(new Request(`https://example.test/api/notices?kind=${kind}&user_id=another-user`))};
}

test("background count reads respect signed-out sessions and never cache private results", async () => {
  const guest = notices({profile: null});
  const response = await guest.get("notifications");
  assert.equal((await response.json()).count, 0);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("vary"), "Cookie");
  assert.equal(guest.countReads.length, 0);
  const signedIn = notices();
  assert.deepEqual(await (await signedIn.get("notifications")).json(), {count: 3, unavailable: false});
  assert.deepEqual(signedIn.calls, ["notifications"]);
  assert.equal(signedIn.profileReads(), 1);
});

test("review count requests cannot bypass the platform admin check", async () => {
  const member = notices();
  assert.deepEqual(await (await member.get("reviews")).json(), {count: 0, unavailable: false});
  assert.equal(member.countReads.length, 0);
  const admin = notices({profile: {id: "admin", is_platform_admin: true}});
  assert.equal((await (await admin.get("reviews")).json()).count, 7);
  assert.deepEqual(admin.calls, ["reviews"]);
});

test("invalid count requests and backend outages return safe errors", async () => {
  const invalid = notices();
  assert.equal((await invalid.get("private-records")).status, 400);
  assert.equal(invalid.calls.length, 0);
  const unavailable = await notices({fail: true}).get("notifications");
  assert.equal(unavailable.status, 503);
  assert.doesNotMatch(await unavailable.text(), /private provider/);
});

test("independent background counters start together without Server Action dispatch", async () => {
  const pending = [], requests = [];
  const client = load("lib/notices/client.ts", {}, {AbortSignal, fetch: (url, options) => {
    requests.push({url, options});
    return new Promise(resolve => pending.push(() => resolve(Response.json({count: 2, unavailable: false}))));
  }});
  const notification = client.getNotificationNotice();
  const review = client.getReviewNotice();
  assert.equal(requests.length, 2);
  assert.equal(requests[0].options.cache, "no-store");
  assert.equal(requests[0].options.credentials, "same-origin");
  assert.ok(requests.every(request => request.url.startsWith("/api/notices?kind=")));
  pending.forEach(resolve => resolve());
  assert.equal((await notification).count, 2);
  assert.equal((await review).count, 2);
});
