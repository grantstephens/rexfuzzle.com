import { test } from "node:test";
import assert from "node:assert/strict";
import { adjacentPosts } from "./adjacent.mjs";

const posts = ["first", "second", "third"].map((slug) => ({ data: { slug } }));

test("adjacentPosts returns the neighbours in publication order", () => {
  assert.deepEqual(adjacentPosts(posts, "second"), { older: posts[0], newer: posts[2] });
});

test("adjacentPosts has nothing beyond the first and latest posts", () => {
  assert.equal(adjacentPosts(posts, "first").older, null);
  assert.equal(adjacentPosts(posts, "third").newer, null);
});

test("adjacentPosts offers no links for a page that is not a post", () => {
  assert.deepEqual(adjacentPosts(posts, "about"), { older: null, newer: null });
});
