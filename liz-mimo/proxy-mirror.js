"use strict";

/**
 * Temporary Brazil-friendly mirror: proxies to the published Cursor app
 * (which already has SyncPay secrets) so fans can open a trycloudflare URL
 * if apps.grok.bot fails inside in-app browsers.
 */
const http = require("http");
const https = require("https");
const { URL } = require("url");

const PORT = Number(process.env.MIRROR_PORT) || 3850;
const TARGET_HOST = process.env.MIRROR_TARGET_HOST || "liz-mimo.apps.grok.bot";

const server = http.createServer((req, res) => {
  const incoming = new URL(req.url || "/", `http://${TARGET_HOST}`);
  const headers = { ...req.headers, host: TARGET_HOST };
  delete headers["accept-encoding"]; // simplify piping

  const upstream = https.request(
    {
      hostname: TARGET_HOST,
      path: incoming.pathname + incoming.search,
      method: req.method,
      headers,
    },
    (pr) => {
      const outHeaders = { ...pr.headers };
      // Avoid leaking framing restrictions that break some in-app browsers.
      delete outHeaders["x-frame-options"];
      delete outHeaders["content-security-policy"];
      res.writeHead(pr.statusCode || 502, outHeaders);
      pr.pipe(res);
    }
  );

  upstream.on("error", (err) => {
    console.error("mirror_upstream_error", err.message);
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
    }
    res.end("Mirror temporário indisponível. Tente https://liz-mimo.apps.grok.bot");
  });

  req.pipe(upstream);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`liz-mimo mirror proxy on http://127.0.0.1:${PORT} -> https://${TARGET_HOST}`);
});
