# STOREFRONT_INTEGRATION — walltravel-web × Platform Public API (Phase 13)

## Contract

| Item | Value |
|---|---|
| Env | `WALLTRAVEL_PLATFORM_API_URL` (also `VITE_WALLTRAVEL_PLATFORM_API_URL`) |
| Production API host | `https://admin.walltravel.com.br` (same Platform host as the admin panel; set in Vercel env) |
| API | `GET /api/public/storefront`, `/categories`, `/:slug` |
| Product list order | `price_from ASC` (menor investimento primeiro; sem preço por último). Empate: ordem de cadastro (`created_at DESC`, depois slug). Ordenação na API e reaplicada no front (`sortPackagesByPrice`). CMS `sort_order` does not drive the public vitrine. |
| Ownership | Catalog = Platform; home hero/honeymoon copy = Web (local JSON) |
| Fallback | On API failure / missing env → local `data/vitrine.json` + sticky notice |
| Routes | `/vitrine`, `/vitrine/:category`, `/viagens/:slug` (+ `/pacote/:slug` alias) |
| OG / social | Bot User-Agents rewrite to `/api/og-meta` (Edge) with absolute `og:image` from Platform covers; see project doc `og-image-por-rota` |
| Events | `data/storefront-events.js` — Phase 14 hooks only (`walltravel:storefront`) |

## Local

```bash
# Platform on :3000
cd ~/.walltravel/platform && npm run dev:local

# Web on :5173
cp .env.example .env.local
npm run dev
```

Open http://127.0.0.1:5173/vitrine and http://127.0.0.1:5173/viagens/lencois-maranhenses

## Out of scope

Analytics dashboard, Mercado Pago, client login, Meta, WhatsApp API, Maya, Phase 14 ingestion.
