import "server-only";
import { db, ORDERS } from "@/lib/supabase";

export const FOUNDER_LIMIT = 50;

/** Vagas de Fundador ainda livres (null se não deu para consultar). */
export async function foundersLeft(): Promise<number | null> {
  try {
    const { count, error } = await db().from(ORDERS).select("id", { count: "exact", head: true }).not("founder_number", "is", null);
    if (error) throw error;
    return Math.max(0, FOUNDER_LIMIT - (count ?? 0));
  } catch (e) {
    console.error("Erro ao contar fundadores", e);
    return null;
  }
}

/** Dá o número de Fundador (#1–#50) a um pedido pago, na ordem de aprovação. */
export async function assignFounder(orderId: string): Promise<number | null> {
  const { data, error } = await db().rpc("pa_assign_founder", { p_order: orderId });
  if (error) {
    console.error("Erro ao numerar fundador", orderId, error);
    return null;
  }
  return (data as number | null) ?? null;
}
