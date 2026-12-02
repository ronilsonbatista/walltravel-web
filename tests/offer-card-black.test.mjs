import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isBlackExclusivePackage,
  mapProduct,
  publicPackageTags,
} from "../data/platform-api.js";
import { isRetiredBlackPublicPath } from "../data/black-campaign-retired.js";

describe("catalog:black offer cards", () => {
  it("strips campaign tags from public chips and flags catalog:black", () => {
    assert.deepEqual(
      publicPackageTags(["praia", "bf:nacional", "catalog:black", "legacy:abc"]),
      ["praia"],
    );
    const foz = mapProduct({
      slug: "foz-do-iguacu",
      name: "Foz do Iguaçu",
      destinationLabel: "Foz do Iguaçu",
      durationLabel: "5 noites",
      priceFrom: "3258.00",
      currency: "BRL",
      tags: ["bf:nacional", "catalog:black"],
    });
    assert.deepEqual(foz.tags, []);
    assert.equal(isBlackExclusivePackage(foz), true);
  });

  it("retires public /black routes", () => {
    assert.equal(isRetiredBlackPublicPath("/black"), true);
    assert.equal(isRetiredBlackPublicPath("/black-wall-travel/"), true);
    assert.equal(isRetiredBlackPublicPath("/vitrine"), false);
  });
});