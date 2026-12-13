/**
 * Serves the SPA document for /especiais/:slug with page-specific SEO:
 * title, description, canonical, Open Graph, JSON-LD and the pre-rendered
 * page body (H1, section headings and the selected offers).
 */

import {
  fetchPlatformJson,
  resolveSiteOrigin,
} from "../data/og-meta-server.js";
import {
  applyEspecialDocument,
  fetchEspecialOffers,
} from "../data/especiais/document.js";
import { getEspecialBySlug } from "../data/especiais/index.js";

export const config = { runtime: "edge" };

let spaHtmlPromise = null;

export function resetEspecialDocumentCache() {
  spaHtmlPromise = null;
}

function platformApiBase() {
  return (
    process.env.WALLTRAVEL_PLATFORM_API_URL ||
    process.env.VITE_WALLTRAVEL_PLATFORM_API_URL ||
    "https://admin.walltravel.com.br"
  ).replace(/\/$/, "");
}

async function loadSpaIndexHtml(requestUrl) {
  if (!spaHtmlPromise) {
    const indexUrl = new URL("/", requestUrl);
    spaHtmlPromise = fetch(indexUrl, {
      headers: {
        accept: "text/html",
        "x-wt-index-fetch": "1",
      },
      redirect: "follow",
      signal:
        typeof AbortSignal !== "undefined" && AbortSignal.timeout
          ? AbortSignal.timeout(4000)
          : undefined,
    })
      .then(async (res) => {
        const text = await res.text();
        if (!res.ok || !text.includes('id="especial-view"')) {
          throw new Error("spa_index_unavailable");
        }
        return text;
      })
      .catch((err) => {
        spaHtmlPromise = null;
        throw err;
      });
  }
  return spaHtmlPromise;
}

export default async function handler(request) {
  if (request.headers.get("x-wt-index-fetch") === "1") {
    return new Response("index fetch loop", { status: 508 });
  }

  const url = new URL(request.url);
  const slug = url.searchParams.get("slug") || "";
  const especial = getEspecialBySlug(slug);
  const siteOrigin = resolveSiteOrigin(request.url, request.headers);

  if (!especial) {
    try {
      const html = await loadSpaIndexHtml(request.url);
      return new Response(html, {
        status: 404,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, max-age=0, must-revalidate",
          "x-robots-tag": "noindex",
        },
      });
    } catch {
      return new Response("Página não encontrada", {
        status: 404,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
  }

  try {
    const [indexHtml, offers] = await Promise.all([
      loadSpaIndexHtml(request.url),
      fetchEspecialOffers(especial, platformApiBase(), fetchPlatformJson),
    ]);
    const html = applyEspecialDocument(indexHtml, especial, {
      origin: siteOrigin,
      offers,
    });
    return new Response(html, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control":
          "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
        "x-walltravel-especial": especial.slug,
        ...(especial.publicado ? {} : { "x-robots-tag": "noindex, nofollow" }),
      },
    });
  } catch {
    return new Response("Página indisponível", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
}
