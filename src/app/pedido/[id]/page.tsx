import { notFound } from "next/navigation";
import { db, ORDERS, type Order } from "@/lib/supabase";
import { formatBRL } from "@/lib/format";
import { KitProvider } from "@/components/KitProvider";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { parseKit } from "@/lib/kits";
import { PurchasePixel } from "@/components/PurchasePixel";

export const dynamic = "force-dynamic";

/** Grupo de WhatsApp dos compradores (pós-venda). */
const COMMUNITY_URL = "https://chat.whatsapp.com/DNCtVVarkRU1d90Tdu39LJ";
export const metadata = { title: "Seu pedido | Pensei Azul", robots: { index: false } };

const statusText: Record<Order["status"], string> = {
  awaiting_payment: "Aguardando pagamento",
  pending_payment: "Pagamento em processamento",
  paid: "Pagamento aprovado! Seu PenseiAzul está garantido.",
  cancelled: "Pagamento não aprovado",
  refunded: "Pagamento estornado",
};

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { data: order } = await db()
    .from(ORDERS)
    .select("id,kit,status,items,subtotal_cents,shipping_cents,total_cents,shipping_service_name,shipping_days,mp_payment_id,tracking_code")
    .eq("id", id)
    .maybeSingle<Order>();
  if (!order) notFound();

  return (
    <KitProvider initialKit={parseKit(order.kit)}>
    <SiteHeader />
    {order.status === "paid" && <PurchasePixel orderId={order.id} totalCents={order.total_cents} notebooks={order.kit ?? 1} />}
    <main className="mx-auto max-w-xl space-y-5 px-[17px] py-10">
      <div className="rounded-[15px] border border-white/12 bg-panel p-5">
        <p className="text-[10px] tracking-[3px] text-[#bdc8f5]">Pedido {order.id.slice(0, 8).toUpperCase()}</p>
        <h1 className="mt-1 text-xl font-bold">{statusText[order.status]}</h1>
        {order.tracking_code && <p className="mt-2 text-sm">Código de rastreio: <strong>{order.tracking_code}</strong></p>}
      </div>

      {order.status === "paid" && (
        <div className="rounded-[15px] border border-[#0738fa]/60 bg-[#021EE4] p-5 text-white">
          <p className="font-[Caveat,cursive] text-[28px] font-semibold leading-none">Obrigado por garantir o seu PenseiAzul na pré-venda. 💙</p>
          <p className="mt-3 text-sm leading-relaxed text-white/90">
            No lançamento, em 11/01, você recebe o rastreio do seu pedido por WhatsApp e e-mail. A entrega leva até 5 dias a
            partir daí. Até lá, é só esperar que a gente te avisa.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-white/90">Enquanto isso, acompanha os bastidores na nossa comunidade:</p>
          <a
            href={COMMUNITY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 block w-full rounded-[10px] bg-white px-4 py-3.5 text-center text-sm font-extrabold tracking-[1.5px] text-[#021EE4] transition hover:brightness-95"
          >
            ENTRAR NA COMUNIDADE NO WHATSAPP
          </a>
          <p className="mt-4 text-sm leading-relaxed text-white/90">Bem-vindo à PenseiAzul. Caderno nunca precisou ser branco.</p>
        </div>
      )}

      {(order.status === "pending_payment" || order.status === "awaiting_payment") && (
        <>
          {/* Recarrega até o webhook da Stripe confirmar o pagamento. */}
          <meta httpEquiv="refresh" content="6" />
          <p className="rounded-[15px] border border-white/12 bg-panel p-4 text-xs text-sub">
            Assim que a Stripe confirmar o pagamento, esta página atualiza sozinha.
          </p>
        </>
      )}

      <div className="rounded-[15px] border border-white/12 bg-panel p-5 text-sm">
        <ul className="space-y-1">
          {order.items.map((i) => (
            <li key={i.productId} className="flex justify-between">
              <span>{i.quantity}× {i.name}</span>
              <span>{i.unitCents ? formatBRL(i.unitCents * i.quantity) : "incluída"}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-line pt-3">
          <div className="flex justify-between"><dt>Frete ({order.shipping_service_name})</dt><dd>{formatBRL(order.shipping_cents)}</dd></div>
          <div className="flex justify-between font-bold"><dt>Total</dt><dd>{formatBRL(order.total_cents)}</dd></div>
        </dl>
      </div>
    </main>
    <SiteFooter />
    </KitProvider>
  );
}
