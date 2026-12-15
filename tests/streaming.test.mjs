import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToPipeableStream } from "react-dom/server";
import { Writable } from "node:stream";
import { finished } from "node:stream/promises";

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


test("homepage hero and search render while community lists are suspended", async () => {
  let release;
  const data = new Promise(resolve => { release = resolve; });
  const Home = load("app/page.tsx", {
    react: React, "react/jsx-runtime": jsxRuntime,
    "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children) },
    "./components/SearchBar": { default: () => React.createElement("input", { "aria-label": "Search communities" }) },
    "./components/PlatformGuide": { default: () => React.createElement("p", null, "How it works") },
    "./components/HomeCategories": { default: () => null },
    "./components/HomeCommunities": { default: function DelayedCommunities() { React.use(data); return React.createElement("h2", null, "Loaded community list"); } },
    "./components/SectionLoading": { default: () => React.createElement("p", null, "Loading communities") },
  }).default;
  let html = "", ready;
  const shell = new Promise(resolve => { ready = resolve; });
  const output = new Writable({ write(chunk, encoding, callback) { html += chunk.toString(); callback(); } });
  const stream = renderToPipeableStream(React.createElement(Home), {
    onShellReady() { stream.pipe(output); ready(); },
    onShellError(error) { ready(); output.destroy(error); },
  });
  try {
    await shell;
    assert.match(html, /Find your people/);
    assert.match(html, /Search communities/);
    assert.match(html, /How it works/);
    assert.match(html, /Loading communities/);
    assert.doesNotMatch(html, /Loaded community list/);
  } finally {
    release();
    await finished(output);
  }
  assert.match(html, /Loaded community list/);
});
