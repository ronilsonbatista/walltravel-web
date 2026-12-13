/**
 * Renderer puro (sem DOM, sem import.meta) das curadorias "Especiais WallTravel".
 * Roda no navegador (SPA) e no Edge (document pré-renderizado para SEO/Ads).
 */

import { formatEspecialPrice } from "./offers.js";

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const e = escapeHtml;

const FALLBACK_IMG = "/images/vitrine/fallback.svg";

/* ---------------------------------------------------------------- mapa */

const MAP_W = 640;
const MAP_H = 560;
const MAP_PAD = 36;

/**
 * Projeção equiretangular com correção de latitude, ajustada ao viewBox.
 * @param {Array<Array<[number, number]>>} rings
 */
export function createMapProjection(rings) {
  const pts = rings.flat();
  const lons = pts.map((p) => p[0]);
  const lats = pts.map((p) => p[1]);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const midLat = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const k = Math.cos(midLat);
  const spanX = (maxLon - minLon) * k;
  const spanY = maxLat - minLat;
  const scale = Math.min((MAP_W - MAP_PAD * 2) / spanX, (MAP_H - MAP_PAD * 2) / spanY);
  const offX = (MAP_W - spanX * scale) / 2;
  const offY = (MAP_H - spanY * scale) / 2;
  return (lon, lat) => {
    const x = offX + (lon - minLon) * k * scale;
    const y = offY + (maxLat - lat) * scale;
    return { x, y, px: (x / MAP_W) * 100, py: (y / MAP_H) * 100 };
  };
}

function ringPath(ring, project) {
  return (
    ring
      .map(([lon, lat], i) => {
        const { x, y } = project(lon, lat);
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join("") + "Z"
  );
}

/* ------------------------------------------------------------ CTA / WA */

function waAttrs(config, { placement, message, entity } = {}) {
  return [
    "data-wa-cta",
    'data-wa-page-type="DESTINO"',
    'data-wa-context="site"',
    "data-wa-utm",
    `data-wa-placement="${e(placement || "cta")}"`,
    `data-wa-path="${e(config.path)}"`,
    `data-wa-entity="${e(entity || config.entity)}"`,
    `data-wa-message="${e(message || config.whatsappMessage)}"`,
  ].join(" ");
}

/* ------------------------------------------------------------- seções */

function sectionHead({ kicker, title, body, titleId, tag = "h2", inverse = false }) {
  return `
    ${kicker ? `<p class="as-kicker" data-reveal>${e(kicker)}</p>` : ""}
    <${tag} class="as-title as-title--section esp-title" id="${e(titleId)}" data-reveal>${e(title)}</${tag}>
    ${body ? `<p class="as-body${inverse ? " as-body--inverse" : ""} esp-lede" data-reveal>${e(body)}</p>` : ""}`;
}

function renderHero(config, s) {
  const slides = s.slides || [];
  const total = slides.length;
  const pad2 = (n) => String(n).padStart(2, "0");
  const slideHtml = slides
    .map((slide, i) => {
      if (i === 0) {
        const w = slide.width || 1600;
        const h = slide.height || 1066;
        return `<div class="as-hero-slide is-active" data-as-hero-slide="0">
            <picture>
              ${slide.webp ? `<source type="image/webp" srcset="${e(slide.webp)}">` : ""}
              <img src="${e(slide.src)}" alt="" width="${w}" height="${h}" decoding="async" fetchpriority="high" class="as-hero-img">
            </picture>
          </div>`;
      }
      return `<div class="as-hero-slide" data-as-hero-slide="${i}">
            <img data-src="${e(slide.src)}" alt="" width="1600" height="1066" decoding="async" class="as-hero-img" data-as-hero-lazy>
          </div>`;
    })
    .join("");
  const dots = slides
    .map(
      (_, i) =>
        `<button type="button" class="as-hero-dot${i === 0 ? " is-active" : ""}" data-as-hero-dot="${i}" role="tab" aria-label="Foto ${i + 1}" aria-selected="${i === 0 ? "true" : "false"}"><span class="as-hero-dot-fill"></span></button>`,
    )
    .join("");
  const crumbs = (config.breadcrumb || [])
    .map((c, i, arr) => {
      const last = i === arr.length - 1;
      const sep = i > 0 ? '<span class="breadcrumb-separator">/</span>' : "";
      if (last) return `${sep}<span class="breadcrumb-active">${e(c.name)}</span>`;
      if (c.path) return `${sep}<a href="${e(c.path)}">${e(c.name)}</a>`;
      return `${sep}<span>${e(c.name)}</span>`;
    })
    .join("");
  const chips = (s.chips || []).map((c) => `<li>${e(c)}</li>`).join("");

  return `
      <header class="as-hero esp-hero" id="${e(s.id)}" aria-labelledby="esp-hero-title">
        <div class="as-hero-carousel" data-as-hero-carousel data-hero-total="${total}" aria-hidden="true">${slideHtml}</div>
        <div class="as-hero-veil" aria-hidden="true"></div>
        <div class="as-hero-content section-container esp-hero-content">
          <nav class="breadcrumb breadcrumb--light" aria-label="Breadcrumb">${crumbs}</nav>
          <p class="as-brand esp-hero-kicker">${e(s.kicker)}</p>
          <h1 class="esp-hero-title" id="esp-hero-title">${e(s.title)}</h1>
          <span class="as-gold-rule" aria-hidden="true"></span>
          <p class="as-hero-lede">${e(s.lede)}</p>
          ${chips ? `<ul class="esp-hero-chips" role="list">${chips}</ul>` : ""}
          <div class="as-hero-cta">
            <a class="btn-primary" href="#" ${waAttrs(config, { placement: s.primaryCta?.placement || "hero" })}>${e(s.primaryCta?.label || "Falar com um especialista")}</a>
            ${s.secondaryCta ? `<a class="as-text-link as-text-link--light" href="${e(s.secondaryCta.href)}" data-esp-scroll>${e(s.secondaryCta.label)}</a>` : ""}
          </div>
          <div class="as-hero-chrome">
            <span class="as-hero-counter" data-as-hero-counter>01 / ${pad2(total)}</span>
            <div class="as-hero-progress" data-as-hero-progress role="tablist" aria-label="Fotos do hero">${dots}</div>
          </div>
        </div>
      </header>`;
}

function renderStats(config, s) {
  return `
      <section class="section as-intro esp-intro" id="${e(s.id)}" aria-labelledby="${e(s.id)}-title">
        <div class="section-container">
          ${sectionHead({ kicker: s.kicker, title: s.title, body: s.body, titleId: `${s.id}-title` })}
          <ul class="as-facts esp-facts" role="list" data-reveal>
            ${(s.items || [])
              .map((it) => `<li><strong>${e(it.value)}</strong><span>${e(it.label)}</span></li>`)
              .join("")}
          </ul>
        </div>
      </section>`;
}

function renderRegions(config, s) {
  const rings = s.map?.outline || [];
  const project = createMapProjection(rings);
  const paths = rings.map((ring) => ringPath(ring, project)).join("");
  const regions = s.regions || [];
  const first = regions[0]?.id;

  const pins = regions
    .map((r) => {
      const p = project(r.lon, r.lat);
      const side = r.labelSide || (p.px > 62 ? "left" : "right");
      return `<button type="button" class="esp-pin${r.id === first ? " is-active" : ""}" data-esp-pin="${e(r.id)}" data-side="${e(side)}" style="left:${p.px.toFixed(2)}%;top:${p.py.toFixed(2)}%" aria-label="${e(r.label)}" aria-pressed="${r.id === first ? "true" : "false"}" aria-controls="esp-region-${e(r.id)}"><span class="esp-pin-dot" aria-hidden="true"></span><span class="esp-pin-label">${e(r.label)}</span></button>`;
    })
    .join("");
  const hubs = (s.map?.hubs || [])
    .map((h) => {
      const p = project(h.lon, h.lat);
      return `<span class="esp-hub" style="left:${p.px.toFixed(2)}%;top:${p.py.toFixed(2)}%"><span class="esp-hub-dot" aria-hidden="true"></span>${e(h.label)}</span>`;
    })
    .join("");

  const tabs = regions
    .map(
      (r) =>
        `<button type="button" class="esp-region-tab${r.id === first ? " is-active" : ""}" role="tab" id="esp-region-tab-${e(r.id)}" aria-selected="${r.id === first ? "true" : "false"}" aria-controls="esp-region-${e(r.id)}" data-esp-region-tab="${e(r.id)}">${e(r.label)}</button>`,
    )
    .join("");
  const panels = regions
    .map(
      (r) => `
            <article class="esp-region-panel${r.id === first ? " is-active" : ""}" role="tabpanel" id="esp-region-${e(r.id)}" aria-labelledby="esp-region-tab-${e(r.id)}" data-esp-region-panel="${e(r.id)}"${r.id === first ? "" : " hidden"}>
              <figure class="esp-region-media">
                <img src="${e(r.image?.src)}" alt="${e(r.image?.alt || r.label)}" width="1200" height="800" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'">
              </figure>
              <h3 class="esp-region-title">${e(r.title)}</h3>
              <p class="esp-region-text">${e(r.text)}</p>
              <ul class="as-list esp-region-list" role="list">${(r.bullets || []).map((b) => `<li>${e(b)}</li>`).join("")}</ul>
            </article>`,
    )
    .join("");

  return `
      <section class="section esp-regions" id="${e(s.id)}" aria-labelledby="${e(s.id)}-title" data-esp-regions>
        <div class="section-container">
          ${sectionHead({ kicker: s.kicker, title: s.title, body: s.body, titleId: `${s.id}-title` })}
          <div class="esp-regions-grid">
            <div class="esp-map" data-reveal>
              <svg class="esp-map-svg" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="Mapa ilustrativo da África do Sul com as regiões da viagem" preserveAspectRatio="xMidYMid meet">
                <path class="esp-map-land" fill-rule="evenodd" d="${paths}"/>
              </svg>
              ${hubs}
              ${pins}
              ${s.mapNote ? `<p class="esp-map-note">${e(s.mapNote)}</p>` : ""}
            </div>
            <div class="esp-region-detail" data-reveal data-reveal-delay="80">
              <div class="esp-region-tabs" role="tablist" aria-label="Regiões da viagem">${tabs}</div>
              ${panels}
            </div>
          </div>
        </div>
      </section>`;
}

function renderStory(config, s) {
  const tabs = s.tabs || [];
  const first = tabs[0]?.id;
  return `
      <section class="as-split esp-story" id="${e(s.id)}" aria-labelledby="${e(s.id)}-title">
        <figure class="as-split-media" data-reveal>
          <img src="${e(s.image?.src)}" alt="${e(s.image?.alt || "")}" width="1600" height="1066" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'">
        </figure>
        <div class="as-split-copy section-container">
          ${sectionHead({ kicker: s.kicker, title: s.title, body: s.body, titleId: `${s.id}-title` })}
          <div class="as-safari-panels esp-tabs" data-esp-tabs data-reveal>
            <div class="as-safari-tabs" role="tablist" aria-label="${e(s.tabsLabel || "Momentos")}">
              ${tabs
                .map(
                  (t) =>
                    `<button type="button" class="as-safari-tab${t.id === first ? " is-active" : ""}" role="tab" id="esp-tab-${e(t.id)}" aria-selected="${t.id === first ? "true" : "false"}" aria-controls="esp-panel-${e(t.id)}" data-esp-tab="${e(t.id)}">${e(t.label)}</button>`,
                )
                .join("")}
            </div>
            ${tabs
              .map(
                (t) => `<div class="as-safari-panel${t.id === first ? " is-active" : ""}" role="tabpanel" id="esp-panel-${e(t.id)}" aria-labelledby="esp-tab-${e(t.id)}" data-esp-panel="${e(t.id)}"${t.id === first ? "" : " hidden"}>
              <h3>${e(t.heading)}</h3>
              <p>${e(t.text)}</p>
            </div>`,
              )
              .join("")}
          </div>
          ${
            s.species?.length
              ? `<ul class="esp-species" role="list" aria-label="Animais que você pode encontrar" data-reveal>${s.species.map((x) => `<li>${e(x)}</li>`).join("")}</ul>`
              : ""
          }
        </div>
      </section>`;
}

function renderGallery(config, s) {
  return `
      <section class="section esp-gallery-section" id="${e(s.id)}" aria-labelledby="${e(s.id)}-title">
        <div class="section-container">
          ${sectionHead({ kicker: s.kicker, title: s.title, body: s.body, titleId: `${s.id}-title` })}
        </div>
        <div class="as-gallery esp-gallery">
          <div class="as-gallery-track">
            ${(s.items || [])
              .map(
                (it, i) => `<figure class="as-gallery-item" data-reveal${i ? ` data-reveal-delay="${i * 80}"` : ""}>
              <img src="${e(it.src)}" alt="${e(it.alt)}" width="1280" height="853" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'">
              <figcaption>${e(it.caption)}</figcaption>
            </figure>`,
              )
              .join("")}
          </div>
        </div>
        ${
          s.bullets?.length
            ? `<div class="section-container"><ul class="esp-chip-list" role="list" data-reveal>${s.bullets.map((b) => `<li>${e(b)}</li>`).join("")}</ul></div>`
            : ""
        }
      </section>`;
}

function renderJourney(config, s) {
  return `
      <section class="section as-rhythm esp-journey" id="${e(s.id)}" aria-labelledby="${e(s.id)}-title">
        <div class="section-container">
          ${sectionHead({ kicker: s.kicker, title: s.title, body: s.body, titleId: `${s.id}-title` })}
          <ol class="esp-steps" role="list">
            ${(s.steps || [])
              .map(
                (st, i) => `<li data-reveal${i ? ` data-reveal-delay="${i * 60}"` : ""}>
              <details class="esp-step"${i === 0 ? " open" : ""}>
                <summary><span class="as-rhythm-step">${String(i + 1).padStart(2, "0")}</span><span class="esp-step-title">${e(st.title)}</span></summary>
                <div class="esp-step-body">
                  <p>${e(st.text)}</p>
                  ${st.region ? `<a class="as-text-link" href="#regioes" data-esp-goto-region="${e(st.region)}">Ver no mapa</a>` : ""}
                </div>
              </details>
            </li>`,
              )
              .join("")}
          </ol>
        </div>
      </section>`;
}

function renderIncludes(config, s) {
  return `
      <section class="section as-includes esp-includes" id="${e(s.id)}" aria-labelledby="${e(s.id)}-title">
        <div class="section-container as-includes-grid">
          <div data-reveal>
            <p class="as-kicker">${e(s.kicker)}</p>
            <h2 class="as-title as-title--section esp-title" id="${e(s.id)}-title">${e(s.title)}</h2>
            <ul class="as-check" role="list">${(s.items || []).map((i) => `<li>${e(i)}</li>`).join("")}</ul>
          </div>
          <div data-reveal data-reveal-delay="100">
            <p class="as-kicker">${e(s.stepsTitle || "Como funciona")}</p>
            <ol class="esp-contact-steps" role="list">${(s.steps || []).map((i) => `<li>${e(i)}</li>`).join("")}</ol>
          </div>
        </div>
      </section>`;
}

/* ------------------------------------------------------------- ofertas */

export function renderOfferCard(config, pkg) {
  const price = formatEspecialPrice(pkg);
  const href = `/viagens/${encodeURIComponent(pkg.slug)}`;
  const tags = (pkg.tags || []).slice(0, 3);
  const message = `Olá! Vim pela página Especiais WallTravel: África e tenho interesse no planejamento "${pkg.name}".`;
  return `
            <li class="esp-offer" data-esp-offer="${e(pkg.slug)}">
              <article class="esp-offer-card">
                <a class="esp-offer-frame" href="${e(href)}" tabindex="-1" aria-hidden="true">
                  <span class="esp-offer-mat">
                    <img src="${e(pkg.image || FALLBACK_IMG)}" alt="" width="800" height="600" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'">
                  </span>
                </a>
                <div class="esp-offer-body">
                  ${tags.length ? `<ul class="esp-offer-tags" role="list">${tags.map((t) => `<li>${e(t)}</li>`).join("")}</ul>` : ""}
                  <h3 class="esp-offer-title"><a href="${e(href)}">${e(pkg.name)}</a></h3>
                  <p class="esp-offer-meta">${[pkg.destination, pkg.duration].filter(Boolean).map(e).join(" · ")}</p>
                  ${pkg.shortDescription ? `<p class="esp-offer-desc">${e(pkg.shortDescription)}</p>` : ""}
                  <p class="esp-offer-price">${
                    price
                      ? `<span class="esp-offer-from">A partir de</span> <strong>${e(price.symbol)} ${e(price.amount)}</strong>${price.unit ? ` <span class="esp-offer-unit">${e(price.unit)}</span>` : ""}`
                      : `<span class="esp-offer-from">Preço sob consulta</span>`
                  }</p>
                  <div class="esp-offer-ctas">
                    <a class="btn-primary esp-offer-details" href="${e(href)}">Ver detalhes</a>
                    <a class="btn-outline esp-offer-wa" href="#" target="_blank" rel="noopener" ${waAttrs(config, { placement: "offer", entity: pkg.name, message })}>WhatsApp</a>
                  </div>
                </div>
              </article>
            </li>`;
}

export function renderOffersList(config, section, offers) {
  if (!offers.length) {
    return `<div class="esp-offers-empty" data-esp-offers-state="empty">
            <p>${e(section.emptyText || "")}</p>
            <a class="btn-primary" href="#" target="_blank" rel="noopener" ${waAttrs(config, { placement: "offers-empty" })}>Falar com um especialista</a>
          </div>`;
  }
  return `<ul class="esp-offers-grid" role="list" data-esp-offers-state="ready">${offers.map((o) => renderOfferCard(config, o)).join("")}</ul>`;
}

function renderOffers(config, s, ctx) {
  return `
      <section class="section esp-offers" id="${e(s.id)}" aria-labelledby="${e(s.id)}-title" data-esp-offers-section>
        <div class="section-container">
          ${sectionHead({ kicker: s.kicker, title: s.title, body: s.body, titleId: `${s.id}-title` })}
          <div class="esp-offers-mount" data-esp-offers-mount>${renderOffersList(config, s, ctx.offers || [])}</div>
          ${s.footnote ? `<p class="esp-offers-note" data-reveal>${e(s.footnote)}</p>` : ""}
        </div>
      </section>`;
}

function renderFaq(config, s) {
  return `
      <section class="section esp-faq" id="${e(s.id)}" aria-labelledby="${e(s.id)}-title">
        <div class="section-container esp-faq-inner">
          ${sectionHead({ kicker: s.kicker, title: s.title, titleId: `${s.id}-title` })}
          <div class="esp-faq-list" data-reveal>
            ${(s.items || [])
              .map(
                (it) => `<details class="esp-faq-item">
              <summary>${e(it.q)}</summary>
              <p>${e(it.a)}</p>
            </details>`,
              )
              .join("")}
          </div>
        </div>
      </section>`;
}

function renderClose(config, s) {
  return `
      <section class="as-close esp-close" id="${e(s.id)}" aria-labelledby="${e(s.id)}-title">
        <div class="section-container">
          <p class="as-brand as-brand--close" data-reveal>${e(s.kicker)}</p>
          <h2 class="as-title as-title--close esp-title" id="${e(s.id)}-title" data-reveal>${e(s.title)}</h2>
          <p class="as-body as-body--inverse" data-reveal>${e(s.body)}</p>
          <a class="btn-primary as-close-cta" href="#" data-reveal ${waAttrs(config, { placement: s.cta?.placement || "close" })}>${e(s.cta?.label || "Falar no WhatsApp")}</a>
        </div>
      </section>`;
}

const SECTION_RENDERERS = {
  hero: renderHero,
  stats: renderStats,
  regions: renderRegions,
  story: renderStory,
  gallery: renderGallery,
  journey: renderJourney,
  includes: renderIncludes,
  offers: renderOffers,
  faq: renderFaq,
  close: renderClose,
};

function renderNav(config) {
  const items = (config.sections || []).filter((s) => s.nav);
  if (!items.length) return "";
  return `
      <nav class="esp-nav" aria-label="Nesta página" data-esp-nav>
        <div class="esp-nav-inner section-container">
          <ul class="esp-nav-list" role="list">
            ${items
              .map((s) => `<li><a href="#${e(s.id)}" data-esp-nav-link="${e(s.id)}">${e(s.nav)}</a></li>`)
              .join("")}
          </ul>
          <a class="esp-nav-cta" href="#" ${waAttrs(config, { placement: "nav" })}>Falar com especialista</a>
        </div>
      </nav>`;
}

/**
 * HTML completo da página (dentro de #especial-view).
 * @param {object} config configuração da curadoria
 * @param {{ offers?: Array<object> }} [ctx]
 */
export function renderEspecialPage(config, ctx = {}) {
  const sections = config.sections || [];
  const hero = sections.find((s) => s.type === "hero");
  const rest = sections.filter((s) => s.type !== "hero");
  const body = rest
    .map((s) => (SECTION_RENDERERS[s.type] ? SECTION_RENDERERS[s.type](config, s, ctx) : ""))
    .join("\n");
  return `<div class="as-page esp-page" data-esp-page="${e(config.slug)}" data-esp-entity="${e(config.entity)}">
${hero ? renderHero(config, hero) : ""}
${renderNav(config)}
${body}
    </div>`;
}

/* ---------------------------------------------------------------- SEO */

export function especialOffersSection(config) {
  return (config.sections || []).find((s) => s.type === "offers") || null;
}

function jsonEscape(obj) {
  return JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

/**
 * JSON-LD (string segura para <script type="application/ld+json">).
 * Preços entram somente quando vêm dos dados reais da vitrine.
 */
export function buildEspecialJsonLd(config, { origin, offers = [] }) {
  const site = String(origin || "").replace(/\/$/, "");
  const url = `${site}${config.path}`;
  const abs = (p) => (/^https?:\/\//.test(p) ? p : `${site}${p}`);
  const crumbs = (config.breadcrumb || []).filter((c) => c.path);
  const faq = (config.sections || []).find((s) => s.type === "faq");
  const graph = [
    {
      "@type": "TravelAgency",
      "@id": `${site}/#organization`,
      name: "WallTravel",
      url: site,
    },
    {
      "@type": "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: config.seo.title,
      description: config.seo.description,
      inLanguage: "pt-BR",
      isPartOf: { "@type": "WebSite", "@id": `${site}/#website`, url: site, name: "WallTravel" },
      about: { "@type": "Country", name: "África do Sul" },
      primaryImageOfPage: { "@type": "ImageObject", url: abs(config.seo.ogImage) },
      breadcrumb: { "@id": `${url}#breadcrumb` },
      publisher: { "@id": `${site}/#organization` },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: crumbs.map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: c.name,
        item: abs(c.path),
      })),
    },
  ];

  if (offers.length) {
    graph.push({
      "@type": "ItemList",
      "@id": `${url}#planejamentos`,
      name: especialOffersSection(config)?.title || "Planejamentos",
      itemListElement: offers.map((pkg, i) => {
        const price = formatEspecialPrice(pkg);
        const tripUrl = `${site}/viagens/${encodeURIComponent(pkg.slug)}`;
        const item = {
          "@type": "TouristTrip",
          name: pkg.name,
          url: tripUrl,
          description: pkg.shortDescription || undefined,
          image: pkg.image ? abs(pkg.image) : undefined,
          provider: { "@id": `${site}/#organization` },
        };
        if (price) {
          item.offers = {
            "@type": "Offer",
            url: tripUrl,
            price: String(price.raw),
            priceCurrency: pkg.currency || "BRL",
            description: `A partir de${price.unit ? `, ${price.unit}` : ""}`,
          };
        }
        return { "@type": "ListItem", position: i + 1, url: tripUrl, item };
      }),
    });
  }

  if (faq?.items?.length) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      mainEntity: faq.items.map((it) => ({
        "@type": "Question",
        name: it.q,
        acceptedAnswer: { "@type": "Answer", text: it.a },
      })),
    });
  }

  return jsonEscape({ "@context": "https://schema.org", "@graph": graph });
}
