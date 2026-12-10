import { NextResponse } from "next/server";
import { db, ORDERS } from "@/lib/supabase";

/**
 * Compras pagas de verdade nas últimas 6 horas, para o aviso "Fulano acabou de garantir o kit 3".
 * Só o primeiro nome sai daqui: nada de sobrenome, cidade, e-mail ou id do pedido.
 */
export async function GET() {
  try {
    const since = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
    const { data, error } = await db()
      .from(ORDERS)
      .select("customer_name,kit,paid_at")
      .eq("status", "paid")
      .gte("paid_at", since)
      .order("paid_at", { ascending: false })
      .limit(10);
    if (error) throw error;
    const purchases = (data ?? []).map((o) => {
      const first = (o.customer_name ?? "").trim().split(/\s+/)[0] ?? "";
      const name = first ? first.charAt(0).toUpperCase() + first.slice(1).toLowerCase() : "Alguém";
      return { name: name.slice(0, 20), kit: o.kit ?? 1, at: o.paid_at as string };
    });
    return NextResponse.json({ purchases }, { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=40" } });
  } catch (e) {
    console.error("Erro ao listar compras recentes", e);
    return NextResponse.json({ purchases: [] });
  }
}
