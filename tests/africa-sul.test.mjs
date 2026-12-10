import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  AFRICA_SUL_DESCRIPTION,
  AFRICA_SUL_OG_IMAGE_PATH,
  AFRICA_SUL_PATH,
  AFRICA_SUL_TITLE,
} from "../data/africa-sul-meta.js";
import {
  applyAfricaSulDocument,
  africaSulMeta,
  CANONICAL_ORIGIN,
  isAfricaSulPath,
  resolveOgMeta,
} from "../data/og-meta-server.js";
import handler, {
  resetAfricaSulDocumentCache,
} from "../api/africa-sul-document.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "index.html"), "utf8");
const css = readFileSync(join(root, "index.css"), "utf8");
const app = readFileSync(join(root, "index.js"), "utf8");
const sitemap = readFileSync(join(root, "api/sitemap.js"), "utf8");
const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));

function sliceView(id) {
  const start = html.indexOf(`id="${id}"`);
  assert.ok(start > 0, `missing #${id}`);
  const end = html.indexOf("<!-- ===", start + 10);
  assert.ok(end > start, `missing end marker after #${id}`);
  return html.slice(start, end);
}

describe("/destinos/africa-do-sul institutional page", () => {
  const page = sliceView("africa-sul-view");

  it("exposes a public destination route with brand-first hero carousel", () => {
    assert.equal((html.match(/id="africa-sul-view"/g) || []).length, 1);
    assert.match(page, /class="as-hero"/);
    assert.match(page, /data-as-hero-carousel/);
    assert.match(page, /data-as-hero-slide/);
    assert.match(page, /data-as-hero-progress/);
    assert.equal((page.match(/data-as-hero-slide=/g) || []).length, 6);
    assert.match(page, /class="as-brand"[^>]*>WallTravel</);
    assert.match(page, /id="as-hero-title"[^>]*>África do Sul</);
    assert.match(page, /africa-do-sul\.webp/);
    assert.match(page, /Quero planejar essa viagem/);
    assert.match(app, /bindAfricaSulHeroCarousel/);
    assert.match(css, /\.as-hero-carousel/);
    assert.doesNotMatch(page, /as-hero.*badge|promo|chip/i);
  });

  it("covers Cape Town, Kruger safari rhythm, wine, stays, and includes without prices", () => {
    assert.match(page, /Cidade do Cabo/);
    assert.match(page, /Nyati Safari Lodge em Hoedspruit/);
    assert.match(page, /V&amp;A Waterfront|Waterfront/);
    assert.match(page, /Greater Kruger/);
    assert.match(page, /dois safáris|Dois safáris/i);
    assert.doesNotMatch(page, /\bbush\b/i);
    assert.match(page, /Stellenbosch|Franschhoek|Paarl/);
    assert.match(page, /Holiday Inn Express Cape Town/);
    assert.match(page, /data-as-safari/);
    assert.match(page, /O que entra no planejamento/);
    assert.doesNotMatch(page, /—/);
    assert.doesNotMatch(page, /pacote/i);
    assert.doesNotMatch(page, /alguém/i);
    assert.doesNotMatch(page, /a partir/i);
    assert.doesNotMatch(page, /R\$|48\.212|45\.000|preço|investimento/i);
  });

  it("wires SEO document, sitemap, SPA router, and WhatsApp CTAs", () => {
    assert.equal(AFRICA_SUL_PATH, "/destinos/africa-do-sul");
    assert.match(sitemap, /\/destinos\/africa-do-sul/);
    assert.match(app, /AFRICA_SUL_PATH/);
    assert.match(app, /africa-sul-view/);
    assert.match(app, /bindAfricaSulPage/);
    assert.match(css, /\.as-hero/);
    assert.match(page, /data-wa-cta/);
    assert.match(page, /data-wa-message="Olá! Vim pela página África do Sul/);
    const rewrite = (vercel.rewrites || []).find(
      (r) => r.source === "/destinos/africa-do-sul",
    );
    const catchAll = (vercel.rewrites || []).find((r) => r.destination === "/");
    assert.equal(rewrite?.destination, "/api/africa-sul-document");
    assert.ok((vercel.rewrites || []).indexOf(rewrite) < (vercel.rewrites || []).indexOf(catchAll));
  });
});

describe("africa-do-sul share meta", () => {
  it("resolves static OG tags without calling the catalog", async () => {
    assert.equal(isAfricaSulPath("/destinos/africa-do-sul/"), true);
    const meta = await resolveOgMeta({
      requestUrl: "https://www.walltravel.com.br/destinos/africa-do-sul/",
      headers: { host: "www.walltravel.com.br" },
      apiBase: "https://api.example",
      fetchJson: async () => {
        throw new Error("africa page must not call the catalog");
      },
    });
    assert.equal(meta.title, AFRICA_SUL_TITLE);
    assert.equal(meta.description, AFRICA_SUL_DESCRIPTION);
    assert.equal(
      meta.imageUrl,
      `${CANONICAL_ORIGIN}${AFRICA_SUL_OG_IMAGE_PATH}`,
    );
    assert.equal(meta.pageUrl, `${CANONICAL_ORIGIN}${AFRICA_SUL_PATH}`);
  });

  it("patches the SPA document for crawlers", () => {
    const patched = applyAfricaSulDocument(html, CANONICAL_ORIGIN);
    const expected = africaSulMeta(CANONICAL_ORIGIN);
    assert.match(patched, new RegExp(`<title>${expected.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</title>`));
    assert.match(
      patched,
      new RegExp(`property="og:image" content="${expected.imageUrl}"`),
    );
    assert.match(
      patched,
      /property="og:url" content="https:\/\/www\.walltravel\.com\.br\/destinos\/africa-do-sul"/,
    );
    assert.match(patched, /id="africa-sul-view"/);
  });

  it("returns the patched document from the edge handler", async () => {
    resetAfricaSulDocumentCache();
    const original = globalThis.fetch;
    globalThis.fetch = async (url) => {
      assert.equal(String(url), "https://www.walltravel.com.br/");
      return new Response(html, {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    };
    try {
      const res = await handler(
        new Request("https://www.walltravel.com.br/destinos/africa-do-sul", {
          headers: { host: "www.walltravel.com.br" },
        }),
      );
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("x-walltravel-og"), "africa-sul");
      const body = await res.text();
      assert.match(body, /África do Sul: Cidade do Cabo e Kruger \| WallTravel/);
      assert.doesNotMatch(body, /property="og:image" content="[^"]*noronha/);
    } finally {
      globalThis.fetch = original;
      resetAfricaSulDocumentCache();
    }
  });
});
