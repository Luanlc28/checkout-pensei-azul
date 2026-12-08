import "server-only";
import crypto from "node:crypto";

/** Chamadas à API REST da Stripe (sem SDK). Corpo em x-www-form-urlencoded, como a Stripe espera. */
export async function stripeApi<T = StripePaymentIntent>(
  path: string,
  params?: Record<string, string>,
  opts: { method?: "GET" | "POST"; idempotencyKey?: string } = {},
): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY não configurado");
  const method = opts.method ?? (params ? "POST" : "GET");
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(opts.idempotencyKey ? { "Idempotency-Key": opts.idempotencyKey } : {}),
    },
    body: params ? new URLSearchParams(params).toString() : undefined,
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${data?.error?.message ?? "erro"}`);
  return data as T;
}

export type StripePaymentIntent = {
  id: string;
  object: "payment_intent";
  amount: number;
  currency: string;
  status: string;
  client_secret: string;
  metadata: Record<string, string>;
  payment_method_types: string[];
  last_payment_error?: { message?: string; code?: string } | null;
  latest_charge?: string | { refunded?: boolean; payment_method_details?: { type?: string } } | null;
};

/** Status do PaymentIntent -> status do pedido. */
export function orderStatusFromIntent(pi: StripePaymentIntent) {
  const charge = typeof pi.latest_charge === "object" ? pi.latest_charge : null;
  if (charge?.refunded) return "refunded" as const;
  switch (pi.status) {
    case "succeeded":
      return "paid" as const;
    case "canceled":
      return "cancelled" as const;
    default:
      return "pending_payment" as const;
  }
}

/** Confere o cabeçalho Stripe-Signature ("t=...,v1=...") com o segredo do webhook (whsec_...). */
export function verifyStripeSignature(rawBody: string, header: string | null, secret: string, toleranceSec = 300): boolean {
  if (!header) return false;
  let t = "";
  const v1: string[] = [];
  for (const part of header.split(",")) {
    const [k, v] = part.split("=");
    if (k === "t") t = v;
    if (k === "v1") v1.push(v);
  }
  if (!t || !v1.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > toleranceSec) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected);
  return v1.some((sig) => {
    const b = Buffer.from(sig);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}
