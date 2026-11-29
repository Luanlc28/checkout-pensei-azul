import { revalidatePath } from "next/cache";
import { db, ORDERS, type Order } from "@/lib/supabase";
import { createLabelForOrder } from "@/lib/labels";
import { formatBRL } from "@/lib/format";
import { AdminSettings } from "@/components/AdminSettings";
import { crmEnabled, syncOrderToCrm } from "@/lib/crm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pedidos | Pensei Azul", robots: { index: false } };

async function retryLabel(formData: FormData) {
  "use server";
  const id = String(formData.get("orderId") ?? "");
  if (id) await createLabelForOrder(id);
  revalidatePath("/admin");
}

async function resendToCrm(formData: FormData) {
  "use server";
  const id = String(formData.get("orderId") ?? "");
  if (id) await syncOrderToCrm(id);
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

  if (error) return <p className="text-[#ff9aa7]">Erro ao carregar pedidos: {error.message}</p>;

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-10">
      <h1 className="font-display mb-6 text-2xl font-semibold">Painel · PenseiAzul</h1>
      <AdminSettings />
      <h2 className="font-display mb-4 text-lg font-semibold">Pedidos</h2>
      <div className="overflow-x-auto rounded-[15px] border border-white/12 bg-panel">
        <table className="w-full text-left text-sm">
          <thead className="bg-card text-[#aab2c6]">
            <tr>
              <th className="p-3">Fundador</th>
              <th className="p-3">Data</th>
              <th className="p-3">Cliente</th>
              <th className="p-3">Itens</th>
              <th className="p-3">Total</th>
              <th className="p-3">Status</th>
              <th className="p-3">Envio</th>
              <th className="p-3">Etiqueta</th>
              {crmEnabled() && <th className="p-3">CRM</th>}
            </tr>
          </thead>
          <tbody>
            {orders!.map((o) => (
              <tr key={o.id} className="border-t border-line align-top">
                <td className="p-3">
                  {o.founder_number ? <strong className="font-display text-lg">#{o.founder_number}</strong> : <span className="text-[#8a91ad]">—</span>}
                  {o.signature_path && (
                    <div className="mt-1">
                      <svg viewBox="0 0 600 220" className="h-10 w-28 rounded bg-electric">
                        <path d={o.signature_path} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <a
                        className="text-[11px] text-accent-soft underline"
                        download={`assinatura-${o.founder_number ? `fundador-${o.founder_number}` : o.id.slice(0, 8)}.svg`}
                        href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(
                          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 220"><path d="${o.signature_path}" fill="none" stroke="#000" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
                        )}`}
                      >
                        Baixar SVG
                      </a>
                    </div>
                  )}
                </td>
                <td className="p-3 whitespace-nowrap">{new Date(o.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
                <td className="p-3">
                  {o.customer_name}
                  <span className="block text-[#8a91ad]">{o.address.city}/{o.address.state}</span>
                </td>
                <td className="p-3">{o.kit ? `Kit ${o.kit}: ` : ""}{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</td>
                <td className="p-3 whitespace-nowrap">{formatBRL(o.total_cents)}</td>
                <td className="p-3">{statusLabel[o.status]}{o.payment_method ? ` (${o.payment_method})` : ""}{o.stock_issue && <span className="mt-1 block text-xs text-[#ff9aa7]">Sem estoque: verificar/estornar</span>}</td>
                <td className="p-3">
                  {o.shipping_service_name}
                  {o.tracking_code && <span className="block text-[#8a91ad]">{o.tracking_code}</span>}
                </td>
                <td className="p-3">
                  {o.label_status === "ready" && o.label_url && (
                    <a href={o.label_url} target="_blank" rel="noreferrer" className="font-medium text-accent-soft underline">Imprimir</a>
                  )}
                  {o.label_status === "processing" && <span>Gerando…</span>}
                  {o.status === "paid" && (o.label_status === "none" || o.label_status === "error") && (
                    <form action={retryLabel}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <button className="pressable rounded bg-electric px-3 py-1 text-white">Gerar etiqueta</button>
                      {o.label_error && <span className="mt-1 block max-w-xs text-xs text-[#ff9aa7]">{o.label_error}</span>}
                    </form>
                  )}
                </td>
                {crmEnabled() && (
                  <td className="p-3">
                    {o.crm_error ? (
                      <form action={resendToCrm}>
                        <input type="hidden" name="orderId" value={o.id} />
                        <span className="mb-1 block max-w-[180px] text-xs text-[#ff9aa7]">Falhou</span>
                        <button className="pressable rounded bg-electric px-3 py-1 text-white">Reenviar</button>
                      </form>
                    ) : o.crm_synced_status ? (
                      <span className="text-xs text-[#8a91ad]">Enviado ({o.crm_synced_status})</span>
                    ) : (
                      <span className="text-xs text-[#8a91ad]">—</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {orders!.length === 0 && (
              <tr><td colSpan={9} className="p-6 text-center text-[#8a91ad]">Nenhum pedido ainda.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
