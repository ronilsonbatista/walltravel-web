import vitrineData from "./vitrine.json";
import {
  fetchPublicCategories,
  fetchPublicProducts,
  fetchPublicProductBySlug,
  isBlackExclusivePackage,
  mapCategory,
  mapProduct,
  sortPackagesByCadastro,
  getPlatformApiBase,
} from "./platform-api.js";
import { trackStorefrontEvent } from "./storefront-events.js";

/** @type {"platform" | "empty"} */
let source = "empty";
/** @type {string | null} */
let hydrateError = null;

/** Categories/packages — CMS is source of truth after Phase 18 migration. */
let categories = [];
let packages = [];
const detailCache = new Map();

function categoryHasInventory(cat) {
  const count = cat.packageCount ?? cat.experienceCount ?? 0;
  return count > 0;
}

function useEmptyStorefront(reason) {
  source = "empty";
  hydrateError = reason;
  packages = [];
  categories = [];
  trackStorefrontEvent("storefront_api_fallback", { reason });
}

/**
 * Hydrate storefront from Platform Public API.
 * After CMS migration: do NOT fall back to data/vitrine.json packages at runtime.
 * Hero / honeymoon institutional blocks remain local (below).
 */
export async function hydrateStorefront(options = {}) {
  hydrateError = null;
  detailCache.clear();

  if (!getPlatformApiBase()) {
    useEmptyStorefront("config_missing");
    return { source, error: hydrateError };
  }

  const prefetchSlug =
    typeof options.prefetchSlug === "string" && options.prefetchSlug
      ? options.prefetchSlug
      : null;

  try {
    const listPromise = Promise.all([
      fetchPublicCategories(),
      fetchPublicProducts(),
    ]);
    const detailPromise = prefetchSlug
      ? fetchPublicProductBySlug(prefetchSlug).catch(() => null)
      : null;

    const [apiCats, apiProducts] = await listPromise;
    categories = apiCats.map(mapCategory).filter(categoryHasInventory);
    // Ordem de cadastro: mais recente primeiro (API + client contract).
    packages = sortPackagesByCadastro(apiProducts.map(mapProduct));
    source = "platform";
    hydrateError = null;
    trackStorefrontEvent("storefront_api_ok", {
      categories: categories.length,
      products: packages.length,
    });

    if (detailPromise && prefetchSlug) {
      const detail = await detailPromise;
      if (detail) {
        const mapped = mapProduct(detail);
        detailCache.set(prefetchSlug, mapped);
        const idx = packages.findIndex((p) => p.slug === prefetchSlug);
        if (idx >= 0) packages[idx] = { ...packages[idx], ...mapped };
        else packages.push(mapped);
        packages = sortPackagesByCadastro(packages);
      }
    }

    return { source, error: null };
  } catch (e) {
    useEmptyStorefront(e?.code || e?.message || "fetch_failed");
    return { source, error: hydrateError };
  }
}

export function getStorefrontSource() {
  return source === "platform" ? "platform" : "local";
}

export function getStorefrontHydrateError() {
  return hydrateError;
}

// Categories (only populated categories)
export const getCategories = () => categories.filter(categoryHasInventory);
export const getFeaturedCategories = () => categories.filter((c) => c.featured);
export const getCategoryBySlug = (slug) =>
  categories.find((c) => c.slug === slug);

// Packages / experiences
export const getPackages = () => packages;
/** Normal vitrine. catalog:black offer cards stay excluded until republish to the vitrine. */
export const getVitrinePackages = () => packages.filter((pkg) => !isBlackExclusivePackage(pkg));
export const getPackagesByCategory = (categorySlug) => {
  return getVitrinePackages().filter(
    (p) =>
      p.categorySlug === categorySlug ||
      (categorySlug === "lua-de-mel" &&
        (p.tags || []).map((t) => String(t).toLowerCase()).includes("lua-de-mel")),
  );
};

export const getPackageBySlug = (slug) => packages.find((p) => p.slug === slug);

export const getFeaturedPackages = () => getVitrinePackages().filter((p) => p.featured);

/** Prefer cached list; fetch detail from API when on platform source. */
export async function resolvePackageBySlug(slug) {
  if (detailCache.has(slug)) return detailCache.get(slug);
  const listed = getPackageBySlug(slug);
  if (source !== "platform") return listed || null;
  try {
    const detail = mapProduct(await fetchPublicProductBySlug(slug));
    detailCache.set(slug, detail);
    const idx = packages.findIndex((p) => p.slug === slug);
    if (idx >= 0) packages[idx] = { ...packages[idx], ...detail };
    else packages.push(detail);
    return detail;
  } catch {
    return listed || null;
  }
}

// Hero / honeymoon remain local (institutional home content ownership = web)
// Note: packages/categories are NOT read from vitrine.json at runtime.
export const getHeroSlides = () => vitrineData.heroSlides;
export const getHeroSlideById = (id) =>
  vitrineData.heroSlides.find((s) => s.id === id);
export const getOrderedHeroSlides = () =>
  [...vitrineData.heroSlides].sort((a, b) => a.order - b.order);

export const getHoneymoonSection = () => vitrineData.homeSections.honeymoon;
export const getHoneymoonPackages = () =>
  getVitrinePackages().filter((p) =>
    (p.tags || []).map((t) => String(t).toLowerCase()).includes("lua-de-mel"),
  );
export const getPackagesByTag = (tag) => {
  const t = String(tag).toLowerCase();
  return getVitrinePackages().filter((p) =>
    (p.tags || []).map((x) => String(x).toLowerCase()).includes(t),
  );
};
