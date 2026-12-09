import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");

test("home expedition card stays warm cream, not muddy olive mix", () => {
  assert.match(css, /\.home-expedition-card\s*\{[^}]*background:\s*var\(--bg-card\)/s);
  assert.doesNotMatch(
    css,
    /\.home-expedition-card\s*\{[^}]*color-mix\(in srgb,\s*var\(--surface-soft\)\s*82%/s,
  );
});

test("hero fills the viewport and uses readable olive glass cards", () => {
  assert.match(css, /\.hero\s*\{[^}]*height:\s*100svh/s);
  assert.match(
    css,
    /\.hero-slide-card\s*\{[^}]*background-color:\s*color-mix\(in srgb,\s*var\(--surface-olive\)/s,
  );
});

test("open mobile menu forces dark close icon on cream drawer", () => {
  assert.match(css, /body\.nav-open\s+\.header\s+\.menu-btn-bar/);
  assert.match(
    css,
    /html\.wt-route-home\s+body\.nav-open\s+\.header:not\(\.scrolled\)\s+\.menu-btn-bar/,
  );
});
