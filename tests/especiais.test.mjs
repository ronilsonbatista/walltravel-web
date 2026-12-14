import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { AFRICA_ESPECIAL, AFRICA_OFFER_SLUGS, PUBLICADO } from "../data/especiais/africa.js";
import {
  ESPECIAIS,
  getEspecialByPath,
  getEspecialBySlug,
  listEspecialPaths,
  parseEspecialSlug,
} from "../data/especiais/index.js";
import { formatEspecialPrice, selectEspecialOffers } from "../data/especiais/offers.js";
import {
  buildEspecialJsonLd,
  createMapProjection,
  renderEspecialPage,
  renderOffersList,
  especialOffersSection,
} from "../data/especiais/render.js";
import { appendUtmRef, formatUtmRef } from "../data/especiais/attribution.js";
import {
  applyEspecialDocument,
  demoteStaticH1,
  fetchEspecialOffers,
} from "../data/especiais/document.js";
import { mapProduct } from "../data/platform-api.js";
import handler, { resetEspecialDocumentCache } from "../api/especial-document.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const indexHtml = readFileSync(join(root, "index.html"), "utf8");
const css = readFileSync(join(root, "index.css"), "utf8");
const app = readFileSync(join(root, "index.js"), "utf8");
const sitemap = readFileSync(join(root, "api/sitemap.js"), "utf8");
const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));

const API_ITEMS = {
  "safari-cidade-do-cabo": {
    slug: "safari-cidade-do-cabo",
    name: "Safári + Cidade do Cabo",
    shortDescription: "3 noites em lodge de safári all inclusive",
    destinationLabel: "Hoedspruit e Cidade do Cabo · África do Sul",
    durationLabel: "10 noites · 11 dias",
    priceFrom: "37638.00",
    priceUnit: "PER_COUPLE",
    currency: "BRL",
    coverImageUrl: "https://example.com/a.jpg",
    tags: ["África do Sul", "Safári"],
  },
  "cidade-do-cabo": {
    slug: "cidade-do-cabo",
    name: "Cidade do Cabo",
    shortDescription: "Cidade do Cabo e safári no Aquila",
    destinationLabel: "Cidade do Cabo · África do Sul",
    durationLabel: "6 noites · 7 dias",
    priceFrom: "10500.00",
    priceUnit: "PER_PERSON",
    currency: "BRL",
    coverImageUrl: "https://example.com/b.jpg",
    tags: [],
  },
};

const mapped = Object.values(API_ITEMS).map((item) => mapProduct(item));

function allText(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => allText(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => allText(v, out));
  return out;
}

const COPY_STRINGS = allText(
  AFRICA_ESPECIAL,
).filter((s) => !/^(https?:)?\/|^[a-z0-9-]+$/i.test(s) || /\s/.test(s));

describe("Especiais WallTravel registry", () => {
  it("serves /especiais/africa and resolves only registered slugs", () => {
    assert.equal(AFRICA_ESPECIAL.path, "/especiais/africa");
    assert.equal(parseEspecialSlug("/especiais/africa"), "africa");
    assert.equal(parseEspecialSlug("/especiais/africa/"), "africa");
    assert.equal(parseEspecialSlug("/especiais/turquia"), null);
    assert.equal(parseEspecialSlug("/especiais/"), null);
    assert.equal(parseEspecialSlug("/especiais/%E0%A4%A"), null);
    assert.equal(getEspecialByPath("/especiais/africa"), ESPECIAIS.africa);
    assert.equal(getEspecialBySlug("africa"), ESPECIAIS.africa);
    assert.equal(getEspecialBySlug("__proto__"), null);
    assert.equal(PUBLICADO, false);
    assert.equal(AFRICA_ESPECIAL.publicado, PUBLICADO);
    assert.deepEqual(listEspecialPaths(), []);
    assert.deepEqual(listEspecialPaths({ africa: { ...AFRICA_ESPECIAL, publicado: true } }), ["/especiais/africa"]);
  });

  it("keeps the offer list in one provisional, easy to swap array", () => {
    const offers = especialOffersSection(AFRICA_ESPECIAL);
    assert.deepEqual(offers.slugs, AFRICA_OFFER_SLUGS);
    assert.ok(AFRICA_OFFER_SLUGS.length >= 1);
  });
});

describe("Especiais copy rules", () => {
  const page = renderEspecialPage(AFRICA_ESPECIAL, { offers: mapped });
  const visible = page.replace(/<[^>]+>/g, " ");

  it("never uses an em dash, the word pacote or alguém", () => {
    for (const text of [...COPY_STRINGS, visible]) {
      assert.doesNotMatch(text, /\u2014/, `em dash em: ${text.slice(0, 80)}`);
      assert.doesNotMatch(text, /pacote/i, `pacote em: ${text.slice(0, 80)}`);
      assert.doesNotMatch(text, /algu[eé]m/i, `alguém em: ${text.slice(0, 80)}`);
    }
  });

  it("does not hardcode any price in the curation", () => {
    for (const text of COPY_STRINGS) {
      assert.doesNotMatch(text, /R\$\s*\d/, `preço escrito à mão: ${text.slice(0, 80)}`);
    }
  });
});

describe("Especiais page markup", () => {
  const page = renderEspecialPage(AFRICA_ESPECIAL, { offers: mapped });

  it("has exactly one H1 and keyword headings in anchored sections", () => {
    assert.equal((page.match(/<h1[\s>]/g) || []).length, 1);
    const h1 = page.match(/<h1[^>]*id="esp-hero-title"[^>]*>([\s\S]*?)<\/h1>/)[1];
    assert.equal(h1.replace(/<[^>]+>/g, ""), "África do Sul: safári no Kruger, Joanesburgo, Garden Route e Cidade do Cabo");
    assert.match(h1, /<span class="esp-nobr">Garden Route<\/span>/);
    for (const id of ["regioes", "safari-kruger", "cidade-do-cabo", "roteiro", "incluso", "planejamentos", "perguntas"]) {
      assert.match(page, new RegExp(`<section[^>]*id="${id}"`), `missing #${id}`);
      assert.match(page, new RegExp(`href="#${id}"`), `nav sem link para #${id}`);
    }
    assert.match(page, /<h2[^>]*>[^<]*Kruger[^<]*<\/h2>/);
    assert.match(page, /<h2[^>]*>[^<]*vinícolas[^<]*<\/h2>/);
    const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, "ids duplicados");
  });

  it("keeps the hero down to breadcrumb, title, one supporting line and two CTAs", () => {
    const hero = page.match(/<header class="as-hero esp-hero"[\s\S]*?<\/header>/)[0];
    assert.doesNotMatch(hero, /esp-hero-chips|esp-hero-kicker|as-hero-counter/);
    assert.equal((hero.match(/<p class="as-hero-lede"/g) || []).length, 1);
    assert.equal((hero.match(/<a class="btn-primary"/g) || []).length, 1);
    assert.equal((hero.match(/data-esp-scroll/g) || []).length, 1);
    const lede = hero.match(/<p class="as-hero-lede">([^<]*)<\/p>/)[1];
    assert.ok(lede.length <= 100, `lede longo demais: ${lede.length}`);
  });

  it("moves the former hero chips into the overview facts", () => {
    const stats = page.match(/<section[^>]*id="visao-geral"[\s\S]*?<\/section>/)[0];
    for (const text of ["Rio ou São Paulo", "Tudo incluído", "Assessoria"]) {
      assert.match(stats, new RegExp(text), `visão geral sem "${text}"`);
    }
  });

  it("reuses the hero carousel contract of the institutional page", () => {
    assert.match(page, /data-as-hero-carousel/);
    assert.equal((page.match(/data-as-hero-slide=/g) || []).length, 6);
    assert.match(page, /data-as-hero-progress/);
    assert.doesNotMatch(page, /data-as-hero-counter/);
  });

  it("wires every WhatsApp CTA with utm support and page context", () => {
    const ctas = page.match(/<a [^>]*data-wa-cta[^>]*>/g) || [];
    assert.ok(ctas.length >= 5);
    for (const cta of ctas) {
      assert.match(cta, /data-wa-utm/);
      assert.match(cta, /data-wa-page-type="DESTINO"/);
      assert.match(cta, /data-wa-path="\/especiais\/africa"/);
    }
  });

  it("renders the map with one pin and tab per region", () => {
    const regions = AFRICA_ESPECIAL.sections.find((s) => s.type === "regions").regions;
    assert.equal((page.match(/data-esp-pin="/g) || []).length, regions.length);
    assert.equal((page.match(/data-esp-region-tab="/g) || []).length, regions.length);
    assert.equal((page.match(/data-esp-region-panel="/g) || []).length, regions.length);
    assert.equal((page.match(/data-esp-region-panel="[^"]+"[^>]*>/g) || []).filter((t) => !/hidden/.test(t)).length, 1);
  });

  it("projects map coordinates inside the viewBox", () => {
    const outline = AFRICA_ESPECIAL.sections.find((s) => s.type === "regions").map.outline;
    const project = createMapProjection(outline);
    for (const ring of outline) {
      for (const [lon, lat] of ring) {
        const p = project(lon, lat);
        assert.ok(p.px >= 0 && p.px <= 100 && p.py >= 0 && p.py <= 100);
      }
    }
  });
});

describe("Especiais offers", () => {
  it("selects offers by slug, in the configured order, ignoring missing and duplicate slugs", () => {
    const picked = selectEspecialOffers(["cidade-do-cabo", "nao-existe", "safari-cidade-do-cabo", "cidade-do-cabo"], mapped);
    assert.deepEqual(picked.map((p) => p.slug), ["cidade-do-cabo", "safari-cidade-do-cabo"]);
    assert.deepEqual(selectEspecialOffers([], mapped), []);
    assert.deepEqual(selectEspecialOffers(["x"], null), []);
  });

  it("formats the price exactly like the vitrine data, never inventing one", () => {
    const couple = formatEspecialPrice(mapped[0]);
    assert.equal(couple.raw, 37638);
    assert.equal(couple.unit, "por casal");
    assert.equal(couple.amount, (37638).toLocaleString("pt-BR"));
    const person = formatEspecialPrice(mapped[1]);
    assert.equal(person.raw, 10500);
    assert.equal(person.unit, "por pessoa");
    assert.equal(formatEspecialPrice({ priceFrom: null }), null);
    assert.equal(formatEspecialPrice({ priceFrom: 0 }), null);
  });

  it("renders framed cards with the real price and a price-less fallback", () => {
    const section = especialOffersSection(AFRICA_ESPECIAL);
    const html = renderOffersList(AFRICA_ESPECIAL, section, mapped);
    assert.equal((html.match(/class="esp-offer"/g) || []).length, 2);
    assert.match(html, /esp-offer-frame/);
    assert.match(html, /esp-offer-mat/);
    assert.match(html, new RegExp((37638).toLocaleString("pt-BR").replace(".", "\\.")));
    assert.match(html, /href="\/viagens\/safari-cidade-do-cabo"/);
    const noPrice = renderOffersList(AFRICA_ESPECIAL, section, [{ ...mapped[1], priceFrom: null }]);
    assert.match(noPrice, /Preço sob consulta/);
  });

  it("shows a WhatsApp fallback instead of an empty grid", () => {
    const section = especialOffersSection(AFRICA_ESPECIAL);
    const html = renderOffersList(AFRICA_ESPECIAL, section, []);
    assert.match(html, /data-esp-offers-state="empty"/);
    assert.match(html, /data-wa-cta/);
    assert.doesNotMatch(html, /esp-offers-grid/);
  });

  it("escapes API text so offers cannot inject markup", () => {
    const section = especialOffersSection(AFRICA_ESPECIAL);
    const html = renderOffersList(AFRICA_ESPECIAL, section, [
      { ...mapped[1], name: '<img src=x onerror="boom">' },
    ]);
    assert.doesNotMatch(html, /<img src=x/);
    assert.match(html, /&lt;img src=x/);
  });
});

describe("Especiais SEO", () => {
  it("emits one JSON-LD graph with breadcrumb, FAQ and real offer prices", () => {
    const json = buildEspecialJsonLd(AFRICA_ESPECIAL, { origin: "https://www.walltravel.com.br", offers: mapped });
    assert.doesNotMatch(json, /</);
    const data = JSON.parse(json);
    const types = data["@graph"].map((n) => n["@type"]);
    for (const t of ["TravelAgency", "WebPage", "BreadcrumbList", "ItemList", "FAQPage"]) {
      assert.ok(types.includes(t), `missing ${t}`);
    }
    const list = data["@graph"].find((n) => n["@type"] === "ItemList");
    assert.deepEqual(list.itemListElement.map((i) => i.item.offers.price), ["37638", "10500"]);
    const crumbs = data["@graph"].find((n) => n["@type"] === "BreadcrumbList");
    assert.ok(crumbs.itemListElement.every((c) => c.item.startsWith("https://www.walltravel.com.br")));
    const noOffers = JSON.parse(buildEspecialJsonLd(AFRICA_ESPECIAL, { origin: "https://www.walltravel.com.br" }));
    assert.ok(!noOffers["@graph"].some((n) => n["@type"] === "ItemList"));
  });

  it("patches the SPA document with meta, canonical, JSON-LD and a single pre-rendered H1", () => {
    const out = applyEspecialDocument(indexHtml, AFRICA_ESPECIAL, {
      origin: "https://www.walltravel.com.br",
      offers: mapped,
    });
    assert.match(out, /<title>África do Sul: safári no Kruger, Joanesburgo, Garden Route e Cidade do Cabo \| WallTravel<\/title>/);
    assert.match(out, /rel="canonical" href="https:\/\/www\.walltravel\.com\.br\/especiais\/africa"/);
    assert.match(out, /property="og:url" content="https:\/\/www\.walltravel\.com\.br\/especiais\/africa"/);
    assert.match(out, /<script type="application\/ld\+json" id="esp-jsonld">/);
    assert.match(out, /id="especial-view" class="page-view" data-ssr="africa"/);
    assert.equal((out.match(/<h1[\s>]/g) || []).length, 1);
    assert.match(out, /rel="preload" as="image"/);
    assert.match(out, /data-esp-offers-state="ready"/);
  });

  it("marks the document noindex while unpublished and drops the tag once published", () => {
    const opts = { origin: "https://www.walltravel.com.br", offers: [] };
    const hidden = applyEspecialDocument(indexHtml, AFRICA_ESPECIAL, opts);
    assert.equal((hidden.match(/<meta name="robots"/g) || []).length, 1);
    assert.match(hidden, /<meta name="robots" content="noindex, nofollow"/);
    const withStaging = applyEspecialDocument(
      indexHtml.replace("</head>", '<meta name="robots" content="index, follow"></head>'),
      AFRICA_ESPECIAL,
      opts,
    );
    assert.equal((withStaging.match(/<meta name="robots"/g) || []).length, 1);
    assert.doesNotMatch(withStaging, /index, follow/);
    const live = applyEspecialDocument(indexHtml, { ...AFRICA_ESPECIAL, publicado: true }, opts);
    assert.doesNotMatch(live, /name="robots"[^>]*noindex/);
  });

  it("demotes static H1s of other views without touching other markup", () => {
    assert.equal(demoteStaticH1('<h1 class="a">x</h1><p>y</p>'), '<h2 class="a">x</h2><p>y</p>');
    assert.equal((demoteStaticH1(indexHtml).match(/<h1[\s>]/g) || []).length, 0);
  });

  it("does not corrupt markup that contains $ patterns", () => {
    const config = {
      ...AFRICA_ESPECIAL,
      sections: AFRICA_ESPECIAL.sections.map((s) =>
        s.type === "close" ? { ...s, body: "Custa $& e $1 e $`" } : s,
      ),
    };
    const out = applyEspecialDocument(indexHtml, config, { origin: "https://www.walltravel.com.br", offers: [] });
    assert.ok(out.includes("Custa $&amp; e $1 e $`") || out.includes("Custa $& e $1 e $`"));
  });
});

describe("Especiais edge document", () => {
  async function run(url, { api = API_ITEMS, spa = indexHtml } = {}) {
    resetEspecialDocumentCache();
    const original = globalThis.fetch;
    const seen = [];
    globalThis.fetch = async (input) => {
      const u = String(input);
      seen.push(u);
      if (u === "https://www.walltravel.com.br/") {
        return new Response(spa, { status: 200, headers: { "content-type": "text/html" } });
      }
      const slug = decodeURIComponent(u.split("/api/public/storefront/")[1] || "");
      if (api[slug]) return Response.json({ ok: true, item: api[slug] });
      return new Response("{}", { status: 404 });
    };
    try {
      const res = await handler(new Request(url, { headers: { host: "www.walltravel.com.br" } }));
      return { res, body: await res.text(), seen };
    } finally {
      globalThis.fetch = original;
      resetEspecialDocumentCache();
    }
  }

  it("serves the pre-rendered page with live offers and edge cache headers", async () => {
    const { res, body, seen } = await run("https://www.walltravel.com.br/api/especial-document?slug=africa");
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-walltravel-especial"), "africa");
    assert.match(res.headers.get("cache-control"), /s-maxage=300/);
    assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
    assert.equal((body.match(/<meta name="robots"/g) || []).length, 1);
    assert.match(body, /<meta name="robots" content="noindex, nofollow"/);
    assert.equal(
      body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, ""),
      "África do Sul: safári no Kruger, Joanesburgo, Garden Route e Cidade do Cabo",
    );
    assert.equal((body.match(/<h1[\s>]/g) || []).length, 1);
    assert.match(body, /Safári \+ Cidade do Cabo/);
    assert.ok(seen.some((u) => u.endsWith("/api/public/storefront/cidade-do-cabo")));
  });

  it("still serves the page when the API is down (empty state, no invented prices)", async () => {
    const { res, body } = await run("https://www.walltravel.com.br/api/especial-document?slug=africa", { api: {} });
    assert.equal(res.status, 200);
    assert.match(body, /data-esp-offers-state="empty"/);
    assert.doesNotMatch(body, /esp-offer-price/);
  });

  it("returns 404 with noindex for unknown slugs", async () => {
    const { res } = await run("https://www.walltravel.com.br/api/especial-document?slug=nada");
    assert.equal(res.status, 404);
    assert.equal(res.headers.get("x-robots-tag"), "noindex");
  });

  it("fetches only the configured slugs", async () => {
    const calls = [];
    const offers = await fetchEspecialOffers(
      { ...AFRICA_ESPECIAL, sections: AFRICA_ESPECIAL.sections.map((s) => (s.type === "offers" ? { ...s, slugs: ["cidade-do-cabo"] } : s)) },
      "https://api.test",
      async (_base, path) => {
        calls.push(path);
        return { ok: true, item: API_ITEMS["cidade-do-cabo"] };
      },
    );
    assert.deepEqual(calls, ["/api/public/storefront/cidade-do-cabo"]);
    assert.deepEqual(offers.map((o) => o.slug), ["cidade-do-cabo"]);
  });
});

describe("Especiais routing wiring", () => {
  it("rewrites /especiais/:slug to the edge document before the SPA catch-all", () => {
    const sources = vercel.rewrites.map((r) => r.source);
    const idx = sources.indexOf("/especiais/:slug");
    const catchAll = sources.findIndex((s) => s.startsWith("/((?!"));
    assert.ok(idx >= 0 && idx < catchAll);
    assert.equal(vercel.rewrites[idx].destination, "/api/especial-document?slug=:slug");
    assert.ok(sources.includes("/especiais/:slug/"));
  });

  it("keeps the page out of menus, existing pages and the /especiais redirect while unpublished", () => {
    assert.equal(vercel.redirects.some((r) => String(r.source).startsWith("/especiais")), false);
    for (const [name, text] of [["index.html", indexHtml], ["index.js", app]]) {
      assert.doesNotMatch(text, /href=["'`]\/especiais/, name);
    }
  });

  it("lists the page in the sitemap only when published, and keeps the institutional page untouched", () => {
    assert.match(sitemap, /listEspecialPaths\(\)/);
    assert.match(sitemap, /"\/destinos\/africa-do-sul"/);
    assert.ok(vercel.rewrites.some((r) => r.source === "/destinos/africa-do-sul" && r.destination === "/api/africa-sul-document"));
  });

  it("mounts the view, route, header and utm-aware float button in the SPA", () => {
    assert.equal((indexHtml.match(/id="especial-view"/g) || []).length, 1);
    assert.match(indexHtml, /p\.indexOf\("\/especiais\/"\) === 0\) return "especial-view"/);
    assert.match(app, /isEspecialPath\(path\)\) return "especial-view"/);
    assert.match(app, /isEspecialPath\(path\)\) \{\s*header\.classList\.add\('scrolled'\)/);
    assert.doesNotMatch(app, /from '\.\/data\/especiais/);
    assert.match(app, /import\('\.\/data\/especiais\/render\.js'\)/);
    assert.match(app, /float\.setAttribute\("data-wa-utm", ""\)/);
    assert.match(app, /path\.startsWith\('\/especiais'\)/);
    assert.match(css, /#especial-view\.page-view/);
  });

  it("styles the page for desktop, mobile and reduced motion", () => {
    for (const cls of [".esp-nav", ".esp-map", ".esp-pin", ".esp-offer-card", ".esp-offer-mat", ".esp-faq-item"]) {
      assert.ok(css.includes(cls), `missing ${cls}`);
    }
    assert.match(css, /@media \(max-width: 768px\) \{\s*\.esp-page/);
    assert.match(css, /prefers-reduced-motion: reduce\) \{\s*\.esp-region-panel/);
  });
});

describe("Especiais attribution", () => {
  it("adds only known utm params as a short ref line", () => {
    assert.equal(formatUtmRef({}), "");
    assert.equal(formatUtmRef(null), "");
    const ref = formatUtmRef({ utm_source: "google", utm_medium: "cpc", utm_campaign: "africa-sul", gclid: "abc", utm_term: "" });
    assert.equal(ref, "(ref: utm_source=google, utm_medium=cpc, utm_campaign=africa-sul)");
  });

  it("sanitizes values and never appends twice", () => {
    const ref = formatUtmRef({ utm_source: "go<script>\nogle" });
    assert.doesNotMatch(ref, /[<>\n]/);
    const once = appendUtmRef("Olá!", { utm_source: "google" });
    assert.equal(once, "Olá! (ref: utm_source=google)");
    assert.equal(appendUtmRef(once, { utm_source: "google" }), once);
    assert.equal(appendUtmRef("Olá!", {}), "Olá!");
  });
});
