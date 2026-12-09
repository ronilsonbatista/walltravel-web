"use strict";

const path = require("path");
const express = require("express");
const { MercadoPagoConfig, Preference } = require("mercadopago");

const PORT = Number(process.env.PORT) || 3847;
const PIX_KEY = (process.env.PIX_KEY || "").trim();
const MP_TOKEN = (process.env.MERCADOPAGO_ACCESS_TOKEN || "").trim();
const LIZ_NAME = process.env.LIZ_DISPLAY_NAME || "Liz";
const CAMPAIGN_YEAR = process.env.CAMPAIGN_YEAR || "2027";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public"), { index: false }));

function publicBaseUrl(req) {
  const proto = req.get("x-forwarded-proto") || req.protocol || "https";
  const host = req.get("x-forwarded-host") || req.get("host");
  return `${proto}://${host}`;
}

function paymentMode() {
  if (MP_TOKEN) return "mercadopago";
  if (PIX_KEY) return "pix";
  return "setup";
}

app.get("/api/config", (_req, res) => {
  const mode = paymentMode();
  res.json({
    mode,
    lizName: LIZ_NAME,
    campaignYear: CAMPAIGN_YEAR,
    // Pix key is meant to be shared with payers; only expose when configured.
    pixKey: mode === "pix" || mode === "mercadopago" ? PIX_KEY || null : null,
    hasMercadoPago: Boolean(MP_TOKEN),
    hasPix: Boolean(PIX_KEY),
    sampleNotice:
      mode === "setup"
        ? "Modo demonstração: configure PIX_KEY ou MERCADOPAGO_ACCESS_TOKEN nos Secrets do app."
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
    const message = String(req.body?.message || "")
      .trim()
      .slice(0, 280);

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        error: "Informe um valor válido em reais (ex.: 10 ou 25,50).",
      });
    }

    // Soft cap to limit accidental / abusive charges while staying open-amount.
    if (amount > 50000) {
      return res.status(400).json({
        error: "Valor acima do limite desta página. Tente um valor menor.",
      });
    }

    const mode = paymentMode();
    const base = publicBaseUrl(req);
    const successUrl = `${base}/sucesso.html`;
    const homeUrl = `${base}/`;

    if (mode === "mercadopago") {
      const client = new MercadoPagoConfig({ accessToken: MP_TOKEN });
      const preference = new Preference(client);
      const titleBits = [`Mimo de aniversário — ${LIZ_NAME}`];
      if (payerName) titleBits.push(`de ${payerName}`);

      const result = await preference.create({
        body: {
          items: [
            {
              id: "liz-mimo",
              title: titleBits.join(" "),
              description: message || `Mimo aniversário ${LIZ_NAME} ${CAMPAIGN_YEAR}`,
              quantity: 1,
              currency_id: "BRL",
              unit_price: Math.round(amount * 100) / 100,
            },
          ],
          statement_descriptor: "MIMO LIZ",
          external_reference: [
            "liz-mimo",
            CAMPAIGN_YEAR,
            payerName || "anon",
            Date.now(),
          ]
            .join("|")
            .slice(0, 256),
          metadata: {
            campaign: "liz-2027",
            payer_name: payerName || null,
            message: message || null,
          },
          back_urls: {
            success: successUrl,
            failure: homeUrl,
            pending: successUrl,
          },
          auto_return: "approved",
          payment_methods: {
            // Prefer Pix when available in the account; others remain as fallback.
            default_payment_method_id: "pix",
          },
        },
      });

      const initPoint =
        result.init_point || result.sandbox_init_point || null;
      if (!initPoint) {
        return res.status(502).json({
          error: "Mercado Pago não retornou link de pagamento. Verifique o token.",
        });
      }

      return res.json({
        mode: "mercadopago",
        checkoutUrl: initPoint,
        amount,
      });
    }

    if (mode === "pix") {
      return res.json({
        mode: "pix",
        pixKey: PIX_KEY,
        amount,
        amountFormatted: amount.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        }),
        instructions:
          "Abra o app do seu banco, escolha Pix → Transferir/Copiar e cola, cole a chave e confirme o valor.",
      });
    }

    return res.status(503).json({
      mode: "setup",
      error:
        "Pagamento ainda não configurado. O operador precisa adicionar PIX_KEY ou MERCADOPAGO_ACCESS_TOKEN nos Secrets do app.",
      amount,
    });
  } catch (err) {
    console.error("checkout_failed", err?.message || err);
    return res.status(500).json({
      error: "Não foi possível iniciar o pagamento. Tente de novo em instantes.",
    });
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

app.listen(PORT, "0.0.0.0", () => {
  console.log(`liz-mimo listening on http://127.0.0.1:${PORT} mode=${paymentMode()}`);
});
