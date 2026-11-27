import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(path, dependencies = {}, globals = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(source, { exports, URL, URLSearchParams, Error, ...globals, require(name) {
    if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  } });
  return exports;
}
const shared = load("lib/events/shared.ts");
const sharing = load("lib/events/sharing.ts", { "./shared": shared });
const event = {
  id: "10000000-0000-4000-8000-000000000001", community_id: "20000000-0000-4000-8000-000000000002",
  title: "Chess & friends #1", description: "Private body not included", location: "Room 2 & courtyard",
  starts_at: "2027-01-10T16:00:00Z", status: "scheduled", going_count: 1, is_going: false,
  my_note:{message:"A private participant question",reply:"A private organizer reply"},
};

test("sharing uses an event-specific link and Istanbul time without forwarding session parameters", () => {
  const details = sharing.eventShareDetails(event, "https://comms.example/?token=private");
  const url = new URL(details.url);
  assert.equal(url.pathname, `/communities/${event.community_id}`);
  assert.equal(url.search, `?event=${event.id}`);
  assert.equal(url.hash, `#event-${event.id}`);
  assert.match(details.text, /19:00 \(Istanbul time\)/);
  assert.ok(!details.text.includes(event.description));
  assert.ok(!JSON.stringify(details).includes(event.my_note.message));
  assert.ok(!JSON.stringify(details).includes(event.my_note.reply));
  assert.ok(!details.url.includes("token"));
  const whatsapp = new URL(details.whatsappUrl);
  assert.equal(whatsapp.origin, "https://wa.me");
  assert.equal(whatsapp.searchParams.get("text"), `${details.text}\n${details.url}`);
  assert.ok(details.text.includes(event.location));
  assert.match(sharing.eventShareDetails({ ...event, status: "cancelled" }, "https://comms.example").text, /^Cancelled:/);
});

// Exercise event handlers with controlled browser capabilities. No messages are sent.
function setup({ clipboardError = false, shareError = null, nativeShare = true } = {}) {
  const states = [], copies = [], shares = [];
  let cursor = 0;
  const navigator = {
    clipboard: { writeText: async value => { if (clipboardError) throw new Error("denied"); copies.push(value); } },
    ...(nativeShare ? { share: async value => { shares.push(value); if (shareError) throw shareError; } } : {}),
  };
  const jsx = (type, props) => ({ type, props });
  const { default: Component } = load("app/communities/[id]/EventShare.tsx", {
    react: {
      useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], value => { states[index] = value; }]; },
      useId: () => "share-options", useEffect: () => {},
    },
    "react/jsx-runtime": { jsx, jsxs: jsx }, "@/lib/events/sharing": sharing,
  }, { navigator, window: { location: { origin: "https://comms.example" } } });
  function render() { cursor = 0; return Component({ event }); }
  function all(node) { if (!node || typeof node !== "object") return []; return [node, ...[node.props?.children].flat(Infinity).flatMap(all)]; }
  function content(node) { return typeof node === "string" ? node : Array.isArray(node) ? node.map(content).join("") : content(node?.props?.children ?? ""); }
  const button = label => all(render()).find(node => node.type === "button" && content(node) === label);
  const text = () => all(render()).filter(node => node.type === "p").map(node => node.props.children).join(" ");
  return { render, button, text, copies, shares, open: () => button("Share event").props.onClick(), all };
}

test("WhatsApp is an explicit link, copying reports success, and native sharing is optional", async () => {
  const s = setup({ nativeShare: false });
  assert.equal(s.button("Copy link"), undefined);
  s.open();
  assert.equal(s.button("More options"), undefined);
  const link = s.all(s.render()).find(node => node.type === "a");
  assert.match(link.props.href, /^https:\/\/wa.me\/\?text=/);
  assert.equal(link.props.rel, "noopener noreferrer");
  assert.equal(s.shares.length, 0);
  await s.button("Copy link").props.onClick();
  assert.match(s.copies[0], /\?event=/); assert.match(s.text(), /Link copied/);
});

test("clipboard failures offer manual copying instead of reporting success", async () => {
  const s = setup({ clipboardError: true }); s.open();
  await s.button("Copy link").props.onClick();
  assert.match(s.text(), /Select the event link below/);
  assert.doesNotMatch(s.text(), /Link copied/);
  const input = s.all(s.render()).find(node => node.type === "input");
  assert.equal(input.props.readOnly, true); assert.match(input.props.value, /#event-/);
});

test("native share cancellation is silent and other failures retain alternative options", async () => {
  for (const name of [null, "AbortError", "NotAllowedError"]) {
    const error = name ? Object.assign(new Error("provider details"), { name }) : null;
    const s = setup({ shareError: error }); s.open();
    await s.button("More options").props.onClick();
    assert.equal(s.shares.length, 1);
    assert.match(s.shares[0].url, /#event-/);
    assert.ok(!s.text().includes("provider details"));
    if (name === "NotAllowedError") assert.match(s.text(), /Try WhatsApp or copy/);
    else assert.doesNotMatch(s.text(), /Sharing didn't open/);
  }
});
