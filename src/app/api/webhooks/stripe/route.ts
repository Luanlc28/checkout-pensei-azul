import { NextResponse, after } from "next/server";
import { stripeApi, orderStatusFromIntent, verifyStripeSignature } from "@/lib/stripe";
import { createLabelForOrder } from "@/lib/labels";
import { takeStockForOrder } from "@/lib/stock";
import { crmReleaseStock, syncOrderToCrm } from "@/lib/crm";
import { db, ORDERS, type Order } from "@/lib/supabase";
import { sendCapiPurchase } from "@/lib/metaCapi";

/**
 * Webhook da Stripe. No painel: Desenvolvedores > Webhooks > endpoint
 * https://SEU-DOMINIO/api/webhooks/stripe com os eventos
 * payment_intent.succeeded, payment_intent.payment_failed, payment_intent.canceled, charge.refunded.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("STRIPE_WEBHOOK_SECRET não configurado");
    return NextResponse.json({ error: "webhook não configurado" }, { status: 500 });
  }
  if (!verifyStripeSignature(raw, req.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "assinatura inválida" }, { status: 400 });
  }

  const event = JSON.parse(raw) as { type: string; data: { object: { id: string; object: string; payment_intent?: string } } };
  const obj = event.data.object;
  const intentId = obj.object === "payment_intent" ? obj.id : obj.payment_intent;
  if (!intentId) return NextResponse.json({ ignored: true });

  // Nunca confia no corpo do aviso: busca o PaymentIntent direto na Stripe.
  let pi;
  try {
    pi = await stripeApi(`payment_intents/${intentId}?expand[]=latest_charge`);
  } catch (e) {
    console.error("Webhook Stripe: erro ao buscar PaymentIntent", intentId, e);
    return NextResponse.json({ error: "erro ao consultar pagamento" }, { status: 500 }); // Stripe tenta de novo
  }

  const orderId = pi.metadata?.order_id;
  if (!orderId) return NextResponse.json({ ignored: true });

  const { data: order } = await db().from(ORDERS).select("*").eq("id", orderId).maybeSingle<Order>();
  if (!order) return NextResponse.json({ ignored: true });

  if (pi.amount !== order.total_cents || pi.currency !== "brl") {
    console.error("Webhook Stripe: valor diferente do pedido", { orderId, intentId });
    return NextResponse.json({ error: "valor divergente" }, { status: 200 });
  }

  const failed = event.type === "payment_intent.payment_failed";
  const newStatus = orderStatusFromIntent(pi);
  const isCurrent = order.mp_payment_id === pi.id;
  // Não deixa um aviso antigo/de outra tentativa "despagar" um pedido já pago.
  const shouldUpdate = newStatus === "paid" || newStatus === "refunded" || (isCurrent && order.status !== "paid");

  if (shouldUpdate) {
    await db()
      .from(ORDERS)
      .update({
        status: newStatus,
        mp_payment_id: pi.id,
        mp_status: pi.status,
        mp_status_detail: failed ? (pi.last_payment_error?.message ?? "falhou") : null,
        payment_method: (typeof pi.latest_charge === "object" && pi.latest_charge?.payment_method_details?.type) || null,
      })
      .eq("id", order.id);
  }

  // Pedido cancelado ou Pix expirado (a Stripe avisa como payment_failed com esse código): devolve a reserva.
  const pixExpired = failed && pi.last_payment_error?.code === "payment_intent_payment_attempt_expired";
  const releaseReservation = isCurrent && order.status !== "paid" && (newStatus === "cancelled" || pixExpired);

  after(async () => {
    if (releaseReservation) await crmReleaseStock(order.id);
    if (shouldUpdate) await syncOrderToCrm(order.id);
    // Purchase no Meta só na primeira vez que o pedido vira pago.
    if (newStatus === "paid" && order.status !== "paid") await sendCapiPurchase(order, pi.metadata ?? {});
    if (newStatus === "paid") {
      await takeStockForOrder(order);
      await createLabelForOrder(order.id);
    }
  });

  return NextResponse.json({ ok: true });
}
