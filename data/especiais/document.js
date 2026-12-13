/**
 * Document HTML de uma curadoria (Edge): meta/OG/canonical, JSON-LD e o corpo da
 * página pré-renderizado, para que Google Ads, SEO e unfurlers recebam H1,
 * headings e ofertas sem depender de JavaScript.
 */

import {
  CANONICAL_ORIGIN,
  applyStaticShareDocument,
  escapeHtmlAttr,
  toAbsoluteImageUrl,
} from "../og-meta-server.js";
import { isBlackExclusivePackage, mapProduct } from "../platform-api.js";
import { selectEspecialOffers } from "./offers.js";
import {
  buildEspecialJsonLd,
  especialOffersSection,
  renderEspecialPage,
} from "./render.js";

const VIEW_MARKER =
  /<div id="especial-view" class="page-view" style="display: none;"><\/div>/;

/**
 * O index.html carrega os H1 das outras rotas (ocultas). Para a página de
 * campanha o documento precisa ter um único H1: o da própria curadoria.
 */
export function demoteStaticH1(html) {
  return String(html).replace(/<h1(\s|>)/g, "<h2$1").replace(/<\/h1>/g, "</h2>");
}

export function especialMeta(config, siteOrigin) {
  const origin = String(siteOrigin || CANONICAL_ORIGIN).replace(/\/$/, "");
  return {
    title: config.seo.title,
    description: config.seo.description,
    imageUrl: toAbsoluteImageUrl(config.seo.ogImage, origin),
    pageUrl: `${origin}${config.path}`,
  };
}

/**
 * @param {string} html index.html da SPA
 * @param {object} config
 * @param {{ origin?: string, offers?: Array<object> }} [opts] offers já mapeados por mapProduct
 */
export function applyEspecialDocument(html, config, { origin, offers = [] } = {}) {
  const siteOrigin = String(origin || CANONICAL_ORIGIN).replace(/\/$/, "");
  const meta = especialMeta(config, siteOrigin);
  let out = applyStaticShareDocument(demoteStaticH1(html), meta);
  if (!config.publicado) {
    out = out.replace(/<meta\s+name=["']robots["'][^>]*>\s*/gi, "");
  }

  const hero = (config.sections || []).find((s) => s.type === "hero");
  const first = hero?.slides?.[0];
  const preload = first
    ? `<link rel="preload" as="image" href="${escapeHtmlAttr(first.webp || first.src)}"${first.webp ? ' type="image/webp"' : ""} fetchpriority="high">`
    : "";
  const headExtra = [
    config.publicado ? "" : `<meta name="robots" content="noindex, nofollow" data-esp="1">`,
    `<link rel="canonical" href="${escapeHtmlAttr(meta.pageUrl)}" data-esp="1">`,
    preload,
    `<script type="application/ld+json" id="esp-jsonld">${buildEspecialJsonLd(config, { origin: siteOrigin, offers })}</script>`,
  ]
    .filter(Boolean)
    .join("\n  ");
  const headNext = out.replace("</head>", `  ${headExtra}\n</head>`);
  if (headNext === out) throw new Error("missing head");
  out = headNext;

  if (!VIEW_MARKER.test(out)) throw new Error("missing especial-view");
  const markup = renderEspecialPage(config, { offers });
  // Replacer em função: o markup contém "$" e não pode virar padrão de substituição.
  out = out.replace(
    VIEW_MARKER,
    () =>
      `<div id="especial-view" class="page-view" data-ssr="${escapeHtmlAttr(config.slug)}" style="display: none;">${markup}</div>`,
  );
  return out;
}

/**
 * Busca os planejamentos configurados na Platform Public API.
 * Falhas individuais são ignoradas: o cliente completa a seção ao carregar.
 * @param {object} config
 * @param {string} apiBase
 * @param {(base: string, path: string) => Promise<any>} fetchJson
 */
export async function fetchEspecialOffers(config, apiBase, fetchJson) {
  const section = especialOffersSection(config);
  const slugs = Array.isArray(section?.slugs) ? section.slugs : [];
  if (!slugs.length || !apiBase) return [];
  const settled = await Promise.all(
    slugs.map(async (slug) => {
      try {
        const body = await fetchJson(apiBase, `/api/public/storefront/${encodeURIComponent(slug)}`);
        return body?.ok && body.item ? mapProduct(body.item) : null;
      } catch {
        return null;
      }
    }),
  );
  const pkgs = settled.filter(Boolean).filter((p) => !isBlackExclusivePackage(p));
  return selectEspecialOffers(slugs, pkgs);
}
