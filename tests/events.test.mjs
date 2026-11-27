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
    if (!(name in dependencies)) throw new Error(`Unexpected dependency ${name}`);
    return dependencies[name];
  } }, { filename: path });
  return exports;
}
const shared = load("lib/events/shared.ts");

function setup({ signedIn = true, databaseError = null, row = { id: "event-1" } } = {}) {
  const requests = [], refreshes = [];
  const actions = load("app/actions/events.ts", {
    "next/cache": { revalidatePath: (path) => refreshes.push(path) },
    "@/lib/profile": { getCurrentProfile: async () => signedIn ? { id: "actual-user" } : null },
    "@/lib/events/shared": shared,
    "@/lib/supabase/server": { createClient: async () => ({ rpc: async (name,values) => {
      requests.push({rpc:name,values}); return {error:databaseError};
    }, from(table) {
      function request(operation, values) {
        const entry = { table, operation, values, filters: [] };
        requests.push(entry);
        const result = { data: databaseError ? null : row, error: databaseError };
        const chain = {
          eq(column, value) { entry.filters.push([column, value]); return chain; },
          select() { return chain; }, maybeSingle: async () => result,
          then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
        };
        return chain;
      }
      return { insert: (v) => request("insert", v), update: (v) => request("update", v), delete: () => request("delete") };
    } }) },
  });
  return { ...actions, requests, refreshes };
}
function form(overrides = {}) {
  const data = new FormData();
  const values = { title: " Meetup ", description: " Play some chess. ", location: " Library ", startsAt: "2090-06-01T18:30", ...overrides };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

test("Istanbul datetime conversion is independent of the host timezone", () => {
  const oldZone = process.env.TZ;
  try {
    for (const zone of ["UTC", "America/New_York", "Asia/Tokyo"]) {
      process.env.TZ = zone;
      assert.equal(shared.parseEventTime("2026-11-16T18:30"), "2026-11-16T15:30:00.000Z");
      assert.equal(shared.eventTimeInput("2026-11-16T15:30:00.000Z"), "2026-11-16T18:30");
    }
  } finally { if (oldZone === undefined) delete process.env.TZ; else process.env.TZ = oldZone; }
});

test("impossible dates and malformed times are rejected", () => {
  for (const value of ["", "2026-02-30T18:30", "2026-13-01T18:30", "2026-11-16T25:30", "2026-11-16T18:30Z", "bad"]) {
    assert.equal(shared.parseEventTime(value), null, value);
  }
});

test("past and exact-current start times are rejected", () => {
  const values = { title: "Meetup", description: "Chess", location: "Library", startsAt: "2026-11-16T18:30" };
  assert.match(shared.validateEvent(values, Date.parse("2026-11-16T15:30:00Z")).error, /future/);
  assert.match(shared.validateEvent(values, Date.parse("2026-11-17T00:00:00Z")).error, /future/);
});

test("all event actions block signed-out users", async () => {
  const s = setup({ signedIn: false });
  for (const result of [await s.saveEvent("c", null, form()), await s.cancelEvent("c", "e"), await s.setEventRsvp("c", "e", true), await s.setEventRsvp("c", "e", false)]) assert.match(result.error, /signed out/);
  assert.equal(s.requests.length, 0);
});

test("invalid event content never reaches the database", async () => {
  for (const input of [{ title: "Hi" }, { title: "x".repeat(121) }, { description: "  " }, { description: "x".repeat(3001) }, { location: "" }, { location: "x".repeat(201) }, { startsAt: "2020-01-01T12:00" }]) {
    const s = setup();
    assert.ok((await s.saveEvent("c", null, form(input))).error);
    assert.equal(s.requests.length, 0);
  }
});

test("creation ignores spoofed ownership and converts local time to UTC", async () => {
  const s = setup();
  assert.equal((await s.saveEvent("community-1", null, form({ created_by: "fake", community_id: "fake", status: "cancelled" }))).saved, true);
  const row = s.requests[0].values;
  assert.equal(row.created_by, "actual-user");
  assert.equal(row.community_id, "community-1");
  assert.equal(row.title, "Meetup");
  assert.equal(row.status, undefined);
  assert.equal(shared.eventTimeInput(row.starts_at), "2090-06-01T18:30");
  assert.deepEqual(s.refreshes, ["/communities/community-1"]);
});

test("editing and cancellation constrain both event and community IDs", async () => {
  const s = setup();
  await s.saveEvent("c", "e", form({ created_by: "fake", status: "cancelled" }));
  await s.cancelEvent("c", "e");
  for (const r of s.requests) assert.equal(JSON.stringify(r.filters), JSON.stringify([["community_id", "c"], ["id", "e"]]));
  assert.equal(s.requests[0].values.created_by, undefined);
  assert.equal(s.requests[0].values.status, undefined);
  assert.equal(s.requests[1].values.status, "cancelled");
});

test("zero-row or denied mutations do not report success", async () => {
  for (const config of [{ row: null }, { databaseError: { code: "42501" } }]) {
    const s = setup(config);
    assert.ok((await s.saveEvent("c", "e", form())).error);
    assert.ok((await s.cancelEvent("c", "e")).error);
    assert.equal(s.refreshes.length, 0);
  }
});

test("RSVPs always belong to the caller; withdrawal scopes both IDs and user", async () => {
  const s = setup();
  assert.equal((await s.setEventRsvp("c", "e", true)).saved, true);
  assert.equal(s.requests[0].rpc,"register_for_event");
  assert.equal(JSON.stringify(s.requests[0].values), JSON.stringify({ target_event:"e",responses:{} }));
  await s.setEventRsvp("c", "e", false);
  assert.equal(JSON.stringify(s.requests[1].filters), JSON.stringify([["community_id", "c"], ["event_id", "e"], ["user_id", "actual-user"]]));
});

test("failed registration RPCs never claim attendance was saved", async () => {
  const duplicate = setup({ databaseError: { code: "23505" } });
  assert.ok((await duplicate.setEventRsvp("c", "e", true)).error);
  const denied = setup({ databaseError: { code: "42501" } });
  assert.ok((await denied.setEventRsvp("c", "e", true)).error);
  assert.ok((await denied.setEventRsvp("c", "e", false)).error);
  assert.equal(denied.refreshes.length, 0);
});

test("signup questions and answers enforce input limits before database writes",async()=>{
  for(const signupQuestions of ["bad json",JSON.stringify([{id:"q",label:"",required:true}]),JSON.stringify(Array(6).fill({id:"q",label:"Valid",required:true}))]){
    const s=setup();assert.ok((await s.saveEvent("c",null,form({signupQuestions}))).error);assert.equal(s.requests.length,0);
  }
  const questions=[{id:"equipment",label:" Equipment needed? ",required:true}];
  const s=setup();assert.ok((await s.saveEvent("c",null,form({signupQuestions:JSON.stringify(questions)}))).saved);
  assert.equal(s.requests[0].values.signup_questions[0].label,"Equipment needed?");
  await s.setEventRsvp("c","e",true,{equipment:"A board"});
  assert.equal(s.requests[1].values.responses.equipment,"A board");
  const bad=setup();assert.ok((await bad.setEventRsvp("c","e",true,{equipment:"x".repeat(501)})).error);assert.equal(bad.requests.length,0);
});
