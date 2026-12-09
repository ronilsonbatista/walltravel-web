# Liz mimo (valor livre) — SyncPay Pix

Página standalone de mimo de aniversário — valor livre, pt-BR, Pix via SyncPay.

Não faz parte do produto WallTravel.

## Fluxo

1. Fã escolhe o valor (SyncPay exige mínimo de plataforma **R$ 1,00**).
2. Servidor autentica com `SYNCPAY_CLIENT_ID` + `SYNCPAY_CLIENT_SECRET`.
3. `POST /cash-in` gera `pix_code` + `identifier`.
4. UI mostra QR + copia e cola; polling/webhook marca `completed` → `/sucesso.html`.

Fallback: se SyncPay não estiver configurado, `PIX_KEY` mostra chave manual.

## Local

```bash
npm install
npm start
# http://127.0.0.1:3847
```

## Secrets (Cursor publish)

- `SYNCPAY_CLIENT_ID`
- `SYNCPAY_CLIENT_SECRET`
- `PIX_KEY` (opcional)

Docs: https://docs.syncpayments.com.br/
