import {
  getOrderedHeroSlides, 
  getCategories,
  getFeaturedCategories,
  getCategoryBySlug, 
  getPackagesByCategory,
  getPackages,
  getVitrinePackages,
  getPackageBySlug,
  hydrateStorefront,
  getStorefrontSource,
  getStorefrontHydrateError,
  resolvePackageBySlug,
} from './data/helpers.js';
import {
  hydrateGroups,
  getGroups,
  getGroupSummaryBySlug,
  resolveGroupBySlug,
} from './data/groups-helpers.js';
import {
  renderVitrineCategoryCard,
  renderCategoryHeroImage,
} from './data/storefront-render.js';
import {
  renderGroupsCatalog,
  renderGroupDetailPage,
  bindGroupForms,
} from './data/group-render.js';
import {
  trackStorefrontEvent,
  bindWhatsappTracking,
  bindAnalyticsPageHooks,
} from './data/storefront-events.js';
import { getWhatsappNumber } from './data/platform-api.js';
import { buildWhatsAppCTA, hydrateWhatsAppCTA, hydrateWhatsAppCTAs } from './data/whatsapp-cta.js';
import { publicPackageTags } from './data/platform-api.js';
import { formatFixedDateRange, hasFixedDates } from './data/fixed-dates.js';
import {
  cardMatchesActiveFilter,
  visibleCategoryFilterChips,
} from './data/category-filters.js';
import {
  VITRINE_LEDE,
  VITRINE_MAST_SUB,
  VITRINE_MAST_TITLE,
  filterCategoriesByDateMode,
  packageMatchesDateMode,
  parseVitrineDateMode,
  vitrineDateQuery,
} from './data/vitrine-date-mode.js';
import {
  isRetiredBlackPublicPath,
  clearBlackCampaignSession,
} from './data/black-campaign-retired.js';
import {
  renderDestinationExplorer,
  playPageIntro,
  initDestinationExplorer,
  hasPlayedSessionIntro,
  prefersReducedMotion as immersivePrefersReducedMotion,
  IMMERSIVE_TOKENS,
} from './data/immersive/primitives.js';
import {
  INSTITUCIONAL_INSTAGRAM_URL,
  INSTITUCIONAL_GOOGLE_REVIEWS_URL,
  INSTITUCIONAL_RECLAME_AQUI_URL,
} from './data/institucional-social.js';
import {
  INSTITUCIONAL_DESCRIPTION,
  INSTITUCIONAL_OG_IMAGE_PATH,
  INSTITUCIONAL_TITLE,
} from './data/institucional-meta.js';
import {
  AFRICA_SUL_DESCRIPTION,
  AFRICA_SUL_OG_IMAGE_PATH,
  AFRICA_SUL_PATH,
  AFRICA_SUL_TITLE,
} from './data/africa-sul-meta.js';

/** Lazy-load motion/experience modules — not needed for first paint on Home. */
async function loadGroupExperienceBinder() {
  const mod = await import('./data/group-motion.js');
  return mod.bindGroupExperience;
}
async function loadExperienceRenderer() {
  const mod = await import('./data/experience-render.js');
  return mod.renderExperienceDetailPage;
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  } catch {
    /* ignore */
  }

  if (
    window.location.pathname === "/institucional-2" ||
    window.location.pathname === "/institucional-2/"
  ) {
    window.history.replaceState(
      null,
      "",
      "/institucional" + window.location.search + window.location.hash
    );
  }

  const bootPathEarly = window.location.pathname;
  const bootIsHomeEarly = bootPathEarly === "/" || bootPathEarly === "/index.html";

  const isEspecialPath = (path) => /^\/especiais\/[^/]+\/?$/.test(path);

  const viewIdForPath = (path) => {
    if (path === "/vitrine" || path === "/vitrine/") return "vitrine-view";
    if (path.startsWith("/vitrine/")) return "category-view";
    if (path.startsWith("/pacote/") || path.startsWith("/viagens/")) return "package-view";
    if (path === "/grupos" || path === "/grupos/" || path.startsWith("/grupos/")) {
      return "groups-view";
    }
    if (path === "/como-funciona" || path === "/como-funciona/") return "como-funciona-view";
    if (
      path === "/institucional" ||
      path === "/institucional/" ||
      path === "/institucional-2" ||
      path === "/institucional-2/"
    ) {
      return "institucional-view";
    }
    if (path === "/privacidade" || path === "/privacidade/") return "privacidade-view";
    if (path === AFRICA_SUL_PATH || path === `${AFRICA_SUL_PATH}/`) return "africa-sul-view";
    if (isEspecialPath(path)) return "especial-view";
    return null;
  };

  const clearBootPending = () => {
    document.documentElement.classList.remove("wt-boot-pending");
  };

  /**
   * Deep-link first paint: keep home hidden, reveal the target route shell, and hold
   * the footer (wt-boot-pending) until handleRouting paints real content.
   * Critical CSS + inline script in index.html already cover pre-module paint;
   * this re-applies before the async hydrate gate.
   */
  const paintDeepLinkBootShell = (path) => {
    document.documentElement.classList.add("wt-boot-pending");
    document.documentElement.classList.remove("wt-route-home");
    const homeEl = document.getElementById("home-view");
    if (homeEl) homeEl.style.display = "none";
    document.querySelectorAll(".page-view").forEach((el) => {
      if (el.id !== viewIdForPath(path)) el.style.display = "none";
    });
    const id = viewIdForPath(path);
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    el.style.display = "block";
    if (
      id !== "como-funciona-view" &&
      id !== "institucional-view" &&
      id !== "africa-sul-view" &&
      id !== "especial-view" &&
      id !== "privacidade-view" &&
      !el.querySelector(".wt-route-shell") &&
      el.children.length === 0
    ) {
      el.innerHTML = `
        <div class="wt-route-shell" aria-busy="true" aria-live="polite">
          <p class="wt-route-shell-label">Carregando…</p>
        </div>
      `;
    }
    try {
      window.scrollTo(0, 0);
    } catch {
      /* ignore */
    }
  };

  // Deep-link boot: hide home before awaiting storefront so África hero never paints,
  // and show a neutral route shell so the footer is not the primary first paint.
  if (!bootIsHomeEarly) {
    paintDeepLinkBootShell(bootPathEarly);
  } else {
    clearBootPending();
  }
  let homeIntroPromise = Promise.resolve(false);
  if (bootIsHomeEarly && document.querySelector("[data-wt-page-intro][data-intro-preset='home']")) {
    homeIntroPromise = playPageIntro(document.getElementById("home-view") || document);
  }

  const WA = getWhatsappNumber();
  const esc = (value) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  // Route-aware hydrate: do not block first paint on APIs the route does not need.
  // Still start both immediately so SPA navigations stay warm.
  if (isRetiredBlackPublicPath(bootPathEarly)) {
    clearBlackCampaignSession();
    window.history.replaceState(
      null,
      "",
      "/vitrine" + window.location.search + window.location.hash,
    );
  }

  const needsStorefrontNow =
    bootIsHomeEarly ||
    bootPathEarly.startsWith("/vitrine") ||
    bootPathEarly.startsWith("/pacote/") ||
    bootPathEarly.startsWith("/viagens/") ||
    bootPathEarly.startsWith("/especiais/");
  const needsGroupsNow =
    bootIsHomeEarly || bootPathEarly === "/grupos" || bootPathEarly.startsWith("/grupos/");

  const groupPrefetchSlug = (() => {
    if (!bootPathEarly.startsWith("/grupos/")) return null;
    let slug = bootPathEarly.slice("/grupos/".length);
    if (slug.endsWith("/")) slug = slug.slice(0, -1);
    return slug || null;
  })();
  const packagePrefetchSlug = (() => {
    const prefix = bootPathEarly.startsWith("/viagens/")
      ? "/viagens/"
      : bootPathEarly.startsWith("/pacote/")
        ? "/pacote/"
        : null;
    if (!prefix) return null;
    let slug = bootPathEarly.slice(prefix.length);
    if (slug.endsWith("/")) slug = slug.slice(0, -1);
    return slug || null;
  })();

  const storefrontReady = hydrateStorefront({
    prefetchSlug: packagePrefetchSlug || undefined,
  });
  const groupsReady = hydrateGroups({
    prefetchSlug: groupPrefetchSlug || undefined,
  });
  const bootWaiters = [];
  if (needsStorefrontNow) bootWaiters.push(storefrontReady);
  if (needsGroupsNow) bootWaiters.push(groupsReady);
  await Promise.all(bootWaiters);

  hydrateWhatsAppCTAs(document);
  bindWhatsappTracking(document);

  const bootPath = window.location.pathname;
  const bootIsHome = bootPath === "/" || bootPath === "/index.html";
  const deferHomePageView =
    bootIsHome &&
    !hasPlayedSessionIntro(IMMERSIVE_TOKENS.sessionIntroKey) &&
    !immersivePrefersReducedMotion();
  bindAnalyticsPageHooks(document, { deferPageView: deferHomePageView });

  const renderHomeDestinosExplorer = () => {
    const mount = document.getElementById('destinos-explorer');
    if (!mount) return;
    const featured = getFeaturedCategories();
    const pool = featured.length ? featured : getCategories();
    const destinations = pool
      .filter((cat) => !/lencois|lençóis/i.test(`${cat.slug || ""} ${cat.name || ""}`))
      .slice(0, 4)
      .map((cat) => {
      const count = cat.packageCount || 0;
      return {
        name: cat.name,
        description: cat.description || "",
        image: cat.image || "",
        href: `/vitrine/${cat.slug}`,
        meta: count ? `${count} ${count === 1 ? "experiência" : "experiências"}` : "Curadoria WallTravel",
      };
    });
    mount.innerHTML = renderDestinationExplorer(destinations, esc);
    initDestinationExplorer(mount);
  };

  const updateFooterDestinosLinks = () => {
    /* Destinos column removed from footer in V1 — keep hook for hydrate safety */
  };

  const paintCatalogHooks = () => {
    renderHomeDestinosExplorer();
    updateFooterDestinosLinks();
  };
  if (needsStorefrontNow) {
    paintCatalogHooks();
  } else {
    void storefrontReady.then(paintCatalogHooks);
  }

  // Home opening intro — CSS-first shell already in HTML; clear on non-home, never reinject after skip
  const homeIntroMount = document.getElementById("wt-home-intro-mount");
  if (homeIntroMount) {
    if (!bootIsHome || document.documentElement.classList.contains("wt-intro-skip")) {
      homeIntroMount.replaceChildren();
      document.documentElement.classList.add("wt-intro-skip", "wt-hero-live");
      document.documentElement.classList.remove(
        "wt-intro-hold",
        "wt-intro-pending",
        "wt-intro-active",
        "wt-intro-transition",
      );
    }
  }

  if (getStorefrontSource() === "local" && getStorefrontHydrateError()) {
    const banner = document.createElement("div");
    banner.className = "wt-storefront-fallback";
    banner.setAttribute("role", "status");
      banner.style.cssText =
      "position:fixed;left:0;right:0;bottom:0;z-index:900;background:var(--surface-olive,#3F4328);color:var(--text-inverse,#F6F1E8);padding:0.65rem 1rem;padding-bottom:max(0.65rem, env(safe-area-inset-bottom, 0px));text-align:center;font-size:0.85rem;pointer-events:none;";
    banner.textContent =
      "Catálogo temporariamente em modo local. Tente novamente em instantes.";
    document.body.prepend(banner);
  }
  // ==========================================================================
  // GLOBAL IMAGE ERROR FALLBACK (BUILT-IN PREMIUM RESCUE)
  // ==========================================================================
  window.addEventListener('error', (e) => {
    if (e.target.tagName === 'IMG') {
      // Prevent loop if fallback itself is missing
      if (!e.target.src.endsWith('/images/vitrine/fallback.svg')) {
        e.target.src = '/images/vitrine/fallback.svg';
      }
    }
  }, true);

  // ==========================================================================
  // DYNAMIC SEO META-TAGS HELPER
  // ==========================================================================
  const CANONICAL_ORIGIN = "https://www.walltravel.com.br";
  const DEFAULT_OG_IMAGE = `${CANONICAL_ORIGIN}/images/vitrine/noronha.jpg`;

  const absoluteMetaUrl = (value) => {
    const raw = String(value || "").trim();
    if (!raw) return DEFAULT_OG_IMAGE;
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith("//")) return `https:${raw}`;
    const host = (window.location.hostname || "").toLowerCase();
    const origin =
      host === "www.walltravel.com.br" || host === "walltravel.com.br"
        ? CANONICAL_ORIGIN
        : window.location.origin;
    return raw.startsWith("/") ? `${origin}${raw}` : `${origin}/${raw}`;
  };

  const ensureMeta = (selector, attrs) => {
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement("meta");
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      document.head.appendChild(el);
    }
    return el;
  };

  const updateSEO = (title, description, ogImage) => {
    const cleanTitle = String(title || "")
      .replace(/\s*\|\s*WallTravel\s*$/i, "")
      .trim() || "WallTravel";
    const fullTitle = `${cleanTitle} | WallTravel`;
    document.title = fullTitle;

    const desc = description || "";
    const image = absoluteMetaUrl(ogImage || DEFAULT_OG_IMAGE);
    const pageUrl = `${window.location.origin}${window.location.pathname || "/"}`;

    let descMeta = document.querySelector('meta[name="description"]');
    if (!descMeta) {
      descMeta = document.createElement("meta");
      descMeta.name = "description";
      document.head.appendChild(descMeta);
    }
    descMeta.content = desc;

    const ogTitle = ensureMeta('meta[property="og:title"]', { property: "og:title" });
    ogTitle.setAttribute("content", fullTitle);

    const ogDesc = ensureMeta('meta[property="og:description"]', {
      property: "og:description",
    });
    ogDesc.setAttribute("content", desc);

    const ogImg = ensureMeta('meta[property="og:image"]', { property: "og:image" });
    ogImg.setAttribute("content", image);

    const ogUrl = ensureMeta('meta[property="og:url"]', { property: "og:url" });
    ogUrl.setAttribute("content", pageUrl);

    const twTitle = ensureMeta('meta[name="twitter:title"]', { name: "twitter:title" });
    twTitle.setAttribute("content", fullTitle);

    const twDesc = ensureMeta('meta[name="twitter:description"]', {
      name: "twitter:description",
    });
    twDesc.setAttribute("content", desc);

    const twImg = ensureMeta('meta[name="twitter:image"]', { name: "twitter:image" });
    twImg.setAttribute("content", image);
  };

  /** Staging / preview: noindex. Production host stays indexable unless VITE_NOINDEX=true. */
  const applyStagingNoindex = () => {
    const host = window.location.hostname || "";
    const envFlag =
      import.meta.env.VITE_NOINDEX === "true" || import.meta.env.VITE_NOINDEX === "1";
    const stagingHost =
      /\bstaging\b/i.test(host) ||
      /\.vercel\.app$/i.test(host) ||
      /\.up\.railway\.app$/i.test(host);
    if (!envFlag && !stagingHost) return;
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement("meta");
      robots.name = "robots";
      document.head.appendChild(robots);
    }
    robots.content = "noindex, nofollow";
  };
  applyStagingNoindex();

  // ==========================================================================
  // 1. STICKY HEADER
  // Home: transparent over hero (white logo/nav), solid white after scroll.
  // All other routes: solid white header (dark logo/links) always.
  // ==========================================================================
  const header = document.querySelector('.header');
  let groupExperienceCleanup = null;

  const isHomePath = (path) => path === '/' || path === '/index.html';

  const handleHeaderScroll = () => {
    if (!header) return;
    const path = window.location.pathname;
    if (isHomePath(path)) {
      header.classList.toggle('scrolled', window.scrollY > 50);
      return;
    }
    header.classList.add('scrolled');
  };

  window.addEventListener('scroll', handleHeaderScroll, { passive: true });
  handleHeaderScroll(); // Run once at init

  // ==========================================================================
  // 2. MOBILE MENU INTERACTION (ACCESSIBLE & COMPREHENSIVE CLOSED TRIGGERS)
  // ==========================================================================
  const menuBtn = document.querySelector('.menu-btn');
  const navMenu = document.getElementById('nav-menu') || document.querySelector('nav.nav-menu');
  const navLinks = navMenu ? navMenu.querySelectorAll('a') : [];

  const setMobileMenuOpen = (open) => {
    if (!menuBtn || !navMenu) return;
    menuBtn.classList.toggle('active', open);
    navMenu.classList.toggle('active', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    if (window.matchMedia('(max-width: 768px)').matches) {
      navMenu.setAttribute('aria-hidden', open ? 'false' : 'true');
    } else {
      navMenu.removeAttribute('aria-hidden');
    }
    document.body.classList.toggle('nav-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  };

  const syncMobileNavA11y = () => {
    if (!navMenu) return;
    if (window.matchMedia('(max-width: 768px)').matches) {
      const open = navMenu.classList.contains('active');
      navMenu.setAttribute('aria-hidden', open ? 'false' : 'true');
    } else {
      navMenu.removeAttribute('aria-hidden');
      setMobileMenuOpen(false);
    }
  };
  syncMobileNavA11y();
  window.addEventListener('resize', syncMobileNavA11y, { passive: true });

  const toggleMobileMenu = () => {
    setMobileMenuOpen(!navMenu.classList.contains('active'));
  };

  if (menuBtn && navMenu) {
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMobileMenu();
    });

    navLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        const path = window.location.pathname;
        const targetHref = link.getAttribute('href');
        
        if (targetHref && (targetHref.startsWith('#') || targetHref.startsWith('/#'))) {
          // Extract visual element ID from path (converts "/#sobre" -> "#sobre")
          let anchorId = targetHref;
          if (anchorId.startsWith('/#')) anchorId = anchorId.substring(1);
          const localTarget = anchorId ? document.querySelector(anchorId) : null;
          const stayOnPage =
            localTarget &&
            targetHref.startsWith('#') &&
            path !== '/' &&
            path !== '/index.html';

          if (stayOnPage) {
            e.preventDefault();
            const headerHeight = header?.offsetHeight || 80;
            const extra = localTarget.closest('.i2-page') ? 24 : 0;
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            window.scrollTo({
              top: Math.max(0, localTarget.getBoundingClientRect().top + window.scrollY - headerHeight - extra),
              behavior: reduce ? 'auto' : 'smooth',
            });
            window.history.pushState(null, '', path + anchorId);
          } else if (path !== '/' && path !== '/index.html') {
            e.preventDefault();
            window.history.pushState(null, '', '/' + anchorId);
            handleRouting();
          }
        }
        
        if (navMenu.classList.contains('active')) {
          setMobileMenuOpen(false);
        }
      });
    });

    // Close mobile menu when clicking outside of it
    document.addEventListener('click', (e) => {
      if (navMenu.classList.contains('active')) {
        if (!navMenu.contains(e.target) && !menuBtn.contains(e.target)) {
          setMobileMenuOpen(false);
        }
      }
    });

    // Close mobile menu on ESC key press
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navMenu.classList.contains('active')) {
        setMobileMenuOpen(false);
        menuBtn.focus();
      }
    });
  }

  // ==========================================================================
  // 3. HERO AUTOMATIC FULLSCREEN SLIDESHOW & TEXT CARD SYNC (FROM JSON)
  // ==========================================================================
  const heroSlidesData = getOrderedHeroSlides();
  let currentIndex = 0;
  const heroRoot = document.querySelector('.hero');
  const slides = document.querySelectorAll('.hero-slide');
  const progressTracks = document.querySelectorAll('.progress-bar-track');
  const cardTitleEl = document.getElementById('slide-card-title');
  const cardDescEl = document.getElementById('slide-card-desc');
  const cardCtaEl = document.getElementById('slide-card-cta');
  const numberIndicatorEl = document.getElementById('slide-number-indicator');
  const slideCard = document.getElementById('hero-slide-card');
  let autoplayInterval;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobileViewport = () => window.matchMedia('(max-width: 768px)').matches;
  const padSlide = (n) => String(n).padStart(2, '0');

  /** First slide is eager on Home only; later slides use data-src until needed. */
  const hydrateHeroImage = (slideEl) => {
    const img = slideEl?.querySelector?.('.hero-slide-img');
    if (!img || img.dataset.hydrated === '1') return;
    const picture = img.closest('picture');
    picture?.querySelectorAll('source[data-srcset]').forEach((source) => {
      if (source.dataset.srcset) {
        source.srcset = source.dataset.srcset;
        delete source.dataset.srcset;
      }
    });
    if (img.dataset.src) {
      img.src = img.dataset.src;
      delete img.dataset.src;
    }
    img.dataset.hydrated = '1';
  };

  const injectHeroPreload = (href) => {
    if (!href || document.querySelector(`link[data-hero-preload="${href}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = href;
    link.type = 'image/webp';
    link.setAttribute('fetchpriority', 'high');
    link.dataset.heroPreload = href;
    document.head.appendChild(link);
  };

  const prefetchHeroSlide = (index) => {
    if (!slides.length) return;
    const i = ((index % slides.length) + slides.length) % slides.length;
    hydrateHeroImage(slides[i]);
  };

  const applySlideVisuals = (slideInfo) => {
    if (!slideInfo || !heroRoot) return;
    heroRoot.setAttribute('data-hero-overlay', slideInfo.overlay || 'balanced');
    const activeSlide = slides[currentIndex];
    const img = activeSlide?.querySelector('.hero-slide-img');
    if (img) {
      const pos = isMobileViewport()
        ? slideInfo.objectPositionMobile || 'center center'
        : slideInfo.objectPositionDesktop || 'center center';
      img.style.objectPosition = pos;
    }
  };

  const changeSlide = (index) => {
    if (slides.length === 0 || heroSlidesData.length === 0) return;
    
    // Remove active state from current slide and track
    slides[currentIndex].classList.remove('active');
    progressTracks[currentIndex]?.classList.remove('active');

    currentIndex = index;

    // Hydrate target + prefetch only the next slide (not the full catalog)
    hydrateHeroImage(slides[currentIndex]);
    prefetchHeroSlide(currentIndex + 1);

    // Add active state to new slide and track
    slides[currentIndex].classList.add('active');
    progressTracks[currentIndex]?.classList.add('active');

    const slideInfo = heroSlidesData[currentIndex];
    applySlideVisuals(slideInfo);

    // Fade and transition the destination card on the right
    if (slideCard && slideInfo) {
      slideCard.style.opacity = 0;
      slideCard.style.transform = 'translateY(8px)';
      setTimeout(() => {
        if (cardTitleEl) cardTitleEl.textContent = slideInfo.title;
        if (cardDescEl) cardDescEl.textContent = slideInfo.subtitle;
        if (cardCtaEl) {
          const label = slideInfo.ctaLabel || "Planejar minha viagem";
          const svg = cardCtaEl.querySelector("svg");
          cardCtaEl.textContent = label;
          if (svg) {
            cardCtaEl.appendChild(document.createTextNode(" "));
            cardCtaEl.appendChild(svg);
          }
          const cta = buildWhatsAppCTA({
            pageType: 'HOME',
            context: 'site',
            placement: 'hero-slide',
            entity: { name: slideInfo.title, slug: slideInfo.id },
            source: 'home-hero-slide',
          });
          cardCtaEl.href = cta.href;
          cardCtaEl.setAttribute('data-wa-analytics', JSON.stringify(cta.analytics));
        }
        if (numberIndicatorEl) {
          numberIndicatorEl.textContent = `${padSlide(currentIndex + 1)} / ${padSlide(slides.length)}`;
        }
        slideCard.style.opacity = 1;
        slideCard.style.transform = 'translateY(0)';
      }, 300);
    } else if (numberIndicatorEl) {
      numberIndicatorEl.textContent = `${padSlide(currentIndex + 1)} / ${padSlide(slides.length)}`;
    }

    if (!prefersReducedMotion) {
      startAutoplay();
    }
  };

  const homeIntroBlocking = () => {
    const root = document.documentElement;
    if (root.classList.contains("wt-intro-pending") || root.classList.contains("wt-intro-active")) {
      return true;
    }
    return root.classList.contains("wt-intro-done") && !root.classList.contains("wt-hero-live");
  };

  const startAutoplay = () => {
    const path = window.location.pathname;
    if (path !== '/' && path !== '/index.html') return; // only run on home page
    if (homeIntroBlocking()) return;
    
    clearInterval(autoplayInterval);
    if (prefersReducedMotion) return;
    
    autoplayInterval = setInterval(() => {
      let nextIndex = (currentIndex + 1) % slides.length;
      changeSlide(nextIndex);
    }, 6000); // 6 seconds autoplay interval
  };

  // Add click listeners to progress bar tracks to manually switch slides
  progressTracks.forEach((track, i) => {
    track.addEventListener('click', () => {
      changeSlide(i);
    });
  });

  // Prev / Next arrow buttons click
  const prevBtn = document.getElementById('hero-prev-btn');
  const nextBtn = document.getElementById('hero-next-btn');

  if (prevBtn && nextBtn) {
    prevBtn.addEventListener('click', () => {
      let prevIndex = (currentIndex - 1 + slides.length) % slides.length;
      changeSlide(prevIndex);
    });
    nextBtn.addEventListener('click', () => {
      let nextIndex = (currentIndex + 1) % slides.length;
      changeSlide(nextIndex);
    });
  }

  // Keyboard navigation accessibility
  document.addEventListener('keydown', (e) => {
    const path = window.location.pathname;
    if (path !== '/' && path !== '/index.html') return; // only navigate hero on home page
    if (homeIntroBlocking()) return;
    
    if (e.key === 'ArrowLeft') {
      let prevIndex = (currentIndex - 1 + slides.length) % slides.length;
      changeSlide(prevIndex);
    } else if (e.key === 'ArrowRight') {
      let nextIndex = (currentIndex + 1) % slides.length;
      changeSlide(nextIndex);
    }
  });

  // Swipe gesture navigation for Mobile
  const heroSection = document.getElementById('destinos');
  let touchStartX = 0;
  let touchStartY = 0;

  if (heroSection) {
    heroSection.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].screenX;
      touchStartY = e.changedTouches[0].screenY;
    }, { passive: true });

    heroSection.addEventListener('touchend', (e) => {
      if (homeIntroBlocking()) return;
      const dx = e.changedTouches[0].screenX - touchStartX;
      const dy = e.changedTouches[0].screenY - touchStartY;
      if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) changeSlide((currentIndex + 1) % slides.length);
      else changeSlide((currentIndex - 1 + slides.length) % slides.length);
    }, { passive: true });
  }

  window.matchMedia("(max-width: 768px)").addEventListener("change", () => {
    applySlideVisuals(heroSlidesData[currentIndex]);
  });

  // Pause Autoplay on Hover
  const hero = document.getElementById('destinos');
  if (hero && !prefersReducedMotion) {
    hero.addEventListener('mouseenter', () => {
      clearInterval(autoplayInterval);
      const activeFill = hero.querySelector('.progress-bar-track.active .progress-bar-fill');
      if (activeFill) {
        activeFill.style.animationPlayState = 'paused';
      }
    });
    hero.addEventListener('mouseleave', () => {
      startAutoplay();
      const activeFill = hero.querySelector('.progress-bar-track.active .progress-bar-fill');
      if (activeFill) {
        activeFill.style.animationPlayState = 'running';
      }
    });
  }

  // ==========================================================================
  // 4. CLIENT SIDE HISTORY ROUTER (SPA ROUTER CONTROLLER)
  // ==========================================================================
  const homeView = document.getElementById('home-view');
  const vitrineView = document.getElementById('vitrine-view');
  const categoryView = document.getElementById('category-view');
  const packageView = document.getElementById('package-view');
  const groupsView = document.getElementById('groups-view');
  const comoFuncionaView = document.getElementById('como-funciona-view');
  const institucionalViewEl = document.getElementById('institucional-view');
  const africaSulViewEl = document.getElementById('africa-sul-view');
  const privacidadeView = document.getElementById('privacidade-view');
  const especialViewEl = document.getElementById('especial-view');
  let africaSulCleanup = null;
  let especialCleanup = null;

  /** Bumps on every navigation so late async paints cannot flash the previous slug. */
  let routeToken = 0;

  /** True while the parent /vitrine list chrome is mounted (soft date-filter updates allowed). */
  let onVitrineList = false;
  const isVitrineListPath = (path) => path === '/vitrine' || path === '/vitrine/';

  const hideAllViews = () => {
    homeView.style.display = 'none';
    vitrineView.style.display = 'none';
    categoryView.style.display = 'none';
    packageView.style.display = 'none';
    if (groupsView) groupsView.style.display = 'none';
    if (comoFuncionaView) comoFuncionaView.style.display = 'none';
    stopInstitucionalReviews();
    if (institucionalViewEl) institucionalViewEl.style.display = 'none';
    if (typeof africaSulCleanup === "function") {
      africaSulCleanup();
      africaSulCleanup = null;
    }
    if (africaSulViewEl) africaSulViewEl.style.display = 'none';
    if (typeof especialCleanup === "function") {
      especialCleanup();
      especialCleanup = null;
    }
    if (especialViewEl) especialViewEl.style.display = 'none';
    document.getElementById('esp-jsonld')?.remove();
    document.querySelector('link[rel="canonical"][data-esp]')?.remove();
    const espRobots = document.querySelector('meta[name="robots"]');
    if (espRobots && espRobots.hasAttribute('data-esp-created')) {
      espRobots.remove();
    } else if (espRobots && espRobots.hasAttribute('data-esp-prev')) {
      espRobots.content = espRobots.getAttribute('data-esp-prev');
      espRobots.removeAttribute('data-esp-prev');
    }
    document.querySelector('meta[name="robots"][data-esp]')?.remove();
    if (privacidadeView) privacidadeView.style.display = 'none';
    
    // Clean up any sticky bottom bar that might be active
    const oldSticky = document.querySelector('.sticky-bottom-bar');
    if (oldSticky) oldSticky.remove();
  };

  const bindAfricaSulHeroCarousel = (root) => {
    const track = root?.querySelector("[data-as-hero-carousel]");
    if (!track) return () => {};
    const slides = Array.from(track.querySelectorAll("[data-as-hero-slide]"));
    if (slides.length <= 1) {
      slides[0]?.classList.add("is-active");
      return () => {};
    }

    const CAROUSEL_MS = 5200;
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const counter = root.querySelector("[data-as-hero-counter]");
    const dots = Array.from(root.querySelectorAll("[data-as-hero-dot]"));
    const total = slides.length;
    let index = 0;
    let timer = null;
    let paused = false;

    const pad2 = (n) => String(n).padStart(2, "0");

    const hydrateSlide = (slideEl) => {
      if (!slideEl) return;
      slideEl.querySelectorAll("source[data-srcset]").forEach((source) => {
        source.srcset = source.dataset.srcset;
        delete source.dataset.srcset;
      });
      slideEl.querySelectorAll("img[data-src]").forEach((img) => {
        img.src = img.dataset.src;
        delete img.dataset.src;
        img.dataset.hydrated = "1";
      });
    };

    const activeFill = () =>
      root.querySelector(".as-hero-dot.is-active .as-hero-dot-fill");

    const syncChrome = () => {
      if (counter) counter.textContent = `${pad2(index + 1)} / ${pad2(total)}`;
      dots.forEach((dot, i) => {
        const on = i === index;
        dot.classList.toggle("is-active", on);
        dot.setAttribute("aria-selected", on ? "true" : "false");
        if (on) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
    };

    const restartProgressFill = () => {
      const fill = activeFill();
      if (!fill) return;
      fill.style.transition = "none";
      fill.style.width = "0%";
      void fill.offsetWidth;
      if (reduced || paused) {
        fill.style.width = "0%";
        return;
      }
      fill.style.transition = `width ${CAROUSEL_MS}ms linear`;
      fill.style.width = "100%";
    };

    const armTimer = () => {
      if (timer) clearInterval(timer);
      timer = null;
      if (reduced || paused) return;
      restartProgressFill();
      timer = window.setInterval(() => show(index + 1), CAROUSEL_MS);
    };

    const show = (next) => {
      slides[index]?.classList.remove("is-active");
      index = ((next % total) + total) % total;
      hydrateSlide(slides[index]);
      hydrateSlide(slides[(index + 1) % total]);
      slides[index]?.classList.add("is-active");
      syncChrome();
      armTimer();
    };

    hydrateSlide(slides[0]);
    hydrateSlide(slides[1]);
    slides[0].classList.add("is-active");
    syncChrome();
    if (!reduced) armTimer();

    const onDotClick = (event) => {
      const dot = event.target.closest("[data-as-hero-dot]");
      if (!dot) return;
      const next = Number(dot.getAttribute("data-as-hero-dot"));
      if (!Number.isFinite(next)) return;
      show(next);
    };

    const pause = () => {
      paused = true;
      if (timer) clearInterval(timer);
      timer = null;
      const fill = activeFill();
      if (fill) {
        const computed = getComputedStyle(fill).width;
        fill.style.transition = "none";
        fill.style.width = computed;
      }
    };

    const resume = () => {
      if (reduced) return;
      paused = false;
      armTimer();
    };

    const hero = root.querySelector(".as-hero");
    root.querySelector("[data-as-hero-progress]")?.addEventListener("click", onDotClick);
    hero?.addEventListener("mouseenter", pause);
    hero?.addEventListener("mouseleave", resume);
    hero?.addEventListener("focusin", pause);
    hero?.addEventListener("focusout", resume);

    return () => {
      if (timer) clearInterval(timer);
      root.querySelector("[data-as-hero-progress]")?.removeEventListener("click", onDotClick);
      hero?.removeEventListener("mouseenter", pause);
      hero?.removeEventListener("mouseleave", resume);
      hero?.removeEventListener("focusin", pause);
      hero?.removeEventListener("focusout", resume);
    };
  };

  const bindAfricaSulPage = (root) => {
    if (!root) return () => {};
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const reveals = Array.from(root.querySelectorAll("[data-reveal]"));
    let revealObserver = null;
    if (reduced || !("IntersectionObserver" in window)) {
      reveals.forEach((el) => el.classList.add("is-revealed"));
    } else {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const el = entry.target;
            const delay = Number(el.getAttribute("data-reveal-delay") || 0);
            window.setTimeout(() => el.classList.add("is-revealed"), delay);
            revealObserver?.unobserve(el);
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
      );
      reveals.forEach((el) => revealObserver.observe(el));
    }

    const stopCarousel = bindAfricaSulHeroCarousel(root);

    const safariRoot = root.querySelector("[data-as-safari]");
    const onTabClick = (event) => {
      const tab = event.target.closest("[data-as-tab]");
      if (!tab || !safariRoot) return;
      const key = tab.getAttribute("data-as-tab");
      safariRoot.querySelectorAll("[data-as-tab]").forEach((btn) => {
        const on = btn === tab;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-selected", on ? "true" : "false");
      });
      safariRoot.querySelectorAll("[data-as-panel]").forEach((panel) => {
        const on = panel.getAttribute("data-as-panel") === key;
        panel.classList.toggle("is-active", on);
        panel.toggleAttribute("hidden", !on);
      });
    };
    safariRoot?.addEventListener("click", onTabClick);

    return () => {
      revealObserver?.disconnect();
      stopCarousel?.();
      safariRoot?.removeEventListener("click", onTabClick);
    };
  };

  const hydrateInstitucionalSocial = (root) => {
    if (!root) return;
    const setLink = (key, url) => {
      root.querySelectorAll(`[data-institucional-social="${key}"]`).forEach((el) => {
        if (!url) {
          el.setAttribute("aria-disabled", "true");
          if (el.tagName === "A") {
            el.removeAttribute("href");
            el.classList.add("institucional-social-pending");
          }
          return;
        }
        if (el.tagName === "A") {
          el.href = url;
          el.removeAttribute("aria-disabled");
          el.classList.remove("institucional-social-pending");
        }
      });
    };
    setLink("instagram", INSTITUCIONAL_INSTAGRAM_URL);
    setLink("google", INSTITUCIONAL_GOOGLE_REVIEWS_URL);
    setLink("reclame-aqui", INSTITUCIONAL_RECLAME_AQUI_URL);
  };

  let reviewTimer = 0;
  const stopInstitucionalReviews = () => {
    if (!reviewTimer) return;
    window.clearInterval(reviewTimer);
    reviewTimer = 0;
  };

  const bindInstitucionalReviews = (root) => {
    const box = root?.querySelector("[data-i2-reviews]");
    if (!box) return;
    const slides = [...box.querySelectorAll(".i2-review-slide")];
    const status = box.querySelector("[data-i2-review-status]");
    const pauseBtn = box.querySelector("[data-i2-review-pause]");
    if (slides.length < 2) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let index = slides.findIndex((slide) => slide.classList.contains("is-active"));
    if (index < 0) index = 0;

    const show = (next) => {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        const on = i === index;
        slide.classList.toggle("is-active", on);
        slide.toggleAttribute("inert", !on);
        slide.setAttribute("aria-hidden", on ? "false" : "true");
      });
      if (status) status.textContent = `${index + 1} de ${slides.length}`;
    };

    const start = () => {
      stopInstitucionalReviews();
      if (motion.matches) return;
      if (pauseBtn?.getAttribute("aria-pressed") === "true") return;
      reviewTimer = window.setInterval(() => show(index + 1), 8000);
    };

    if (box.dataset.bound !== "1") {
      box.dataset.bound = "1";
      box.querySelector("[data-i2-review-prev]")?.addEventListener("click", () => {
        stopInstitucionalReviews();
        if (pauseBtn) {
          pauseBtn.setAttribute("aria-pressed", "true");
          pauseBtn.textContent = "Continuar";
        }
        show(index - 1);
      });
      box.querySelector("[data-i2-review-next]")?.addEventListener("click", () => {
        stopInstitucionalReviews();
        if (pauseBtn) {
          pauseBtn.setAttribute("aria-pressed", "true");
          pauseBtn.textContent = "Continuar";
        }
        show(index + 1);
      });
      pauseBtn?.addEventListener("click", () => {
        const paused = pauseBtn.getAttribute("aria-pressed") === "true";
        pauseBtn.setAttribute("aria-pressed", paused ? "false" : "true");
        pauseBtn.textContent = paused ? "Pausar" : "Continuar";
        if (paused) start();
        else stopInstitucionalReviews();
      });
      box.addEventListener("mouseenter", stopInstitucionalReviews);
      box.addEventListener("mouseleave", start);
      box.addEventListener("focusin", stopInstitucionalReviews);
      box.addEventListener("focusout", (event) => {
        if (!box.contains(event.relatedTarget)) start();
      });
      if (typeof motion.addEventListener === "function") {
        motion.addEventListener("change", () => {
          if (motion.matches) {
            stopInstitucionalReviews();
            if (pauseBtn) pauseBtn.hidden = true;
          } else if (pauseBtn) {
            pauseBtn.hidden = false;
            start();
          }
        });
      }
    }

    if (motion.matches && pauseBtn) pauseBtn.hidden = true;
    show(index);
    start();
  };

  let sectionObserver = null;
  const revealFadeSections = (root = document) => {
    const sections = root.querySelectorAll
      ? root.querySelectorAll(".fade-in-section")
      : [];
    if (!sections.length) return;
    if (!("IntersectionObserver" in window)) {
      sections.forEach((section) => section.classList.add("is-visible"));
      return;
    }
    if (!sectionObserver) {
      sectionObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              sectionObserver.unobserve(entry.target);
            }
          });
        },
        {
          threshold: 0.08,
          rootMargin: "0px 0px -40px 0px",
        }
      );
    }
    sections.forEach((section) => {
      section.classList.remove("is-visible");
      sectionObserver.observe(section);
    });
  };

  /** Immediate blank shell so the previous hero/title/media never paints on route change. */
  const resetRouteView = (element, { label = "Carregando…" } = {}) => {
    if (!element) return;
    if (groupExperienceCleanup && (element === packageView || element === groupsView)) {
      groupExperienceCleanup();
      groupExperienceCleanup = null;
    }
    const sticky = element.querySelector?.(".sticky-bottom-bar");
    if (sticky) sticky.remove();
    element.replaceChildren();
    element.innerHTML = `
      <div class="wt-route-shell" aria-busy="true" aria-live="polite">
        <p class="wt-route-shell-label">${esc(label)}</p>
      </div>
    `;
  };

  const isCurrentRoute = (token) => token === routeToken;

  const isHomePathname = (path) => path === '/' || path === '/index.html';

  /** Splash/intro is home-only; abort and clear on every non-home route (incl. SPA). */
  const syncHomeIntroForRoute = (path) => {
    const root = document.documentElement;
    const mount = document.getElementById('wt-home-intro-mount');
    root.classList.toggle("wt-route-home", isHomePathname(path));
    if (isHomePathname(path)) {
      if (!mount?.querySelector("[data-wt-page-intro]") && !root.classList.contains("wt-intro-skip")) {
        root.classList.add("wt-intro-skip", "wt-hero-live");
        root.classList.remove("wt-intro-hold", "wt-intro-pending", "wt-intro-active", "wt-intro-transition");
        root.dataset.introPhase = "hero-live";
      }
      return;
    }
    try {
      if (typeof window.__wtAbortHomeIntro === "function") window.__wtAbortHomeIntro();
    } catch {
      /* ignore */
    }
    root.classList.remove("wt-intro-hold", "wt-intro-pending", "wt-intro-active", "wt-intro-transition");
    root.classList.add("wt-intro-skip", "wt-hero-live");
    root.dataset.introPhase = "hero-live";
    delete root.dataset.introState;
    if (mount) mount.replaceChildren();
    document.querySelectorAll("[data-wt-page-intro]").forEach((el) => el.remove());
  };

  const scrollToHashTarget = () => {
    const hash = window.location.hash;
    if (!hash || hash === '#') return false;
    const target = document.querySelector(hash);
    if (!target) return false;
    const headerHeight = header?.offsetHeight || 80;
    const extra = target.closest('.i2-page') ? 24 : 0;
    const top = Math.max(
      0,
      target.getBoundingClientRect().top + window.scrollY - headerHeight - extra,
    );
    const rootEl = document.documentElement;
    const prevBehavior = rootEl.style.scrollBehavior;
    rootEl.style.scrollBehavior = 'auto';
    try {
      window.scrollTo({ top, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, top);
    }
    rootEl.style.scrollBehavior = prevBehavior;
    return true;
  };

  /** Instant top pin — CSS scroll-behavior:smooth made "auto" animate and land mid-page. */
  const resetScrollToTop = () => {
    const rootEl = document.documentElement;
    const prevBehavior = rootEl.style.scrollBehavior;
    rootEl.style.scrollBehavior = 'auto';
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
    rootEl.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    rootEl.style.scrollBehavior = prevBehavior;
  };

  /**
   * Settle scroll after a route paint.
   * Preserve hash only when the URL intentionally includes one and the target exists.
   */
  const settleRouteScroll = ({ preferHash = true } = {}) => {
    if (preferHash && scrollToHashTarget()) return;
    resetScrollToTop();
  };

  const scheduleRouteScroll = ({ preferHash = true } = {}) => {
    settleRouteScroll({ preferHash });
    window.requestAnimationFrame(() => {
      settleRouteScroll({ preferHash });
      window.requestAnimationFrame(() => settleRouteScroll({ preferHash }));
    });
  };

  const hydrateDeferredPicture = (root) => {
    if (!root) return;
    root.querySelectorAll('source[data-srcset]').forEach((source) => {
      if (source.dataset.srcset) {
        source.srcset = source.dataset.srcset;
        delete source.dataset.srcset;
      }
    });
    root.querySelectorAll('img[data-src]').forEach((img) => {
      if (img.dataset.src) {
        img.src = img.dataset.src;
        delete img.dataset.src;
      }
      img.dataset.hydrated = '1';
    });
  };

  /**
   * Curadorias "Especiais": o Edge já entrega o HTML pré-renderizado (SEO/Ads).
   * Os módulos só carregam nesta rota (fora do bundle principal). Em navegação
   * SPA montamos o HTML; quando já veio pré-renderizado, só atualizamos as
   * ofertas com os dados reais da vitrine.
   */
  const mountEspecial = async (path, token) => {
    const view = especialViewEl;
    if (!view) return null;
    const [registry, render, bind, offersMod] = await Promise.all([
      import('./data/especiais/index.js'),
      import('./data/especiais/render.js'),
      import('./data/especiais/bind.js'),
      import('./data/especiais/offers.js'),
    ]);
    if (!isCurrentRoute(token)) return null;
    const config = registry.getEspecialByPath(path);
    if (!config) return null;

    const section = render.especialOffersSection(config);
    const all = typeof getVitrinePackages === "function" ? getVitrinePackages() : [];
    const offers = offersMod.selectEspecialOffers(section?.slugs || [], all);

    const ssr = view.querySelector(`[data-esp-page="${config.slug}"]`);
    if (!ssr) {
      view.innerHTML = render.renderEspecialPage(config, { offers });
    } else {
      const mount = view.querySelector('[data-esp-offers-mount]');
      if (mount && section && (offers.length || !mount.children.length)) {
        mount.innerHTML = render.renderOffersList(config, section, offers);
      }
    }
    hydrateWhatsAppCTAs(view);
    especialCleanup = bind.bindEspecialPage(view, { bindHeroCarousel: bindAfricaSulHeroCarousel });

    const origin = window.location.origin;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `${origin}${config.path}`;
    canonical.setAttribute('data-esp', '1');
    if (!config.publicado) {
      let robots = document.querySelector('meta[name="robots"]');
      if (!robots) {
        robots = document.createElement('meta');
        robots.name = 'robots';
        robots.setAttribute('data-esp-created', '1');
        document.head.appendChild(robots);
      } else if (!robots.hasAttribute('data-esp-prev')) {
        robots.setAttribute('data-esp-prev', robots.content);
      }
      robots.content = 'noindex, nofollow';
    }
    let ld = document.getElementById('esp-jsonld');
    if (!ld) {
      ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.id = 'esp-jsonld';
      document.head.appendChild(ld);
    }
    ld.textContent = render.buildEspecialJsonLd(config, { origin, offers });
    return config;
  };

  // Route router logic
  const handleRouting = async () => {
    const routeSearch = window.location.search || "";
    const routeHash = window.location.hash;
    if (
      window.location.pathname === "/institucional-2" ||
      window.location.pathname === "/institucional-2/"
    ) {
      window.history.replaceState(null, "", "/institucional" + routeSearch + routeHash);
    }
    const path = window.location.pathname;
    const wantsHash = Boolean(routeHash && routeHash !== '#');

    // Parent date filters on /vitrine: update only the results region — keep mast/filters chrome.
    if (
      isVitrineListPath(path) &&
      onVitrineList &&
      vitrineView.querySelector("[data-vitrine-grid]")
    ) {
      ++routeToken;
      paintVitrineResults(routeSearch);
      syncFloatWhatsApp(path);
      handleHeaderScroll();
      return;
    }

    const token = ++routeToken;
    onVitrineList = false;
    hideAllViews();
    syncHomeIntroForRoute(path);
    clearBlackCampaignSession();
    document.documentElement.classList.toggle(
      'wt-route-institucional',
      path === '/institucional' || path === '/institucional/'
    );
    if (!wantsHash) resetScrollToTop();

    if (isRetiredBlackPublicPath(path)) {
      window.history.replaceState(null, '', '/vitrine' + routeSearch + routeHash);
      path = '/vitrine';
    }

    if (path === '/' || path === '/index.html') {
      homeView.style.display = 'block';
      if (!document.querySelector("[data-wt-page-intro][data-intro-preset='home']")) {
        document.documentElement.classList.add("wt-hero-live");
      }
      handleHeaderScroll(); 
      injectHeroPreload('/images/vitrine/africa-do-sul.webp');
      hydrateHeroImage(slides[0]);
      applySlideVisuals(heroSlidesData[0]);
      const scheduleIdle = window.requestIdleCallback || ((cb) => window.setTimeout(cb, 1400));
      scheduleIdle(() => prefetchHeroSlide(1));
      // Opening already started at boot. Autoplay waits until the hero is seated.
      homeIntroPromise.finally(() => {
        startAutoplay();
        if (deferHomePageView) {
          trackStorefrontEvent("page_view", { path: "/" });
        }
        scheduleRouteScroll({ preferHash: wantsHash });
      });
      updateSEO(
        "WallTravel | Experiências Incríveis",
        "WallTravel: viagens sob medida e expedições em grupo pequeno. Planeje a próxima aventura com quem acompanha cada etapa."
      );
    } else {
      clearInterval(autoplayInterval);
      
      if (isVitrineListPath(path)) {
        resetRouteView(vitrineView);
        vitrineView.style.display = 'block';
        renderVitrine(routeSearch);
        onVitrineList = true;
        handleHeaderScroll();
      } else if (path.startsWith('/vitrine/')) {
        resetRouteView(categoryView);
        categoryView.style.display = 'block';
        let categorySlug = path.substring('/vitrine/'.length);
        if (categorySlug.endsWith('/')) categorySlug = categorySlug.slice(0, -1);
        renderCategory(categorySlug, routeSearch);
        handleHeaderScroll();
      } else if (path.startsWith('/pacote/') || path.startsWith('/viagens/')) {
        handleHeaderScroll();
        resetRouteView(packageView);
        packageView.style.display = 'block';
        packageView.dataset.routeSlug = "";
        const prefix = path.startsWith('/viagens/') ? '/viagens/' : '/pacote/';
        let packageSlug = path.substring(prefix.length);
        if (packageSlug.endsWith('/')) packageSlug = packageSlug.slice(0, -1);
        await renderPackage(packageSlug, token);
        if (!isCurrentRoute(token)) return;
      } else if (path === '/grupos' || path === '/grupos/') {
        resetRouteView(groupsView);
        groupsView.style.display = 'block';
        await renderGroupsList(token);
        if (!isCurrentRoute(token)) return;
      } else if (path.startsWith('/grupos/')) {
        resetRouteView(groupsView);
        groupsView.style.display = 'block';
        groupsView.dataset.routeSlug = "";
        let groupSlug = path.substring('/grupos/'.length);
        if (groupSlug.endsWith('/')) groupSlug = groupSlug.slice(0, -1);
        await renderGroupPage(groupSlug, token);
        if (!isCurrentRoute(token)) return;
      } else if (path === '/como-funciona' || path === '/como-funciona/') {
        header.classList.add('scrolled');
        if (comoFuncionaView) {
          comoFuncionaView.style.display = 'block';
          hydrateDeferredPicture(comoFuncionaView.querySelector('[data-route-hydrate="como-funciona"]'));
          comoFuncionaView.querySelectorAll('.fade-in-section').forEach((el) => {
            el.classList.add('is-visible');
          });
          hydrateWhatsAppCTAs(comoFuncionaView);
        }
        updateSEO(
          "Como funciona | WallTravel",
          "Por que escolher a WallTravel, como trabalhamos e o que muda na sua viagem, com critério e presença."
        );
      } else if (path === '/institucional' || path === '/institucional/') {
        header.classList.add('scrolled');
        if (institucionalViewEl) {
          institucionalViewEl.style.display = 'block';
          hydrateDeferredPicture(
            institucionalViewEl.querySelector('[data-route-hydrate="institucional"]')
          );
          hydrateInstitucionalSocial(institucionalViewEl);
          bindInstitucionalReviews(institucionalViewEl);
          hydrateWhatsAppCTAs(institucionalViewEl);
        }
        updateSEO(
          INSTITUCIONAL_TITLE,
          INSTITUCIONAL_DESCRIPTION,
          INSTITUCIONAL_OG_IMAGE_PATH
        );
      } else if (path === AFRICA_SUL_PATH || path === `${AFRICA_SUL_PATH}/`) {
        header.classList.add('scrolled');
        if (africaSulViewEl) {
          africaSulViewEl.style.display = 'block';
          hydrateDeferredPicture(
            africaSulViewEl.querySelector('[data-route-hydrate="africa-sul"]')
          );
          hydrateWhatsAppCTAs(africaSulViewEl);
          africaSulCleanup = bindAfricaSulPage(africaSulViewEl);
        }
        updateSEO(
          AFRICA_SUL_TITLE,
          AFRICA_SUL_DESCRIPTION,
          AFRICA_SUL_OG_IMAGE_PATH
        );
      } else if (isEspecialPath(path)) {
        header.classList.add('scrolled');
        const especial = await mountEspecial(path, token);
        if (!isCurrentRoute(token)) return;
        if (especial) {
          if (especialViewEl) especialViewEl.style.display = 'block';
          updateSEO(especial.seo.title, especial.seo.description, especial.seo.ogImage);
        } else {
          resetRouteView(packageView, { label: "" });
          packageView.style.display = 'block';
          renderEmptyState(
            packageView,
            "Página não encontrada",
            "O endereço que você tentou abrir não existe ou foi removido."
          );
        }
      } else if (path === '/privacidade' || path === '/privacidade/') {
        header.classList.add('scrolled');
        if (privacidadeView) {
          privacidadeView.style.display = 'block';
        }
        updateSEO(
          "Política de Privacidade | WallTravel",
          "Como a WallTravel trata dados pessoais no site, no WhatsApp e no CRM, em conformidade com a LGPD."
        );
      } else {
        // Unknown route → 404 (do not silently fall back to Home)
        resetRouteView(packageView, { label: "" });
        packageView.style.display = 'block';
        renderEmptyState(
          packageView,
          "Página não encontrada",
          "O endereço que você tentou abrir não existe ou foi removido."
        );
      }
      handleHeaderScroll();
    }
    if (!isCurrentRoute(token)) return;
    syncFloatWhatsApp(path);
    scheduleRouteScroll({ preferHash: wantsHash });
    // Route content is in the DOM — allow footer/float and drop the boot hold.
    clearBootPending();
  };

  function syncFloatWhatsApp(path) {
    const float = document.getElementById("whatsapp-float");
    if (!float) return;
    let pageType = "HOME";
    let placement = "float";
    let entityName = "";

    let context = "site";

    if (path.startsWith("/grupos/") && path !== "/grupos/") {
      pageType = "GROUP";
      context = "grupo";
      entityName =
        document.querySelector("[data-wt-group-template] h1")?.textContent?.trim() ||
        path.split("/").filter(Boolean).pop() ||
        "";
    } else if (path === "/grupos" || path === "/grupos/") {
      pageType = "GROUP";
      context = "grupo";
      // List page: generic group context, no expedition title.
      entityName = "";
    } else if (path.startsWith("/viagens/") || path.startsWith("/pacote/")) {
      pageType = "VITRINE";
      context = "vitrine";
      placement = "product";
      entityName =
        document.querySelector("#package-view h1, .group-detail h1")?.textContent?.trim() ||
        "";
    } else if (path.startsWith("/vitrine/")) {
      pageType = "VITRINE";
      context = "vitrine";
      placement = "category";
      entityName =
        document.querySelector("#category-view h1, .category-hero-left h1")?.textContent?.trim() ||
        "";
    } else if (path.startsWith("/vitrine")) {
      pageType = "VITRINE";
      context = "vitrine";
    } else if (
      path.startsWith("/como-funciona") ||
      path.startsWith("/institucional") ||
      path.startsWith("/destinos") ||
      path.startsWith("/sobre") ||
      path.startsWith("/privacidade")
    ) {
      pageType = path.startsWith("/destinos") ? "DESTINO" : "ABOUT";
      context = "site";
      if (path === AFRICA_SUL_PATH || path === `${AFRICA_SUL_PATH}/`) {
        entityName = "África do Sul: Cidade do Cabo e Kruger";
      }
    }

    if (path.startsWith("/especiais/")) {
      pageType = "DESTINO";
      context = "site";
      entityName =
        document.querySelector("[data-esp-page]")?.getAttribute("data-esp-entity") || "";
      float.setAttribute("data-wa-utm", "");
    } else {
      float.removeAttribute("data-wa-utm");
    }

    const hideFloat = path === "/institucional" || path === "/institucional/";
    float.toggleAttribute("hidden", hideFloat);
    if (hideFloat) {
      float.setAttribute("aria-hidden", "true");
      float.tabIndex = -1;
    } else {
      float.removeAttribute("aria-hidden");
      float.removeAttribute("tabindex");
    }

    float.setAttribute("data-wa-page-type", pageType);
    float.setAttribute("data-wa-context", context);
    float.setAttribute("data-wa-placement", placement);
    if (entityName) float.setAttribute("data-wa-entity", entityName);
    else float.removeAttribute("data-wa-entity");
    float.removeAttribute("data-wa-message");
    hydrateWhatsAppCTAs(float);
    // The float is the root of this call, so hydrateWhatsAppCTAs(float) skips it.
    // Only the especiais route (and the first route after leaving it) rebuilds its link.
    const onEspecial = path.startsWith("/especiais/");
    if (onEspecial || float.dataset.espHydrated) {
      hydrateWhatsAppCTA(float);
      if (onEspecial) float.dataset.espHydrated = "1";
      else delete float.dataset.espHydrated;
    }
  }

  // Click interceptor for SPA navigation
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (link && link.href) {
      const url = new URL(link.href);
      if (url.host === window.location.host) {
        const path = url.pathname;
        const hash = url.hash;
        
        if (
          hash &&
          path === window.location.pathname &&
          path !== '/' &&
          path !== '/index.html' &&
          document.querySelector(hash)
        ) {
          if (window.location.hash !== hash) {
            window.history.pushState(null, '', path + url.search + hash);
          }
          return;
        }

        // Handle home anchors
        if (path === '/' || path === '/index.html') {
          if (hash) {
            e.preventDefault();
            // If already on homepage, smooth scroll to anchor
            if (window.location.pathname === '/' || window.location.pathname === '/index.html') {
              const target = document.querySelector(hash);
              if (target) {
                const headerHeight = header.offsetHeight;
                window.scrollTo({
                  top: target.getBoundingClientRect().top + window.scrollY - headerHeight,
                  behavior: 'smooth'
                });
                
                // Update history without trigger routing
                window.history.pushState(null, '', hash);
                return;
              }
            }
          }
        }
        
        if (
          path === '/' ||
          path.startsWith('/vitrine') ||
          path.startsWith('/pacote') ||
          path.startsWith('/viagens') ||
          path.startsWith('/grupos') ||
          path.startsWith('/como-funciona') ||
          path.startsWith('/institucional') ||
          path.startsWith('/destinos') ||
          path.startsWith('/especiais') ||
          path.startsWith('/privacidade')
        ) {
          e.preventDefault();
          // Preserve query (?datas=fixas / ?seg=) so filters survive SPA navigation.
          window.history.pushState(null, '', path + url.search + hash);
          handleRouting();
        }
      }
    }
  });

  // Listen for browser forward/backward buttons
  window.addEventListener('popstate', () => {
    handleRouting();
  });

  // ==========================================================================
  // 5. VIEW RENDER FUNCTIONS (VITRINE, CATEGORIES & PACKAGES DETAIL)
  // ==========================================================================

  // A. Render main Category Vitrine (/vitrine)
  // Chrome (mast + filter shell) mounts once; date-filter toggles only repaint results below.
  const collectVitrineListing = (search = "") => {
    const dateMode = parseVitrineDateMode(search);
    const dateQuery = vitrineDateQuery(dateMode);
    const allCategories = getCategories();
    const packages = typeof getVitrinePackages === "function" ? getVitrinePackages() : [];
    const categories = filterCategoriesByDateMode(allCategories, packages, dateMode);
    const matchingPackages = dateMode
      ? packages.filter((pkg) => packageMatchesDateMode(pkg, dateMode))
      : packages;
    const fromPackages = Array.isArray(matchingPackages) ? matchingPackages.length : 0;
    const fromCategories = categories.reduce((sum, cat) => sum + (Number(cat.packageCount) || 0), 0);
    const tripCount = fromPackages > 0 ? fromPackages : fromCategories;
    const activeCategories = categories.filter((cat) => (Number(cat.packageCount) || 0) > 0);
    return { dateMode, dateQuery, categories, tripCount, activeCategories };
  };

  const vitrineSummaryCountHtml = (tripCount) => {
    if (tripCount > 0) {
      return `<strong>${tripCount}</strong>
            <span class="wt-vitrine-summary-label">${tripCount === 1 ? "viagem para explorar" : "viagens para explorar"}</span>`;
    }
    return `<span class="wt-vitrine-summary-label">Seleção WallTravel: fale com um especialista para explorar o que está disponível agora.</span>`;
  };

  const vitrineDestChipsHtml = (activeCategories, dateQuery) =>
    activeCategories
      .slice(0, 8)
      .map(
        (cat) =>
          `<a class="wt-vitrine-chip" href="/vitrine/${esc(cat.slug)}${esc(dateQuery)}">${esc(cat.name)}</a>`,
      )
      .join("");

  const paintVitrineResults = (search = window.location.search || "") => {
    const { dateMode, dateQuery, categories, tripCount, activeCategories } =
      collectVitrineListing(search);

    trackStorefrontEvent("vitrine_view", {
      source: getStorefrontSource(),
      dateMode: dateMode || "all",
    });

    vitrineView.querySelectorAll("[data-vitrine-date-mode]").forEach((chip) => {
      const mode = chip.getAttribute("data-vitrine-date-mode") || "";
      const active = mode === dateMode;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-current", active ? "true" : "false");
    });

    const summaryCount = vitrineView.querySelector("[data-vitrine-summary-count]");
    if (summaryCount) summaryCount.innerHTML = vitrineSummaryCountHtml(tripCount);

    const destChips = vitrineView.querySelector("[data-vitrine-dest-chips]");
    if (destChips) {
      destChips.innerHTML = vitrineDestChipsHtml(activeCategories, dateQuery);
      destChips.hidden = activeCategories.length === 0;
    }

    const grid = vitrineView.querySelector("[data-vitrine-grid]");
    if (grid) {
      grid.innerHTML = categories
        .map((cat) => renderVitrineCategoryCard(cat, esc, { hrefSuffix: dateQuery }))
        .join("");
    }

    handleHeaderScroll();
  };

  const renderVitrine = (search = window.location.search || "") => {
    const { dateMode, dateQuery, categories, tripCount, activeCategories } =
      collectVitrineListing(search);

    updateSEO(
      VITRINE_MAST_TITLE,
      "Catálogo WallTravel de viagens sob medida, por destino, estilo e perfil."
    );

    // Darker Asia mast (not a landmark cliché); white title stays readable.
    const leadImage = "/images/vitrine/asia-kyoto.webp";
    const dateChip = (mode, href, label) =>
      `<a class="wt-vitrine-chip wt-vitrine-date-chip${dateMode === mode ? " is-active" : ""}" href="${href}" data-vitrine-date-mode="${esc(mode)}" aria-current="${dateMode === mode ? "true" : "false"}">${label}</a>`;

    vitrineView.innerHTML = `
      <figure class="wt-vitrine-mast" data-vitrine-chrome="mast">
        <picture>
          <source media="(max-width: 768px)" srcset="/images/vitrine/asia-kyoto-mobile.webp" type="image/webp">
          <img src="${esc(leadImage)}" alt="Ásia, vitrine WallTravel" width="2000" height="1335" decoding="async" fetchpriority="high">
        </picture>
        <figcaption>
          <h1>${esc(VITRINE_MAST_TITLE)}</h1>
          <p>${esc(VITRINE_MAST_SUB)}</p>
        </figcaption>
      </figure>
      <div class="vitrine-header wt-vitrine-header" data-reveal data-vitrine-chrome="header">
        <div class="breadcrumb">
          <a href="/">Início</a>
          <span class="breadcrumb-separator">/</span>
          <span class="breadcrumb-active">Vitrine</span>
        </div>
        <p class="wt-vitrine-lede">${esc(VITRINE_LEDE)}</p>
        <div class="wt-vitrine-summary" aria-label="Resumo da vitrine">
          <p class="wt-vitrine-summary-count" data-vitrine-summary-count>
            ${vitrineSummaryCountHtml(tripCount)}
          </p>
          <div class="wt-vitrine-date-filters" role="group" aria-label="Filtrar por tipo de data" data-vitrine-chrome="date-filters">
            ${dateChip("", "/vitrine", "Todas")}
            ${dateChip("FIXED", "/vitrine?datas=fixas", "Datas fixas")}
            ${dateChip("FLEXIBLE", "/vitrine?datas=flexiveis", "Datas flexíveis")}
          </div>
          <div class="wt-vitrine-chips" aria-label="Destinos" data-vitrine-dest-chips${activeCategories.length === 0 ? " hidden" : ""}>${vitrineDestChipsHtml(activeCategories, dateQuery)}</div>
        </div>
      </div>
      
      <div class="vitrine-grid wt-vitrine-grid" data-vitrine-grid>
        ${categories.map((cat) => renderVitrineCategoryCard(cat, esc, { hrefSuffix: dateQuery })).join('')}
      </div>

      <section class="wt-vitrine-bespoke" data-reveal data-vitrine-chrome="bespoke">
        <div class="wt-vitrine-bespoke-inner">
          <h2>Não encontrou o que procura?</h2>
          <p>Conte o que você imagina. Um especialista WallTravel monta a viagem com você.</p>
          <a href="${buildWhatsAppCTA({ pageType: 'VITRINE', context: 'vitrine', placement: 'vitrine-bespoke', source: 'vitrine-empty-intent' }).href}" target="_blank" rel="noopener" class="btn-primary" data-storefront-cta="specialist">Falar com um especialista</a>
        </div>
      </section>
    `;
    // Full mount also paints event + active chip state via shared results helper.
    trackStorefrontEvent("vitrine_view", {
      source: getStorefrontSource(),
      dateMode: dateMode || "all",
    });
    vitrineView.querySelectorAll("[data-reveal]").forEach((el) => el.classList.add("is-revealed"));
    handleHeaderScroll();
  };

  // B. Render dynamic Category page (/vitrine/[categorySlug])
  // Datas fixas / flexíveis live on the parent /vitrine filter — not as a category chip.
  const renderCategory = (slug, search = window.location.search || "") => {
    const category = getCategoryBySlug(slug);
    
    if (!category) {
      renderEmptyState(categoryView, "Categoria não encontrada", "Desculpe, a categoria procurada não foi localizada ou foi removida.");
      return;
    }

    const dateMode = parseVitrineDateMode(search);
    const dateQuery = vitrineDateQuery(dateMode);
    trackStorefrontEvent("category_view", {
      slug,
      source: getStorefrontSource(),
      dateMode: dateMode || "all",
    });
    
    const packages = getPackagesByCategory(slug).filter((pkg) =>
      packageMatchesDateMode(pkg, dateMode),
    );
    
    updateSEO(
      category.title || category.name,
      category.description,
      category.image
    );

    // Setup Category Hero and Packages lists
    categoryView.dataset.routeSlug = slug;
    categoryView.innerHTML = `
      <!-- Category Premium Hero Section (Off-White Background) -->
      <section class="category-hero" data-category-slug="${esc(slug)}">
        <div class="category-hero-container">
          <div class="category-hero-left">
            <div class="breadcrumb">
              <a href="/">Início</a>
              <span class="breadcrumb-separator">/</span>
              <a href="/vitrine${esc(dateQuery)}">Vitrine</a>
              <span class="breadcrumb-separator">/</span>
              <span class="breadcrumb-active">${esc(category.name)}</span>
            </div>
            <h1 class="section-title" style="margin-bottom: 1.2rem; text-align: left;">${esc(category.title || category.name)}</h1>
            <p style="color: var(--color-text-muted); margin-bottom: 2rem; font-size: 1.05rem; line-height: 1.6;">${esc(category.description)}</p>
            <a href="${buildWhatsAppCTA({ pageType: 'VITRINE', context: 'vitrine', placement: 'category', entity: { name: category.name, slug: category.slug }, source: 'category-hero' }).href}" target="_blank" rel="noopener" class="btn-primary" data-storefront-cta="specialist">
              Falar com especialista
            </a>
          </div>
          <div class="category-hero-right">
            ${renderCategoryHeroImage(category, esc)}
          </div>
        </div>
      </section>

      <!-- Search + tag filters (date mode is parent-level on /vitrine); hide chips with 0 catalog hits -->
      <div class="filter-bar" id="category-filter-bar">
        <span class="filter-label">Filtrar:</span>
        <input type="search" id="category-search" placeholder="Buscar viagem…" style="min-width:12rem;padding:0.45rem 0.75rem;border:1px solid var(--color-border,#ddd);border-radius:0.4rem;font:inherit;" />
        <button class="filter-btn active" data-filter="todos" type="button">Todos</button>
        ${visibleCategoryFilterChips(packages)
          .map(
            (chip) =>
              `<button class="filter-btn" data-filter="${esc(chip.id)}" type="button">${esc(chip.label)}</button>`,
          )
          .join("")}
      </div>

      <div style="max-width: 1200px; margin: 0 auto; padding: 0 1.5rem 1.5rem;">
        <span style="font-size: 0.85rem; color: var(--color-text-muted); font-weight: 500;" id="packages-counter">
          ${packages.length} ${packages.length === 1 ? 'viagem localizada' : 'viagens localizadas'}
        </span>
      </div>

      <!-- Packages Grid -->
      <div id="category-packages-container">
        ${packages.length === 0 ? `
          <div class="empty-state-view wt-filter-empty">
            <h2 class="empty-state-title" style="font-size: 1.5rem; color: var(--color-text);">Não encontramos uma viagem com esses filtros.</h2>
            <p class="empty-state-desc">Podemos criar uma opção sob medida para você.</p>
            <a href="${buildWhatsAppCTA({ pageType: 'VITRINE', context: 'vitrine', placement: 'category-empty', entity: { name: category.name, slug: category.slug }, source: 'category-empty' }).href}" target="_blank" rel="noopener" class="btn-primary">Falar com especialista</a>
          </div>
        ` : `
          <div class="packages-grid" id="category-packages-grid">
            ${packages.map(pkg => {
              const visibleTags = publicPackageTags(pkg.tags);
              const fixedLabel = hasFixedDates(pkg)
                ? formatFixedDateRange(pkg.fixedStartDate, pkg.fixedEndDate)
                : "";
              return `
              <div class="package-card" data-tags="${esc(visibleTags.join(',').toLowerCase())}" data-name="${esc((pkg.name || '').toLowerCase())}" data-date-mode="${esc(pkg.dateMode === 'FIXED' || pkg.hasFixedDates ? 'FIXED' : 'FLEXIBLE')}">
                <div class="package-card-img-wrapper">
                  <img src="${esc(pkg.image)}" alt="${esc(pkg.name)}" class="package-card-img" width="800" height="600" loading="lazy" decoding="async" sizes="(max-width:768px) 100vw, 33vw" onerror="this.onerror=null; this.src='/images/vitrine/fallback.svg';">
                </div>
                <div class="package-card-content">
                  <div>
                    ${visibleTags.length ? `
                    <div class="package-card-tags">
                      ${visibleTags.map(tag => `<span class="package-tag">${esc(tag)}</span>`).join('')}
                    </div>` : ""}
                    <h3 class="package-card-title">${esc(pkg.name)}</h3>
                    <div class="package-card-meta-line">
                      <div class="package-card-meta-item">
                        <svg viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
                        ${esc(pkg.destination)}
                      </div>
                      <div class="package-card-meta-item">
                        <svg viewBox="0 0 24 24"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg>
                        ${esc(pkg.duration)}
                      </div>
                    </div>
                    ${fixedLabel ? `<p class="package-card-fixed-dates">Datas fixas: ${esc(fixedLabel)}</p>` : ""}
                  </div>

                  <div>
                    <div class="package-card-price">
                      ${pkg.priceFrom ? `
                        A partir de: <span>${pkg.currency === 'BRL' ? 'R$' : pkg.currency === 'USD' ? 'US$' : '€'} ${Number(pkg.priceFrom).toLocaleString('pt-BR')}</span>
                      ` : `
                        Preço: <span>Sob Consulta</span>
                      `}
                    </div>
                    <div class="package-card-ctas">
                      <a href="/viagens/${esc(pkg.slug)}" class="btn-primary package-card-cta-details">Ver detalhes</a>
                      <a href="${buildWhatsAppCTA({ pageType: 'VITRINE', context: 'vitrine', placement: 'product', entity: { name: pkg.name, slug: pkg.slug }, source: 'category-card' }).href}" target="_blank" rel="noopener" class="btn-outline package-card-cta-whatsapp" data-storefront-cta="whatsapp">
                        <svg viewBox="0 0 24 24" style="width:14px;height:14px;fill:currentColor;"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.88 14c-.24.69-1.23 1.26-1.7 1.32-.47.06-.94.24-3.04-.6-2.52-1.01-4.14-3.57-4.26-3.73-.12-.17-.99-1.31-.99-2.5 0-1.19.62-1.77.84-2.01.22-.24.47-.3.63-.3.16 0 .32.01.46.01.15 0 .35-.06.55.42.2.49.69 1.68.75 1.8.06.12.1.26.02.42-.08.17-.12.27-.24.41-.12.14-.26.32-.37.43-.13.13-.26.27-.11.53.15.26.67 1.1 1.43 1.78.98.88 1.81 1.15 2.07 1.28.26.13.41.11.56-.06.15-.17.65-.75.82-1.01.17-.26.34-.22.57-.14.24.08 1.5.71 1.76.84.26.13.43.2.49.31.06.12.06.69-.18 1.38z"/></svg>
                        WhatsApp
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            `}).join('')}
          </div>
        `}
      </div>
    `;

    // Filter Buttons Interactivity (fixed: query within categoryView)
    const filterButtons = categoryView.querySelectorAll('.filter-btn');
    const packageCards = categoryView.querySelectorAll('.package-card');
    const counterEl = categoryView.querySelector('#packages-counter');
    const searchEl = categoryView.querySelector('#category-search');
    let activeFilter = 'todos';

    const applyFilters = () => {
      const q = (searchEl?.value || '').trim().toLowerCase();
      let count = 0;
      packageCards.forEach(card => {
        const tags = card.getAttribute('data-tags') || '';
        const name = card.getAttribute('data-name') || '';
        const tagOk = cardMatchesActiveFilter(activeFilter, tags);
        const qOk = !q || name.includes(q) || tags.includes(q);
        const show = tagOk && qOk;
        card.style.display = show ? 'flex' : 'none';
        if (show) count += 1;
      });
      if (counterEl) {
        counterEl.textContent = `${count} ${count === 1 ? 'viagem localizada' : 'viagens localizadas'}`;
      }
      let emptyEl = categoryView.querySelector('#category-filter-empty');
      const grid = categoryView.querySelector('#category-packages-grid');
      if (packageCards.length && count === 0) {
        if (!emptyEl) {
          emptyEl = document.createElement('div');
          emptyEl.id = 'category-filter-empty';
          emptyEl.className = 'empty-state-view wt-filter-empty';
          emptyEl.innerHTML = `
            <h2 class="empty-state-title" style="font-size: 1.5rem; color: var(--color-text);">Não encontramos uma viagem com esses filtros.</h2>
            <p class="empty-state-desc">Podemos criar uma opção sob medida para você.</p>
            <a href="${buildWhatsAppCTA({ pageType: 'VITRINE', context: 'vitrine', placement: 'category-filter-empty', entity: { name: category.name, slug: category.slug }, source: 'category-filter-empty' }).href}" target="_blank" rel="noopener" class="btn-primary">Falar com especialista</a>
          `;
          categoryView.querySelector('#category-packages-container')?.appendChild(emptyEl);
        }
        emptyEl.style.display = 'block';
        if (grid) grid.style.display = 'none';
      } else if (emptyEl) {
        emptyEl.style.display = 'none';
        if (grid) grid.style.display = '';
      }
    };

    filterButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        filterButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeFilter = btn.getAttribute('data-filter') || 'todos';
        applyFilters();
      });
    });
    searchEl?.addEventListener('input', applyFilters);
    handleHeaderScroll();
  };

  // C. Render experience detail (/viagens/[slug] · /pacote/[slug] alias) — Groups visual family
  const paintPackageDetail = async (pkg, token) => {
    if (!pkg || !isCurrentRoute(token)) return;
    const category = getCategoryBySlug(pkg.categorySlug) || { name: "Vitrine", slug: "vitrine" };
    const renderExperienceDetailPage = await loadExperienceRenderer();
    if (!isCurrentRoute(token)) return;
    const bindGroupExperience = await loadGroupExperienceBinder();
    if (!isCurrentRoute(token)) return;
    if (groupExperienceCleanup) {
      groupExperienceCleanup();
      groupExperienceCleanup = null;
    }
    packageView.dataset.routeSlug = pkg.slug;
    packageView.innerHTML = renderExperienceDetailPage(pkg, category, esc, WA);
    groupExperienceCleanup = bindGroupExperience(packageView);
    handleHeaderScroll();
  };

  const renderPackage = async (slug, token = routeToken) => {
    // Paint list cache for THIS slug immediately; never leave the previous trip on screen.
    const listed = getPackageBySlug(slug);
    if (listed && isCurrentRoute(token)) {
      updateSEO(
        listed.seoTitle || listed.name,
        listed.seoDescription || `${listed.destination} – ${listed.duration}. ${listed.shortDescription || listed.description}`,
        listed.image,
      );
      await paintPackageDetail(listed, token);
    }

    const pkg = await resolvePackageBySlug(slug);
    if (!isCurrentRoute(token)) return;

    if (!pkg) {
      renderEmptyState(packageView, "Experiência não encontrada", "Desculpe, a viagem procurada não foi localizada ou ainda não está publicada.");
      handleHeaderScroll();
      return;
    }

    trackStorefrontEvent("viagem_view", { slug, source: getStorefrontSource() });
    trackStorefrontEvent("package_view", { slug, source: getStorefrontSource() });

    updateSEO(
      pkg.seoTitle || pkg.name,
      pkg.seoDescription || `${pkg.destination} – ${pkg.duration}. ${pkg.shortDescription || pkg.description}`,
      pkg.image
    );

    await paintPackageDetail(pkg, token);
  };

  const renderGroupsList = async (token = routeToken) => {
    if (groupExperienceCleanup) {
      groupExperienceCleanup();
      groupExperienceCleanup = null;
    }
    const groups = getGroups();
    updateSEO(
      "Expedições em grupo",
      "Expedições em grupo pequeno com curadoria WallTravel: destinos com intenção e logística completa.",
    );
    if (!isCurrentRoute(token)) return;
    groupsView.innerHTML = renderGroupsCatalog(groups, esc);
    bindGroupForms(groupsView, WA);
    const bindGroupExperience = await loadGroupExperienceBinder();
    if (!isCurrentRoute(token)) return;
    groupExperienceCleanup = bindGroupExperience(groupsView);
    handleHeaderScroll();
  };

  const paintGroupDetail = async (group, token) => {
    if (!group || !isCurrentRoute(token)) return;
    if (groupExperienceCleanup) {
      groupExperienceCleanup();
      groupExperienceCleanup = null;
    }
    groupsView.dataset.routeSlug = group.slug;
    groupsView.innerHTML = renderGroupDetailPage(group, esc, WA);
    bindGroupForms(groupsView, WA);
    const bindGroupExperience = await loadGroupExperienceBinder();
    if (!isCurrentRoute(token)) return;
    groupExperienceCleanup = bindGroupExperience(groupsView);
    handleHeaderScroll();
  };

  const renderGroupPage = async (slug, token = routeToken) => {
    if (groupExperienceCleanup) {
      groupExperienceCleanup();
      groupExperienceCleanup = null;
    }
    const summary = getGroupSummaryBySlug(slug);
    if (summary && isCurrentRoute(token)) {
      updateSEO(
        summary.seoTitle || summary.name,
        summary.seoDescription ||
          summary.shortDescription ||
          `Viagem em grupo WallTravel: ${summary.name}.`,
        summary.coverImageUrl,
      );
      await paintGroupDetail(summary, token);
    }

    const group = await resolveGroupBySlug(slug);
    if (!isCurrentRoute(token)) return;
    if (!group) {
      renderEmptyState(
        groupsView,
        "Grupo não encontrado",
        "Este grupo não está disponível no momento.",
      );
      handleHeaderScroll();
      return;
    }

    const seoTitle = group.seoTitle || group.name;
    const seoDesc =
      group.seoDescription ||
      group.shortDescription ||
      `Viagem em grupo WallTravel: ${group.name}.`;
    updateSEO(seoTitle, seoDesc, group.coverImageUrl);

    await paintGroupDetail(group, token);
    if (!isCurrentRoute(token)) return;
    trackStorefrontEvent("group_view", { groupSlug: group.slug, slug: group.slug });
    trackStorefrontEvent("viagem_view", { slug: group.slug });
  };

  // Helper to render beautiful error/empty views
  const renderEmptyState = (element, title, description) => {
    updateSEO("Erro 404 - Página Não Encontrada", description);
    element.innerHTML = `
      <div class="empty-state-view" style="padding-top: 150px; padding-bottom: 100px;">
        <h1 class="empty-state-title" style="font-size: 2.2rem; color: var(--color-accent); margin-bottom: 1rem;">${title}</h1>
        <p class="empty-state-desc" style="color: var(--color-text-muted); margin-bottom: 2.5rem; line-height: 1.6;">${description}</p>
        <a href="/vitrine" class="btn-primary">Ir para a Vitrine</a>
      </div>
    `;
  };

  // Run Router initial load
  handleRouting();

  // ==========================================================================
  // 6. INITIALIZE HERO COMPOSITION ON PAGE LOAD (Home only)
  // ==========================================================================
  if (slides.length > 0) {
    const path = window.location.pathname;
    if (path === '/' || path === '/index.html') {
      changeSlide(0); // sync initial slide from JSON immediately
    }
  }

  // ==========================================================================
  // 7. SMOOTH ANCHOR LINK NAVIGATION
  // ==========================================================================
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') {
        e.preventDefault();
        return;
      }

      const targetElement = document.querySelector(targetId);
      if (targetElement) {
        e.preventDefault();
        const headerHeight = header.offsetHeight;
        const extra = targetElement.closest('.i2-page') ? 24 : 0;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const targetPosition = targetElement.getBoundingClientRect().top + window.scrollY - headerHeight - extra;
        
        window.scrollTo({
          top: targetPosition,
          behavior: reduce ? 'auto' : 'smooth'
        });
      }
    });
  });

  // ==========================================================================
  // 8. SCROLL REVEAL EFFECT (FADE IN SECTIONS)
  // ==========================================================================
  revealFadeSections(document);

  // ==========================================================================
  // 9. FLOATING WHATSAPP BUTTON SCROLL EFFECT
  // ==========================================================================
  const whatsappFloat = document.getElementById('whatsapp-float');
  if (whatsappFloat) {
    const handleFloatScroll = () => {
      const mobile = window.matchMedia("(max-width: 768px)").matches;
      const band = Array.from(
        document.querySelectorAll(".hero, .wt-vitrine-mast, .group-hero, .category-hero-right"),
      ).find((el) => el.getClientRects().length > 0 && el.offsetHeight > 40);
      let threshold = 400;
      if (mobile && band) {
        const top = band.getBoundingClientRect().top + window.scrollY;
        threshold = top + band.offsetHeight - 8;
      }
      whatsappFloat.classList.toggle("visible", window.scrollY > threshold);
    };
    
    window.addEventListener('scroll', handleFloatScroll, { passive: true });
    handleFloatScroll();
  }
});
