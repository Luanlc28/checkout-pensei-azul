import { NextResponse } from "next/server";
import { z } from "zod";
import { stripeApi, type StripePaymentIntent } from "@/lib/stripe";
import { db, ORDERS, type Order } from "@/lib/supabase";
import { crmEnabled, crmReserveStock } from "@/lib/crm";
import { SKU } from "@/lib/kits";
import { availableNotebooks } from "@/lib/stock";

/** Validade do QR code Pix: 30 minutos. */
const PIX_EXPIRES_SECONDS = 30 * 60;

/** Dados do navegador para a API de Conversões do Meta (lidos no webhook). */
function metaMetadata(req: Request): Record<string, string> {
  const cookies = Object.fromEntries((req.headers.get("cookie") ?? "").split(/;\s*/).map((c) => { const i = c.indexOf("="); return [c.slice(0, i), c.slice(i + 1)]; }));
  const out: Record<string, string> = {};
  if (cookies._fbp) out["metadata[fbp]"] = cookies._fbp.slice(0, 200);
  if (cookies._fbc) out["metadata[fbc]"] = cookies._fbc.slice(0, 200);
  const ua = req.headers.get("user-agent");
  if (ua) out["metadata[ua]"] = ua.slice(0, 480);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (ip) out["metadata[ip]"] = ip.slice(0, 60);
  return out;
}

/** UTMs do pedido no metadata do PaymentIntent, lidas pela Utmify para atribuir a venda à campanha. */
function utmMetadata(order: Order): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const) {
    const v = order[k];
    if (v) out[`metadata[${k}]`] = v.slice(0, 200);
  }
  return out;
}

const bodySchema = z.object({ orderId: z.uuid() });

/**
 * Cria (ou reaproveita) o PaymentIntent da Stripe do pedido e devolve o client_secret
 * para o Payment Element. A confirmação de pagamento chega pelo webhook /api/webhooks/stripe.
 * Obs.: o id do PaymentIntent fica nas colunas mp_payment_id/mp_status (nomes antigos, mantidos para não migrar o banco).
 */
export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });

  const { data: order } = await db().from(ORDERS).select("*").eq("id", parsed.data.orderId).maybeSingle<Order>();
  if (!order) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
  if (order.status === "paid" || order.status === "refunded") {
    return NextResponse.json({ error: "Este pedido já foi pago" }, { status: 409 });
  }

  // Reserva o estoque no CRM antes de qualquer cobrança. 409 = esgotado: não inicia o pagamento.
  const notebooks = order.items.filter((i) => i.productId === SKU).reduce((s, i) => s + i.quantity, 0);
  if (!crmEnabled()) {
    // Sem CRM: confere o estoque local de novo antes de cobrar (pode ter acabado desde que o pedido foi criado).
    const stock = await availableNotebooks();
    if (stock !== null && stock < notebooks) {
      return NextResponse.json({ error: "Esgotado", soldOut: true }, { status: 409 });
    }
  } else {
    try {
      if (!(await crmReserveStock(order.id, notebooks))) {
        return NextResponse.json({ error: "Esgotado", soldOut: true }, { status: 409 });
      }
    } catch (e) {
      // CRM fora do ar não trava a venda (mesma regra do stock.get); a baixa no pagamento marca stock_issue se faltar.
      console.error("Erro ao reservar estoque no CRM", order.id, e);
    }
  }

  try {
    // Reaproveita o PaymentIntent se o cliente recarregou a página (evita cobranças duplicadas).
    if (order.mp_payment_id?.startsWith("pi_")) {
      const existing = await stripeApi(`payment_intents/${order.mp_payment_id}`);
      if (existing.amount === order.total_cents && !["succeeded", "canceled"].includes(existing.status)) {
        return NextResponse.json({ clientSecret: existing.client_secret });
      }
    }

    const pi = await stripeApi<StripePaymentIntent>(
      "payment_intents",
      {
        // Valor sempre vem do pedido salvo no banco, nunca do navegador.
        amount: String(order.total_cents),
        currency: "brl",
        "automatic_payment_methods[enabled]": "true", // Pix/cartão: ative no painel da Stripe
        description: `Pedido Pensei Azul ${order.id.slice(0, 8)}`,
        receipt_email: order.customer_email,
        "metadata[order_id]": order.id,
        ...metaMetadata(req),
        ...utmMetadata(order),
        "payment_method_options[pix][expires_after_seconds]": String(PIX_EXPIRES_SECONDS),
        statement_descriptor_suffix: (process.env.STRIPE_STATEMENT_SUFFIX || "PENSEIAZUL").slice(0, 22),
      },
      { idempotencyKey: `order-${order.id}-${order.total_cents}-${order.mp_payment_id ?? "new"}` },
    );

    await db()
      .from(ORDERS)
      .update({ mp_payment_id: pi.id, mp_status: pi.status, mp_status_detail: null })
      .eq("id", order.id);

    return NextResponse.json({ clientSecret: pi.client_secret });
  } catch (e) {
    console.error("Erro ao criar PaymentIntent", e);
    return NextResponse.json({ error: "Não foi possível iniciar o pagamento" }, { status: 502 });
  }
}
