/**
 * Registro das curadorias "Especiais WallTravel".
 * Rota estável por destino: /especiais/:slug (ex.: /especiais/africa).
 * Para adicionar Turquia ou Europa: criar data/especiais/<slug>.js e registrar aqui.
 */

import { AFRICA_ESPECIAL } from "./africa.js";

export const ESPECIAIS_BASE_PATH = "/especiais";

export const ESPECIAIS = Object.freeze({
  africa: AFRICA_ESPECIAL,
});

/** @returns {string | null} slug do especial ou null quando o path não é /especiais/:slug */
export function parseEspecialSlug(pathname) {
  const match = String(pathname || "").match(/^\/especiais\/([^/]+)\/?$/);
  if (!match) return null;
  let slug = match[1];
  try {
    slug = decodeURIComponent(slug);
  } catch {
    return null;
  }
  return Object.prototype.hasOwnProperty.call(ESPECIAIS, slug) ? slug : null;
}

export function getEspecialByPath(pathname) {
  const slug = parseEspecialSlug(pathname);
  return slug ? ESPECIAIS[slug] : null;
}

export function getEspecialBySlug(slug) {
  return Object.prototype.hasOwnProperty.call(ESPECIAIS, slug) ? ESPECIAIS[slug] : null;
}

/** Páginas publicadas: as únicas que entram no sitemap. */
export function listEspecialPaths(registry = ESPECIAIS) {
  return Object.values(registry)
    .filter((c) => c.publicado)
    .map((c) => c.path);
}

export function isEspecialIndexable(config) {
  return Boolean(config?.publicado);
}
