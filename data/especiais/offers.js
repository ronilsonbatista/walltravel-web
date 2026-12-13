/**
 * Ofertas das curadorias "Especiais WallTravel".
 * Os dados vêm sempre da vitrine (Platform Public API). Nenhum preço é escrito
 * à mão: se o slug não estiver publicado, o planejamento simplesmente não aparece.
 */

const CURRENCY_SYMBOL = { BRL: "R$", USD: "US$", EUR: "€" };

const UNIT_LABEL = {
  PER_PERSON: "por pessoa",
  PER_COUPLE: "por casal",
};

/**
 * Mantém a ordem da lista de slugs (ordem editorial) e ignora duplicados
 * e slugs ausentes.
 * @param {string[]} slugs
 * @param {Array<object>} packages itens já mapeados por mapProduct
 */
export function selectEspecialOffers(slugs, packages) {
  const bySlug = new Map();
  for (const pkg of Array.isArray(packages) ? packages : []) {
    if (pkg?.slug && !bySlug.has(pkg.slug)) bySlug.set(pkg.slug, pkg);
  }
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(slugs) ? slugs : []) {
    const slug = String(raw || "").trim();
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const pkg = bySlug.get(slug);
    if (pkg) out.push(pkg);
  }
  return out;
}

/**
 * Mesmo valor e mesma formatação do card da vitrine, com a unidade explícita.
 * @returns {{ symbol: string, amount: string, unit: string, raw: number } | null}
 */
export function formatEspecialPrice(pkg) {
  const raw = Number(pkg?.priceFrom);
  if (pkg?.priceFrom == null || pkg?.priceFrom === "" || !Number.isFinite(raw) || raw <= 0) {
    return null;
  }
  return {
    symbol: CURRENCY_SYMBOL[pkg.currency] || "€",
    amount: raw.toLocaleString("pt-BR"),
    unit: UNIT_LABEL[pkg.priceUnit] || "",
    raw,
  };
}
