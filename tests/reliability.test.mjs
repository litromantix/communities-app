import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(path, dependencies = {}, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, { exports, ...globals, require(name) {
    if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  } }, { filename: path });
  return exports;
}

const id = "11111111-1111-4111-8111-111111111111";
function queryClient(result) {
  const chain = new Proxy({}, { get: (_, key) => key === "then"
    ? Promise.resolve(result).then.bind(Promise.resolve(result))
    : () => chain });
  return { from: () => chain, rpc: () => chain };
}

test("database failures never masquerade as empty communities or missing membership", async () => {
  const shared = load("lib/communities/shared.ts");
  for (const error of [null, { code: "NETWORK", message: "private database details" }]) {
    const publicMethods = load("lib/communities/public.ts", {
      "server-only": {},
      react: { cache: fn => fn },
      "next/cache": { unstable_cache: fn => fn },
      "@supabase/supabase-js": { createClient: () => queryClient({ data: null, error }) },
    }, { process: { env: { NEXT_PUBLIC_SUPABASE_URL: "https://example.test", NEXT_PUBLIC_SUPABASE_ANON_KEY: "public" } } });
    const methods = load("lib/communities/index.ts", {
      react: { cache: fn => fn },
      "@/lib/supabase/server": { createClient: async () => queryClient({ data: null, error }) },
      "./shared": shared,
      "./public": publicMethods,
    });
    for (const [method, args] of [
      ["getCategories", []], ["getPopularCommunities", []], ["getRecentCommunities", []],
      ["searchCommunities", ["", null]], ["getCommunity", [id]],
      ["getMyCommunityRequests", [id]], ["getPendingCommunities", []],
      ["getMyRole", [id, id]], ["getMembers", [id]], ["getJoinedCommunities", [id]],
    ]) {
      if (error) await assert.rejects(() => methods[method](...args), /temporarily unavailable/);
      else {
        const result = await methods[method](...args);
        assert.ok(result === null || Array.isArray(result));
      }
    }
  }
});

test("account failures differ from signed-out sessions and never expose provider messages", async () => {
  for (const scenario of [
    { claims: null, profile: null, ok: true },
    { claims: { sub: id }, profile: { id }, ok: true },
    { claims: { sub: id }, profile: null, ok: false },
    { claims: null, authError: { status: 503 }, ok: false },
    { claims: null, authError: { status: 429 }, ok: false },
    { claims: null, authError: { name: "AuthRetryableFetchError" }, ok: false },
    { claims: { sub: id }, error: { message: "private details" }, ok: false },
  ]) {
    const client = queryClient({ data: scenario.profile, error: scenario.error });
    client.auth = { getClaims: async () => ({ data: scenario.claims ? { claims: scenario.claims } : null, error: scenario.authError }) };
    const { getCurrentProfile } = load("lib/profile.ts", {
      react: { cache: fn => fn }, "@/lib/supabase/server": { createClient: async () => client },
    });
    if (scenario.ok) assert.equal((await getCurrentProfile())?.id ?? null, scenario.profile?.id ?? null);
    else await assert.rejects(getCurrentProfile, /Account information is temporarily unavailable/);
  }
});

test("profile updates only report success when a row was saved", async () => {
  for (const result of [{ data: null, error: null }, { data: null, error: { message: "private" } }, { data: { id }, error: null }]) {
    const refreshed = [];
    const client = queryClient(result);
    client.auth = { getClaims: async () => ({ data: { claims: { sub: id } } }) };
    const { updateProfile } = load("app/actions/profile.ts", {
      "next/cache": { updateTag() {}, revalidatePath: (...args) => refreshed.push(args) },
      "@/lib/supabase/server": { createClient: async () => client },
    });
    const form = new FormData(); form.set("fullName", "Test Member");
    const response = await updateProfile({}, form);
    assert.equal(Boolean(response.saved), Boolean(result.data));
    assert.equal(refreshed.length, result.data ? 1 : 0);
    if (!result.data) assert.match(response.error, /Couldn't save/);
  }
});

test("community reviews validate authority, decisions and stale requests before reporting success", async () => {
  for (const scenario of [
    { decision: "bogus", admin: true, writes: 0 },
    { decision: "approve", admin: false, writes: 0 },
    { decision: "approve", admin: true, error: { message: "private provider details" }, writes: 1 },
    { decision: "reject", admin: true, writes: 1, saved: true },
  ]) {
    const calls = [], refreshed = [];
    const { reviewCommunity } = load("app/actions/communities.ts", {
      "next/cache": { updateTag() {}, revalidatePath: path => refreshed.push(path) },
      "next/navigation": {},
      "@/lib/profile": { getCurrentProfile: async () => ({ is_platform_admin: scenario.admin }) },
      "@/lib/communities/shared": load("lib/communities/shared.ts"),
      "@/lib/supabase/server": { createClient: async () => ({ rpc: async (name, args) => { calls.push({ name, args }); return { error: scenario.error }; } }) },
    });
    const form = new FormData();
    form.set("communityId", id); form.set("decision", scenario.decision); form.set("reason", " A review note ");
    const result = await reviewCommunity({}, form);
    assert.equal(calls.length, scenario.writes);
    assert.equal(Boolean(result.saved), Boolean(scenario.saved));
    assert.ok(!JSON.stringify(result).includes("private provider"));
    if (scenario.saved) {
      assert.equal(calls[0].args.approve, false); assert.equal(calls[0].args.reason, "A review note");
      assert.ok(refreshed.includes("/communities")); assert.ok(refreshed.includes("/admin"));
    } else assert.equal(refreshed.length, 0);
  }
});

