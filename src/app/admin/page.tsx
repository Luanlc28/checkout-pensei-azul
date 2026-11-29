import { revalidatePath } from "next/cache";
import { db, ORDERS, type Order } from "@/lib/supabase";
import { createLabelForOrder } from "@/lib/labels";
import { formatBRL } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pedidos | Pensei Azul", robots: { index: false } };

async function retryLabel(formData: FormData) {
  "use server";
  const id = String(formData.get("orderId") ?? "");
  if (id) await createLabelForOrder(id);
  revalidatePath("/admin");
}

const statusLabel: Record<Order["status"], string> = {
  awaiting_payment: "Aguardando",
  pending_payment: "Processando",
  paid: "Pago",
  cancelled: "Cancelado",
  refunded: "Estornado",
};

export default async function AdminPage() {
  const { data: orders, error } = await db()
    .from(ORDERS)
    .select("*")
    .neq("status", "awaiting_payment")
    .order("created_at", { ascending: false })
    .limit(200)
    .returns<Order[]>();

  if (error) return <p className="text-red-700">Erro ao carregar pedidos: {error.message}</p>;

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Pedidos</h1>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="p-3">Data</th>
              <th className="p-3">Cliente</th>
              <th className="p-3">Itens</th>
              <th className="p-3">Total</th>
              <th className="p-3">Status</th>
              <th className="p-3">Envio</th>
              <th className="p-3">Etiqueta</th>
            </tr>
          </thead>
          <tbody>
            {orders!.map((o) => (
              <tr key={o.id} className="border-t align-top">
                <td className="p-3 whitespace-nowrap">{new Date(o.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
                <td className="p-3">
                  {o.customer_name}
                  <span className="block text-slate-500">{o.address.city}/{o.address.state}</span>
                </td>
                <td className="p-3">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</td>
                <td className="p-3 whitespace-nowrap">{formatBRL(o.total_cents)}</td>
                <td className="p-3">{statusLabel[o.status]}{o.payment_method ? ` (${o.payment_method})` : ""}</td>
                <td className="p-3">
                  {o.shipping_service_name}
                  {o.tracking_code && <span className="block text-slate-500">{o.tracking_code}</span>}
                </td>
                <td className="p-3">
                  {o.label_status === "ready" && o.label_url && (
                    <a href={o.label_url} target="_blank" rel="noreferrer" className="font-medium text-brand underline">Imprimir</a>
                  )}
                  {o.label_status === "processing" && <span>Gerando…</span>}
                  {o.status === "paid" && (o.label_status === "none" || o.label_status === "error") && (
                    <form action={retryLabel}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <button className="rounded bg-brand px-3 py-1 text-white">Gerar etiqueta</button>
                      {o.label_error && <span className="mt-1 block max-w-xs text-xs text-red-700">{o.label_error}</span>}
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {orders!.length === 0 && (
              <tr><td colSpan={7} className="p-6 text-center text-slate-500">Nenhum pedido ainda.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
