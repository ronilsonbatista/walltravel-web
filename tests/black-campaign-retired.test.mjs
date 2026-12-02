import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { isRetiredBlackPublicPath } from "../data/black-campaign-retired.js";

test("black campaign paths redirect target", () => {
  const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url)));
  const black = (vercel.redirects || []).find((r) => r.source === "/black");
  assert.ok(black);
  assert.equal(black.destination, "/vitrine");
  assert.equal(black.permanent, true);
});

test("isRetiredBlackPublicPath covers legacy aliases", () => {
  assert.equal(isRetiredBlackPublicPath("/black/foo"), true);
  assert.equal(isRetiredBlackPublicPath("/grupos"), false);
});