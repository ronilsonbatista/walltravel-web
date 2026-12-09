"use strict";

const path = require("path");
const express = require("express");

const PORT = Number(process.env.PORT) || 3847;
const PIX_KEY = (process.env.PIX_KEY || "").trim();
const SYNCPAY_CLIENT_ID = (process.env.SYNCPAY_CLIENT_ID || "").trim();
const SYNCPAY_CLIENT_SECRET = (process.env.SYNCPAY_CLIENT_SECRET || "").trim();
const LIZ_NAME = process.env.LIZ_DISPLAY_NAME || "Liz";
const CAMPAIGN_YEAR = process.env.CAMPAIGN_YEAR || "2027";
const SYNCPAY_BASE =
  process.env.SYNCPAY_API_BASE ||
  "https://api.syncpayments.com.br/api/partner/v1";

/** @type {{ token: string, expiresAtMs: number } | null} */
let cachedToken = null;

/** In-memory status for webhook → UI polling (no DB). */
const paymentStatus = new Map();

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));
app.use(express.static(path.join(__dirname, "public"), { index: false }));

function publicBaseUrl(req) {
  // Prefer Origin / Referer for absolute links shown to users; never trust
  // Host alone for browser-facing redirects when behind Cursor hosting.
  const origin = req.get("origin");
  if (origin && /^https?:\/\//i.test(origin)) return origin.replace(/\/$/, "");
  const proto = req.get("x-forwarded-proto") || req.protocol || "https";
  const host = req.get("x-forwarded-host") || req.get("host");
  return `${proto}://${host}`;
}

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

async function createSyncPayCashIn({
  amount,
  description,
  webhookUrl,
  client,
}) {
  const token = await getSyncPayToken();
  const body = {
    amount,
    description,
  };
  if (webhookUrl) body.webhook_url = webhookUrl;
  if (client) body.client = client;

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

app.get("/api/config", (_req, res) => {
  const mode = paymentMode();
  res.json({
    mode,
    lizName: LIZ_NAME,
    campaignYear: CAMPAIGN_YEAR,
    hasSyncPay: hasSyncPay(),
    hasPix: Boolean(PIX_KEY),
    // SyncPay platform minimum for cash-in (docs: 1.00 BRL).
    minAmount: mode === "syncpay" ? 1 : 0,
    sampleNotice:
      mode === "setup"
        ? "Modo demonstração: configure SYNCPAY_CLIENT_ID e SYNCPAY_CLIENT_SECRET (ou PIX_KEY) nos Secrets do app."
        : null,
  });
});

app.post("/api/checkout", async (req, res) => {
  try {
    const amountRaw = req.body?.amount;
    const amount = Number(
      String(amountRaw ?? "")
        .replace(",", ".")
        .replace(/[^\d.]/g, "")
    );
    const payerName = String(req.body?.name || "")
      .trim()
      .slice(0, 80);
    const payerEmail = String(req.body?.email || "")
      .trim()
      .toLowerCase()
      .slice(0, 120);
    const payerDocument = String(req.body?.document || "")
      .replace(/\D/g, "")
      .slice(0, 14);
    const payerPhone = String(req.body?.phone || "")
      .replace(/\D/g, "")
      .slice(0, 11);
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
      // SyncPay cash-in minimum is R$1.00 (platform rule).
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

      /** @type {{ name: string, email: string, document?: string, phone?: string } | null} */
      let client = null;
      if (payerName && payerEmail) {
        client = { name: payerName, email: payerEmail };
        if (payerDocument) client.document = payerDocument;
        if (payerPhone.length >= 10) client.phone = payerPhone;
      }

      const base = publicBaseUrl(req);
      const webhookUrl = `${base}/api/webhooks/syncpay`;

      const result = await createSyncPayCashIn({
        amount: rounded,
        description,
        webhookUrl,
        client,
      });

      paymentStatus.set(result.identifier, {
        status: "pending",
        amount: rounded,
        updatedAt: Date.now(),
      });

      return res.json({
        mode: "syncpay",
        pixCode: result.pix_code,
        identifier: result.identifier,
        amount: rounded,
        amountFormatted: formatBrl(rounded),
        instructions:
          "Abra o app do seu banco, escolha Pix → Pix Copia e Cola, cole o código e confirme o pagamento.",
      });
    }

    if (mode === "pix") {
      return res.json({
        mode: "pix",
        pixKey: PIX_KEY,
        amount: rounded,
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
    console.error("checkout_failed", err?.message || err, err?.payload || "");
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
  if (!identifier) {
    return res.status(400).json({ error: "identifier obrigatório" });
  }

  const local = paymentStatus.get(identifier);
  if (local?.status === "completed") {
    return res.json({ identifier, status: "completed", amount: local.amount });
  }

  if (!hasSyncPay()) {
    return res.json({
      identifier,
      status: local?.status || "unknown",
      amount: local?.amount,
    });
  }

  try {
    const token = await getSyncPayToken();
    const apiRes = await fetch(`${SYNCPAY_BASE}/transaction/${identifier}`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await apiRes.json().catch(() => ({}));
    const status =
      data.status || data?.transaction?.status || local?.status || "pending";
    if (status === "completed") {
      paymentStatus.set(identifier, {
        status: "completed",
        amount: local?.amount ?? data.amount,
        updatedAt: Date.now(),
      });
    }
    return res.json({
      identifier,
      status,
      amount: local?.amount ?? data.amount,
    });
  } catch (err) {
    console.error("status_failed", err?.message || err);
    return res.json({
      identifier,
      status: local?.status || "pending",
      amount: local?.amount,
    });
  }
});

app.post("/api/webhooks/syncpay", (req, res) => {
  try {
    const body = req.body || {};
    const identifier =
      body.id ||
      body.identifier ||
      body.reference_id ||
      body?.data?.id ||
      body?.data?.identifier;
    const status = String(
      body.status || body?.data?.status || ""
    ).toLowerCase();

    if (identifier && status) {
      const prev = paymentStatus.get(identifier) || {};
      paymentStatus.set(String(identifier), {
        status,
        amount: prev.amount ?? body.amount ?? body.final_amount,
        updatedAt: Date.now(),
      });
    }
    // Always acknowledge so SyncPay does not retry aggressively.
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
