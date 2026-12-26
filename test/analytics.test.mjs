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

test("a normal page view loads the tracker straight away", () => {
  assert.equal(run(false).added.length, 1);
});

test("a prerendered page loads the tracker only once it is shown", () => {
  const page = run(true);
  assert.equal(page.added.length, 0);
  page.activate();
  assert.equal(page.added.length, 1);
});
