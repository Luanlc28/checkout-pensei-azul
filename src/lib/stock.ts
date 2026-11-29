import "server-only";
import { SKU } from "@/lib/kits";
import { db, ORDERS, type Order } from "@/lib/supabase";
import { crmAvailableNotebooks, crmEnabled } from "@/lib/crm";

/** Cadernos disponíveis. null = estoque não cadastrado (sem controle). */
export async function availableNotebooks(): Promise<number | null> {
  if (crmEnabled()) {
    try {
      return await crmAvailableNotebooks();
    } catch (e) {
      // CRM fora do ar não trava a venda; a baixa no pagamento marca stock_issue se faltar.
      console.error("Erro ao ler estoque do CRM", e);
      return null;
    }
  }
  try {
    const { data, error } = await db().from("pa_inventory").select("available").eq("sku", SKU).maybeSingle();
    if (error) throw error;
    return data ? data.available : null;
  } catch (e) {
    console.error("Erro ao ler estoque", e);
    return null;
  }
}

/** Baixa o estoque uma única vez por pedido pago. Se faltar estoque, marca stock_issue para tratar manualmente. */
export async function takeStockForOrder(order: Order): Promise<void> {
  // Com o CRM ligado, quem baixa o estoque é o CRM ao receber o pedido pago.
  if (crmEnabled()) return;
  const { data: claimed } = await db()
    .from(ORDERS)
    .update({ stock_taken: true })
    .eq("id", order.id)
    .eq("stock_taken", false)
    .select("id")
    .maybeSingle();
  if (!claimed) return;

  const qty = order.items.filter((i) => i.productId === SKU).reduce((s, i) => s + i.quantity, 0);
  const { data: ok, error } = await db().rpc("pa_take_stock", { p_sku: SKU, p_qty: qty });
  if (error || ok !== true) {
    console.error("Estoque insuficiente ou erro ao baixar estoque", order.id, error);
    await db().from(ORDERS).update({ stock_issue: true }).eq("id", order.id);
  }
}
