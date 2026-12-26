import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/new-post.mjs", import.meta.url));

test("new-post quotes titles that would otherwise break the frontmatter", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "new-post-"));
  try {
    const title = 'Printing: the "easy" part';
    execFileSync(process.execPath, [script, title], { cwd: dir, stdio: "ignore" });
    const post = fs.readFileSync(path.join(dir, "src/content/posts/printing-the-easy-part.md"), "utf8");
    // A JSON string is also a valid YAML double-quoted scalar.
    assert.equal(JSON.parse(post.match(/^title: (.*)$/m)[1]), title);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
