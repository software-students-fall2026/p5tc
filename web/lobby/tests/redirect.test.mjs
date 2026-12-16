import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

// The application root decides whether to show sign-in or open the game.
const home = "http://localhost:8000/";

for (const page of ["index.html", "tests/poses.html"]) {
  test(`${page} sends old bookmarks and fallback clicks to the game home`, async () => {
    const html = await readFile(new URL(`../${page}`, import.meta.url), "utf8");
    const refresh = html.match(/<meta\s+http-equiv="refresh"\s+content="0;\s*url=([^"]+)"/i);
    const link = html.match(/<a\s+href="([^"]+)">[^<]+<\/a>/i);

    assert.equal(refresh?.[1], home);
    assert.equal(link?.[1], home);
    assert.doesNotMatch(html, /<(?:canvas|script|iframe)\b/i);
  });
}
