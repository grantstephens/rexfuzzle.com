import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../src/assets/js/analytics.js", import.meta.url), "utf8");

// Runs the loader against a minimal document and reports the scripts it added.
function run(prerendering) {
  const added = [];
  let activate;
  const document = {
    prerendering,
    head: { appendChild: (script) => added.push(script) },
    createElement: () => ({ dataset: {} }),
    addEventListener: (type, listener) => {
      if (type === "prerenderingchange") activate = listener;
    },
  };
  vm.runInNewContext(source, { document });
  return { added, activate: () => activate() };
}

const hosts = (page) => page.added.map((script) => new URL(script.src).host);

test("a normal page view loads the tracker and the bot check straight away", () => {
  assert.deepEqual(hosts(run(false)), ["a7s.hub13.xyz", "detomate.hub13.xyz"]);
});

test("a prerendered page loads them only once it is shown", () => {
  const page = run(true);
  assert.equal(page.added.length, 0);
  page.activate();
  assert.deepEqual(hosts(page), ["a7s.hub13.xyz", "detomate.hub13.xyz"]);
});
