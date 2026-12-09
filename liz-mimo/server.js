"use strict";

const crypto = require("crypto");
const path = require("path");
const express = require("express");
const QRCode = require("qrcode");

const PORT = Number(process.env.PORT) || 3847;
const PIX_KEY = (process.env.PIX_KEY || "").trim();
const SYNCPAY_CLIENT_ID = (process.env.SYNCPAY_CLIENT_ID || "").trim();
const SYNCPAY_CLIENT_SECRET = (process.env.SYNCPAY_CLIENT_SECRET || "").trim();
const LIZ_NAME = process.env.LIZ_DISPLAY_NAME || "Liz";
const CAMPAIGN_YEAR = process.env.CAMPAIGN_YEAR || "2027";
const SYNCPAY_BASE =
  process.env.SYNCPAY_API_BASE ||
  "https://api.syncpayments.com.br/api/partner/v1";
/** Canonical public origin for webhook callbacks — never from request Origin. */
const PUBLIC_BASE_URL = (
  process.env.PUBLIC_BASE_URL ||
  "https://liz-mimo.apps.grok.bot"
)
  .trim()
  .replace(/\/$/, "");

const STATUS_TTL_MS = 2 * 60 * 60 * 1000;
const CHECKOUT_WINDOW_MS = 60_000;
const CHECKOUT_MAX_PER_SOCKET = 6;
const CHECKOUT_MAX_GLOBAL = 20;
const MAX_PENDING_CHARGES = 40;

/** @type {{ token: string, expiresAtMs: number } | null} */
let cachedToken = null;

/** In-memory status for webhook → UI polling (no DB). */
const paymentStatus = new Map();
/** @type {Map<string, { count: number, resetAt: number }>} */
const checkoutHits = new Map();
/** @type {{ count: number, resetAt: number }} */
let globalCheckoutHits = { count: 0, resetAt: 0 };

const app = express();
app.disable("x-powered-by");
// Cursor/hosting sits one hop in front; req.ip then uses the trusted hop (not leftmost spoofable XFF).
app.set("trust proxy", 1);
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public"), { index: false }));

function hasSyncPay() {
  return Boolean(SYNCPAY_CLIENT_ID && SYNCPAY_CLIENT_SECRET);
}

function paymentMode() {
  if (hasSyncPay()) return "syncpay";
  if (PIX_KEY) return "pix";
  return "setup";
}

function formatBrl(amount) {
  return amount.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function webhookToken() {
  if (!SYNCPAY_CLIENT_SECRET) return "";
  return crypto
    .createHmac("sha256", SYNCPAY_CLIENT_SECRET)
    .update("liz-mimo-webhook-v1")
    .digest("hex")
    .slice(0, 32);
}

function timingSafeEqualString(a, b) {
  const left = Buffer.from(String(a || ""), "utf8");
  const right = Buffer.from(String(b || ""), "utf8");
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

/** Prefer Express req.ip with trust proxy=1 (trusted hop). Never use leftmost XFF raw. */
function socketKey(req) {
  return req.ip || req.socket?.remoteAddress || "unknown";
}

function countPendingCharges() {
  let n = 0;
  for (const row of paymentStatus.values()) {
    if (row?.status && row.status !== "completed") n += 1;
  }
  return n;
}

function allowCheckout(req) {
  const now = Date.now();
  if (globalCheckoutHits.resetAt <= now) {
    globalCheckoutHits = { count: 0, resetAt: now + CHECKOUT_WINDOW_MS };
  }
  globalCheckoutHits.count += 1;
  if (globalCheckoutHits.count > CHECKOUT_MAX_GLOBAL) return false;

  const key = socketKey(req);
  let entry = checkoutHits.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + CHECKOUT_WINDOW_MS };
    checkoutHits.set(key, entry);
  }
  entry.count += 1;
  if (entry.count > CHECKOUT_MAX_PER_SOCKET) return false;

  if (countPendingCharges() >= MAX_PENDING_CHARGES) return false;
  return true;
}

function pruneMaps() {
  const now = Date.now();
  for (const [id, row] of paymentStatus) {
    if (!row?.updatedAt || now - row.updatedAt > STATUS_TTL_MS) {
      paymentStatus.delete(id);
    }
  }
  for (const [ip, row] of checkoutHits) {
    if (!row?.resetAt || row.resetAt <= now) checkoutHits.delete(ip);
  }
}

async function pixQrDataUrl(pixPayload) {
  return QRCode.toDataURL(String(pixPayload || ""), {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 200,
    type: "image/png",
  });
}

setInterval(pruneMaps, 5 * 60 * 1000).unref?.();

async function getSyncPayToken() {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAtMs > now + 60_000) {
    return cachedToken.token;
  }

  const res = await fetch(`${SYNCPAY_BASE}/auth-token`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: SYNCPAY_CLIENT_ID,
      client_secret: SYNCPAY_CLIENT_SECRET,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    const msg = data.message || data.error || `auth HTTP ${res.status}`;
    const err = new Error(`syncpay_auth_failed: ${msg}`);
    err.status = res.status;
    err.payload = data;
    throw err;
  }

  const expiresInSec = Number(data.expires_in) || 3600;
  cachedToken = {
    token: data.access_token,
    expiresAtMs: now + expiresInSec * 1000,
  };
  return cachedToken.token;
}

async function createSyncPayCashIn({ amount, description, webhookUrl }) {
  const token = await getSyncPayToken();
  const body = { amount, description };
  if (webhookUrl) body.webhook_url = webhookUrl;

  const res = await fetch(`${SYNCPAY_BASE}/cash-in`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.pix_code || !data.identifier) {
    const msg =
      data.message ||
      data.error ||
      (data.action ? `${data.action}` : `cash-in HTTP ${res.status}`);
    const err = new Error(`syncpay_cashin_failed: ${msg}`);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

async function fetchSyncPayStatus(identifier) {
  const token = await getSyncPayToken();
  const apiRes = await fetch(`${SYNCPAY_BASE}/transaction/${identifier}`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await apiRes.json().catch(() => ({}));
  if (!apiRes.ok) {
    const err = new Error(`syncpay_status_failed: HTTP ${apiRes.status}`);
    err.status = apiRes.status;
    err.payload = data;
    throw err;
  }
  return data;
}

app.get("/api/config", (_req, res) => {
  const mode = paymentMode();
  res.json({
    mode,
    lizName: LIZ_NAME,
    campaignYear: CAMPAIGN_YEAR,
    hasSyncPay: hasSyncPay(),
    hasPix: Boolean(PIX_KEY),
    minAmount: mode === "syncpay" ? 1 : 0,
    sampleNotice:
      mode === "setup"
        ? "Modo demonstração: configure SYNCPAY_CLIENT_ID e SYNCPAY_CLIENT_SECRET (ou PIX_KEY) nos Secrets do app."
        : null,
  });
});

app.post("/api/checkout", async (req, res) => {
  try {
    if (!allowCheckout(req)) {
      return res.status(429).json({
        error: "Muitas tentativas. Espere um minuto e tente de novo.",
      });
    }

    const amountRaw = req.body?.amount;
    const amount = Number(
      String(amountRaw ?? "")
        .replace(",", ".")
        .replace(/[^\d.]/g, "")
    );
    const payerName = String(req.body?.name || "")
      .trim()
      .slice(0, 80);
    const message = String(req.body?.message || "")
      .trim()
      .slice(0, 280);

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        error: "Informe um valor válido em reais (ex.: 10 ou 25,50).",
      });
    }

    if (amount > 50000) {
      return res.status(400).json({
        error: "Valor acima do limite desta página. Tente um valor menor.",
      });
    }

    const mode = paymentMode();
    const rounded = Math.round(amount * 100) / 100;

    if (mode === "syncpay") {
      if (rounded < 1) {
        return res.status(400).json({
          error: "No SyncPay o valor mínimo da cobrança Pix é R$ 1,00.",
        });
      }

      const descriptionBits = [
        `Mimo aniversário ${LIZ_NAME} ${CAMPAIGN_YEAR}`,
      ];
      if (payerName) descriptionBits.push(`de ${payerName}`);
      if (message) descriptionBits.push(message);
      const description = descriptionBits.join(" — ").slice(0, 200);

      const token = webhookToken();
      const webhookUrl = token
        ? `${PUBLIC_BASE_URL}/api/webhooks/syncpay?token=${encodeURIComponent(
            token
          )}`
        : undefined;

      const result = await createSyncPayCashIn({
        amount: rounded,
        description,
        webhookUrl,
      });

      const pollToken = crypto.randomBytes(24).toString("hex");
      paymentStatus.set(result.identifier, {
        status: "pending",
        amount: rounded,
        pollToken,
        updatedAt: Date.now(),
      });

      const qrDataUrl = await pixQrDataUrl(result.pix_code);

      return res.json({
        mode: "syncpay",
        pixCode: result.pix_code,
        qrDataUrl,
        identifier: result.identifier,
        pollToken,
        amountFormatted: formatBrl(rounded),
        instructions:
          "Abra o app do seu banco, escolha Pix → Pix Copia e Cola, cole o código e confirme o pagamento.",
      });
    }

    if (mode === "pix") {
      const qrDataUrl = await pixQrDataUrl(PIX_KEY);
      return res.json({
        mode: "pix",
        pixKey: PIX_KEY,
        qrDataUrl,
        amountFormatted: formatBrl(rounded),
        instructions:
          "Abra o app do seu banco, escolha Pix → Transferir/Copiar e cola, cole a chave e confirme o valor.",
      });
    }

    return res.status(503).json({
      mode: "setup",
      error:
        "Pagamento ainda não configurado. O operador precisa adicionar SYNCPAY_CLIENT_ID e SYNCPAY_CLIENT_SECRET (ou PIX_KEY) nos Secrets do app.",
      amount: rounded,
    });
  } catch (err) {
    console.error("checkout_failed", err?.message || err);
    const action = err?.payload?.action;
    let error =
      "Não foi possível iniciar o pagamento. Tente de novo em instantes.";
    if (action === "wait_for_approval") {
      error =
        "Conta SyncPay ainda aguarda aprovação. Peça ao operador para liberar a conta no painel.";
    } else if (err?.payload?.action === "terms_acceptance_required") {
      error =
        "Termos da SyncPay ainda não foram aceitos no painel da conta.";
    } else if (err?.status === 401 || err?.status === 403) {
      error =
        "Credenciais SyncPay inválidas ou sem permissão. Verifique os Secrets.";
    }
    return res.status(502).json({ error });
  }
});

app.get("/api/status/:identifier", async (req, res) => {
  const identifier = String(req.params.identifier || "").slice(0, 80);
  const pollToken = String(req.query.t || "");
  if (!identifier) {
    return res.status(400).json({ error: "identifier obrigatório" });
  }

  const local = paymentStatus.get(identifier);
  if (
    !local ||
    !local.pollToken ||
    !timingSafeEqualString(pollToken, local.pollToken)
  ) {
    return res.status(404).json({ error: "cobrança não encontrada" });
  }

  if (local.status === "completed") {
    return res.json({ status: "completed" });
  }

  if (!hasSyncPay()) {
    return res.json({ status: local.status || "unknown" });
  }

  try {
    const data = await fetchSyncPayStatus(identifier);
    const status = String(
      data.status || data?.transaction?.status || local.status || "pending"
    ).toLowerCase();
    paymentStatus.set(identifier, {
      ...local,
      status,
      amount: local.amount,
      updatedAt: Date.now(),
    });
    return res.json({ status });
  } catch (err) {
    console.error("status_failed", err?.message || err);
    return res.json({ status: local.status || "pending" });
  }
});

app.post("/api/webhooks/syncpay", async (req, res) => {
  try {
    const expected = webhookToken();
    const provided = String(req.query.token || req.get("x-webhook-token") || "");
    if (!expected || !timingSafeEqualString(provided, expected)) {
      return res.status(401).json({ ok: false });
    }

    const body = req.body || {};
    const identifier = String(
      body.id ||
        body.identifier ||
        body.reference_id ||
        body?.data?.id ||
        body?.data?.identifier ||
        ""
    ).slice(0, 80);

    if (!identifier || !paymentStatus.has(identifier)) {
      // Do not let strangers seed the status map.
      return res.status(200).json({ ok: true });
    }

    let status = String(
      body.status || body?.data?.status || ""
    ).toLowerCase();

    // Never trust "completed" from the wire alone — confirm with SyncPay.
    if (status === "completed" && hasSyncPay()) {
      try {
        const data = await fetchSyncPayStatus(identifier);
        status = String(
          data.status || data?.transaction?.status || ""
        ).toLowerCase();
      } catch (err) {
        console.error("webhook_verify_failed", err?.message || err);
        return res.status(200).json({ ok: true });
      }
    }

    if (status) {
      const prev = paymentStatus.get(identifier) || {};
      paymentStatus.set(identifier, {
        status,
        amount: prev.amount ?? body.amount ?? body.final_amount,
        updatedAt: Date.now(),
      });
    }
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error("webhook_failed", err?.message || err);
    res.status(200).json({ ok: true });
  }
});

app.get(["/", "/index.html"], (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/sucesso.html", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "sucesso.html"));
});

app.get("/healthz", (_req, res) => {
  res.json({ ok: true, mode: paymentMode() });
});

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `liz-mimo listening on http://127.0.0.1:${PORT} mode=${paymentMode()}`
    );
  });
}

module.exports = app;
