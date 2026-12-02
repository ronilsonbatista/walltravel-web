import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mapProduct, sortPackagesByPrice } from "../data/platform-api.js";

describe("vitrine ordem por valor de investimento", () => {
  it("sortPackagesByPrice puts the cheapest priceFrom first", () => {
    const ordered = sortPackagesByPrice([
      { slug: "caro", priceFrom: 18015 },
      { slug: "barato", priceFrom: 999.9 },
      { slug: "medio", priceFrom: 5000 },
    ]);
    assert.deepEqual(
      ordered.map((p) => p.slug),
      ["barato", "medio", "caro"],
    );
  });

  it("puts packages without price last", () => {
    const ordered = sortPackagesByPrice([
      { slug: "sem-preco", priceFrom: null },
      { slug: "caro", priceFrom: 9000 },
      { slug: "barato", priceFrom: 100 },
    ]);
    assert.deepEqual(
      ordered.map((p) => p.slug),
      ["barato", "caro", "sem-preco"],
    );
  });

  it("keeps cadastro order (newest first, then slug) on price ties", () => {
    const ordered = sortPackagesByPrice([
      { slug: "antigo", priceFrom: 1000, createdAt: "2025-01-01T00:00:00.000Z" },
      { slug: "b-recente", priceFrom: 1000, createdAt: "2026-10-01T00:00:00.000Z" },
      { slug: "a-recente", priceFrom: 1000, createdAt: "2026-10-01T00:00:00.000Z" },
    ]);
    assert.deepEqual(
      ordered.map((p) => p.slug),
      ["a-recente", "b-recente", "antigo"],
    );
  });

  it("does not mutate input, price, text or image", () => {
    const input = [
      { slug: "b", name: "B", priceFrom: 2, image: "/b.jpg" },
      { slug: "a", name: "A", priceFrom: 1, image: "/a.jpg" },
    ];
    const snapshot = JSON.parse(JSON.stringify(input));
    const ordered = sortPackagesByPrice(input);
    assert.deepEqual(input, snapshot);
    assert.deepEqual(ordered, [snapshot[1], snapshot[0]]);
  });

  it("mapProduct carries createdAt (falls back to publishedAt)", () => {
    const withCreated = mapProduct({
      slug: "a",
      name: "A",
      createdAt: "2026-10-01T12:00:00.000Z",
      priceFrom: "1000",
    });
    assert.equal(withCreated.createdAt, "2026-10-01T12:00:00.000Z");

    const fallback = mapProduct({
      slug: "b",
      name: "B",
      publishedAt: "2026-09-01T00:00:00.000Z",
      priceFrom: "1000",
    });
    assert.equal(fallback.createdAt, "2026-09-01T00:00:00.000Z");
  });
});
