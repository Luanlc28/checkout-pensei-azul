import "server-only";
import crypto from "node:crypto";
import { MercadoPagoConfig, Payment } from "mercadopago";

export function paymentClient(): Payment {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) throw new Error("MP_ACCESS_TOKEN não configurado");
  return new Payment(new MercadoPagoConfig({ accessToken, options: { timeout: 10000 } }));
}

/** Status do Mercado Pago -> status do pedido. */
export function orderStatusFromPayment(mpStatus: string | undefined) {
  switch (mpStatus) {
    case "approved":
      return "paid" as const;
    case "rejected":
    case "cancelled":
      return "cancelled" as const;
    case "refunded":
    case "charged_back":
      return "refunded" as const;
    default:
      return "pending_payment" as const;
  }
}

/**
 * Confere a assinatura x-signature enviada pelo Mercado Pago.
 * Manifesto: "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
 */
export function verifyWebhookSignature(params: {
  signature: string | null;
  requestId: string | null;
  dataId: string;
  secret: string;
}): boolean {
  if (!params.signature) return false;
  const parts = Object.fromEntries(
    params.signature.split(",").map((p) => {
      const [k, ...v] = p.trim().split("=");
      return [k, v.join("=")];
    }),
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;
  const id = /^[a-z0-9]+$/i.test(params.dataId) ? params.dataId.toLowerCase() : params.dataId;
  let manifest = `id:${id};`;
  if (params.requestId) manifest += `request-id:${params.requestId};`;
  manifest += `ts:${ts};`;
  const expected = crypto.createHmac("sha256", params.secret).update(manifest).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(v1);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
