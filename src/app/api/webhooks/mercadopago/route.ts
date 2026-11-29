import { NextResponse, after } from "next/server";
import { paymentClient, orderStatusFromPayment, verifyWebhookSignature } from "@/lib/mercadoPago";
import { createLabelForOrder } from "@/lib/labels";
import { takeStockForOrder } from "@/lib/stock";
import { syncOrderToCrm } from "@/lib/crm";
import { assignFounder } from "@/lib/founders";
import { db, ORDERS, type Order } from "@/lib/supabase";

/**
 * Webhook do Mercado Pago: chamado pelo Mercado Pago quando um pagamento muda de status.
 * Configure a URL https://SEU-DOMINIO/api/webhooks/mercadopago no painel (evento "Pagamentos").
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { type?: string; data?: { id?: string | number } };
  const type = body.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
  const dataId = String(url.searchParams.get("data.id") ?? body.data?.id ?? url.searchParams.get("id") ?? "");

  if (type !== "payment" || !dataId) return NextResponse.json({ ignored: true });

  const secret = process.env.MP_WEBHOOK_SECRET;
  if (secret) {
    const valid = verifyWebhookSignature({
      signature: req.headers.get("x-signature"),
      requestId: req.headers.get("x-request-id"),
      dataId,
      secret,
    });
    if (!valid) return NextResponse.json({ error: "assinatura inválida" }, { status: 401 });
  } else {
    console.warn("MP_WEBHOOK_SECRET não configurado: assinatura do webhook não verificada");
  }

  // Nunca confia no corpo do aviso: busca o pagamento direto no Mercado Pago.
  let payment;
  try {
    payment = await paymentClient().get({ id: dataId });
  } catch (e) {
    console.error("Webhook: erro ao buscar pagamento", dataId, e);
    return NextResponse.json({ error: "erro ao consultar pagamento" }, { status: 500 }); // MP tenta de novo
  }

  const orderId = payment.external_reference;
  if (!orderId) return NextResponse.json({ ignored: true });

  const { data: order } = await db().from(ORDERS).select("*").eq("id", orderId).maybeSingle<Order>();
  if (!order) return NextResponse.json({ ignored: true });

  if (Math.round((payment.transaction_amount ?? 0) * 100) !== order.total_cents) {
    console.error("Webhook: valor do pagamento diferente do pedido", { orderId, paymentId: payment.id });
    return NextResponse.json({ error: "valor divergente" }, { status: 200 });
  }

  const newStatus = orderStatusFromPayment(payment.status);
  const isCurrentPayment = order.mp_payment_id === String(payment.id);
  // Não deixa um aviso antigo/de outra tentativa "despagar" um pedido já pago.
  const shouldUpdate = newStatus === "paid" || newStatus === "refunded" || (isCurrentPayment && order.status !== "paid");

  if (shouldUpdate) {
    await db()
      .from(ORDERS)
      .update({
        status: newStatus,
        mp_payment_id: String(payment.id),
        mp_status: payment.status,
        mp_status_detail: payment.status_detail,
        payment_method: payment.payment_method_id,
      })
      .eq("id", order.id);
  }

  after(async () => {
    if (newStatus === "paid") await assignFounder(order.id);
    if (shouldUpdate) await syncOrderToCrm(order.id);
    if (newStatus === "paid") {
      await takeStockForOrder(order);
      await createLabelForOrder(order.id);
    }
  });

  return NextResponse.json({ ok: true });
}
