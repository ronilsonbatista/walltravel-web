import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  FIXED_CATEGORY_COVERS,
  resolveCategoryCover,
} from "../data/category-covers.js";
import { mapCategory } from "../data/platform-api.js";

describe("fixed category covers", () => {
  it("ignores the cover the API derives from the newest package", () => {
    const apiCover = "https://example.com/storage/experiences/some-package/cover.webp";
    for (const slug of Object.keys(FIXED_CATEGORY_COVERS)) {
      assert.equal(
        mapCategory({ slug, name: slug, coverImageUrl: apiCover }).image,
        FIXED_CATEGORY_COVERS[slug],
      );
    }
  });

  it("returns the same cover whatever the API sends", () => {
    const a = resolveCategoryCover("turquia", "https://x/a.jpg");
    const b = resolveCategoryCover("turquia", null);
    assert.equal(a, b);
  });

  it("keeps the API cover for categories without a fixed one", () => {
    assert.equal(resolveCategoryCover("nordeste", " https://x/n.jpg "), "https://x/n.jpg");
    assert.equal(resolveCategoryCover("nordeste", null), null);
  });

  it("ships a local file for every fixed cover hosted in this repo", () => {
    for (const url of Object.values(FIXED_CATEGORY_COVERS)) {
      const path = url.replace("https://www.walltravel.com.br", "");
      const file = fileURLToPath(new URL(`../public${path}`, import.meta.url));
      assert.ok(existsSync(file), `missing ${file}`);
    }
  });
});
