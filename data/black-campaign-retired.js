/** Retired Black Wall Travel public routes (/black). Offer cards still use catalog:black off the normal vitrine. */

export const BWT_SESSION_KEY = "wt_black_campaign";

export function isRetiredBlackPublicPath(path) {
  const raw = String(path || "").split("?")[0].split("#")[0];
  const norm = raw.endsWith("/") && raw !== "/" ? raw.slice(0, -1) : raw;
  return (
    norm === "/black" ||
    norm === "/black-wall-travel" ||
    norm.startsWith("/black/") ||
    norm.startsWith("/black-wall-travel/")
  );
}

export function clearBlackCampaignSession() {
  try {
    sessionStorage.removeItem(BWT_SESSION_KEY);
  } catch {
    /* ignore */
  }
}