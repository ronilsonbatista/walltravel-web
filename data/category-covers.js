/**
 * Capas fixas das categorias da vitrine (home + /vitrine + OG).
 *
 * A API pública devolve `coverImageUrl` da categoria ou, quando a categoria não
 * tem capa própria, a capa do pacote mais recente dela — por isso a imagem
 * mudava a cada pacote publicado. Para as categorias abaixo a capa vem sempre
 * deste mapa, independente do que a API devolver.
 *
 * Arquivos em public/images/vitrine/categorias/. Créditos das imagens novas:
 * - turquia: Nevit Dilmen, Wikimedia Commons (CC BY-SA 3.0)
 * - africa: Ninaras, Wikimedia Commons (CC BY 4.0)
 * - australia: Benh, Wikimedia Commons (CC BY-SA 4.0)
 */

/** Paris à noite — capa editorial da categoria Europa (home + /vitrine). */
export const EUROPA_PARIS_NIGHT_COVER_URL =
  "https://www.walltravel.com.br/images/vitrine/europa-paris-noite.jpg";

const dir = "/images/vitrine/categorias";

export const FIXED_CATEGORY_COVERS = Object.freeze({
  nacionais: `${dir}/nacionais.webp`,
  europa: EUROPA_PARIS_NIGHT_COVER_URL,
  turquia: `${dir}/turquia.webp`,
  africa: `${dir}/africa.webp`,
  "america-do-sul": `${dir}/america-do-sul.webp`,
  caribe: `${dir}/caribe.webp`,
  "estados-unidos": `${dir}/estados-unidos.webp`,
  maldivas: `${dir}/maldivas.webp`,
  asia: `${dir}/asia.webp`,
  australia: `${dir}/australia.webp`,
});

/**
 * Capa da categoria: a fixa do slug quando existir; senão a que a API mandou
 * (categorias ainda sem capa fixa, ex.: nordeste, lua-de-mel).
 */
export function resolveCategoryCover(slug, apiCoverUrl) {
  const fixed = FIXED_CATEGORY_COVERS[slug];
  if (fixed) return fixed;
  const url = typeof apiCoverUrl === "string" ? apiCoverUrl.trim() : "";
  return url || null;
}
