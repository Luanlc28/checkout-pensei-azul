import { createHash } from "node:crypto";
import { META_PIXEL_ID } from "@/lib/metaPixel";
import type { Order } from "@/lib/supabase";

const sha = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex");

/**
 * Purchase pela API de Conversões do Meta (servidor), chamado pelo webhook da Stripe.
 * event_id = id do pedido, igual ao do navegador, para o Meta deduplicar.
 * Sem META_CAPI_TOKEN na Vercel, não faz nada.
 */
export async function sendCapiPurchase(order: Order, meta: Record<string, string | undefined> = {}) {
  const token = process.env.META_CAPI_TOKEN;
  if (!token) return;
  const phone = order.customer_phone.replace(/\D/g, "");
  const [fn, ...rest] = order.customer_name.trim().split(/\s+/);
  const user_data: Record<string, unknown> = {
    em: [sha(order.customer_email)],
    ph: [sha(phone.startsWith("55") ? phone : `55${phone}`)],
    fn: [sha(fn ?? "")],
    ln: rest.length ? [sha(rest[rest.length - 1])] : undefined,
    ct: [sha(order.address.city.replace(/\s+/g, ""))],
    st: [sha(order.address.state)],
    zp: [sha(order.address.cep)],
    country: [sha("br")],
    external_id: [sha(order.id)],
    fbp: meta.fbp || undefined,
    fbc: meta.fbc || undefined,
    client_user_agent: meta.ua || undefined,
    client_ip_address: meta.ip || undefined,
  };
  const notebooks = order.kit ?? undefined;
  const body = {
    data: [{
      event_name: "Purchase",
      event_time: Math.floor(Date.now() / 1000),
      event_id: order.id,
      action_source: "website",
      event_source_url: `https://www.penseiazul.com.br/pedido/${order.id}`,
      user_data,
      custom_data: { value: order.total_cents / 100, currency: "BRL", content_type: "product", num_items: notebooks, order_id: order.id },
    }],
  };
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) console.error("Meta CAPI: erro", res.status, await res.text());
  } catch (e) {
    console.error("Meta CAPI: falha", e);
  }
}
