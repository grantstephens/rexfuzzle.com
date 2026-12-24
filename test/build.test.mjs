import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import Eleventy from "@11ty/eleventy";

// The real site takes a while to build, so every test here shares one build.
let build;
function buildSite() {
  build ??= new Eleventy("src", "_site", { configPath: "eleventy.config.js" }).toJSON();
  return build;
}

test("feed and structured data only reference images the build publishes", async () => {
  const results = await buildSite();
  const feed = results.find((page) => page.url === "/feed/feed.xml").content;
  const feedImages = [...feed.matchAll(/&lt;img [^\n]*?src=&quot;(.*?)&quot;/g)].map((m) => m[1]);
  const jsonLdImages = results.flatMap((page) =>
    [...page.content.matchAll(/"image": "([^"]+)"/g)].map((m) => m[1])
  );
  assert.ok(feedImages.length > 0 && jsonLdImages.length > 0);
  for (const url of [...feedImages, ...jsonLdImages]) {
    assert.match(url, /^https:\/\//, "image URLs must be absolute");
    const { host, pathname } = new URL(url);
    if (host === "rexfuzzle.com") assert.ok(existsSync(`_site${pathname}`), `${url} is not published`);
  }
  assert.doesNotMatch(feed, /(?:href|src)=&quot;\/(?!\/)/, "feed links must be absolute");
});

test("site builds and renders the homepage", async () => {
  const results = await buildSite();
  const home = results.find((page) => page.url === "/");
  assert.ok(home, "expected a page at /");
  assert.match(home.content, /href="\/posts\//);
});
