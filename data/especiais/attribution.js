/**
 * Atribuição de campanha (Google Ads, tráfego pago) nas mensagens de WhatsApp.
 * O wa.me não recebe query de tracking, então os parâmetros utm viajam como uma
 * linha curta no fim da mensagem, que a equipe lê no atendimento.
 */

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
const MAX_VALUE = 60;

function clean(value) {
  return String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^\p{L}\p{N} _.:+\-/|%]/gu, "")
    .trim()
    .slice(0, MAX_VALUE);
}

/**
 * @param {Record<string, string | null | undefined>} utm
 * @returns {string} "" quando não há parâmetros utm
 */
export function formatUtmRef(utm) {
  if (!utm || typeof utm !== "object") return "";
  const parts = [];
  for (const key of UTM_KEYS) {
    const value = clean(utm[key]);
    if (value) parts.push(`${key}=${value}`);
  }
  return parts.length ? `(ref: ${parts.join(", ")})` : "";
}

/**
 * @param {string} message
 * @param {Record<string, string | null | undefined>} utm
 */
export function appendUtmRef(message, utm) {
  const ref = formatUtmRef(utm);
  const base = String(message ?? "").trim();
  if (!ref) return base;
  if (base.includes("(ref: utm_")) return base;
  return base ? `${base} ${ref}` : ref;
}
