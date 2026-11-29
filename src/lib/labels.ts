import "server-only";
import { db, ORDERS, type Order } from "@/lib/supabase";
import { addLabelToCart, payLabel, generateAndPrintLabel } from "@/lib/melhorEnvio";

/**
 * Compra e gera a etiqueta de um pedido pago. Seguro para chamar mais de uma vez:
 * só um processo consegue "pegar" o pedido (label_status none/error -> processing),
 * e cada passo já concluído (carrinho, pagamento) não é repetido.
 */
export async function createLabelForOrder(orderId: string): Promise<{ ok: boolean; error?: string }> {
  const { data: claimed, error: claimError } = await db()
    .from(ORDERS)
    .update({ label_status: "processing", label_error: null })
    .eq("id", orderId)
    .eq("status", "paid")
    .in("label_status", ["none", "error"])
    .select("*")
    .maybeSingle<Order>();

  if (claimError) return { ok: false, error: claimError.message };
  if (!claimed) return { ok: false, error: "Pedido não está pago ou etiqueta já está sendo gerada/pronta" };

  const order = claimed;
  try {
    let meOrderId = order.me_order_id;
    if (!meOrderId) {
      meOrderId = await addLabelToCart(order);
      await db().from(ORDERS).update({ me_order_id: meOrderId }).eq("id", order.id);
    }
    if (!order.label_paid) {
      await payLabel(meOrderId);
      await db().from(ORDERS).update({ label_paid: true }).eq("id", order.id);
    }
    const { url, tracking } = await generateAndPrintLabel(meOrderId);
    await db()
      .from(ORDERS)
      .update({ label_status: "ready", label_url: url, tracking_code: tracking })
      .eq("id", order.id);
    return { ok: true };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db().from(ORDERS).update({ label_status: "error", label_error: message.slice(0, 1000) }).eq("id", order.id);
    return { ok: false, error: message };
  }
}
