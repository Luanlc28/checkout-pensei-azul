import "server-only";
import crypto from "node:crypto";
import { db, ORDERS, type Order } from "@/lib/supabase";

/**
 * Integração com o CRM PenseiAzul (Lovable): rota /api/public/checkout-sync, assinada com HMAC.
 * Assinatura = hex(HMAC-SHA256(CRM_SYNC_SECRET, `${timestamp}.${corpo}`)).
 */
/**
 * PAUSADO (10/12): o Lovable está fora do alcance e a senha do CRM não confere (401).
 * Enquanto isso, estoque, reserva e baixa ficam no banco da loja (pa_inventory, 300 cadernos)
 * e os pedidos pagos ficam guardados em pa_orders para enviar ao CRM depois.
 * Para religar: troque para false, corrija CRM_SYNC_SECRET/CHECKOUT_SYNC_SECRET e reenvie os pedidos pelo /admin.
 */
const CRM_PAUSED = false;
export const crmEnabled = () => !CRM_PAUSED && !!process.env.CRM_SYNC_URL && !!process.env.CRM_SYNC_SECRET;

export class CrmError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function crmCall<T>(payload: unknown): Promise<T> {
  const body = JSON.stringify(payload);
  const ts = Math.floor(Date.now() / 1000).toString();
  const signature = crypto.createHmac("sha256", process.env.CRM_SYNC_SECRET!).update(`${ts}.${body}`).digest("hex");
  const res = await fetch(process.env.CRM_SYNC_URL!, {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Checkout-Timestamp": ts, "X-Checkout-Signature": signature },
    body,
    signal: AbortSignal.timeout(8000),
  });
  const text = await res.text();
  if (!res.ok) throw new CrmError(res.status, `CRM ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text) as T;
}

/** Teste da conexão (página /admin/crm): chama o CRM mesmo com a integração pausada. Nunca lança erro. */
export async function crmCheck(): Promise<{ ok: boolean; stock?: number | null; waitlist?: number | null; error?: string }> {
  if (!process.env.CRM_SYNC_URL || !process.env.CRM_SYNC_SECRET) return { ok: false, error: "CRM_SYNC_URL ou CRM_SYNC_SECRET não configurados na Vercel" };
  try {
    const s = await crmCall<{ available: number | null }>({ type: "stock.get" });
    const w = await crmCall<{ count: number | null }>({ type: "waitlist.count" });
    return { ok: true, stock: s.available, waitlist: w.count };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Cadernos disponíveis segundo o CRM (null = item sem cadastro). */
export async function crmAvailableNotebooks(): Promise<number | null> {
  const r = await crmCall<{ available: number | null }>({ type: "stock.get" });
  return r.available;
}

let waitlistCache: { at: number; value: number | null } | null = null;

/** Pessoas na lista de espera (CRM, tipo `waitlist.count`). null se o CRM não responder. Guarda 60 s. */
export async function crmWaitlistCount(): Promise<number | null> {
  if (!crmEnabled()) return null;
  if (waitlistCache && Date.now() - waitlistCache.at < 60_000) return waitlistCache.value;
  let value: number | null = null;
  try {
    const r = await crmCall<{ count: number | null }>({ type: "waitlist.count" });
    value = typeof r.count === "number" && r.count > 0 ? r.count : null;
  } catch (e) {
    console.error("Erro ao ler a lista de espera do CRM", e instanceof Error ? e.message : e);
  }
  waitlistCache = { at: Date.now(), value };
  return value;
}

/**
 * Reserva cadernos para o pedido antes de criar a cobrança.
 * false = CRM respondeu 409 (esgotado). Outros erros são lançados para quem chamou decidir.
 */
export async function crmReserveStock(orderId: string, notebooks: number): Promise<boolean> {
  try {
    await crmCall({ type: "stock.reserve", order_id: orderId, notebooks });
    return true;
  } catch (e) {
    if (e instanceof CrmError && e.status === 409) return false;
    throw e;
  }
}

/** Devolve a reserva do pedido (cancelado ou Pix expirado). Nunca lança erro. */
export async function crmReleaseStock(orderId: string): Promise<void> {
  if (!crmEnabled()) return;
  try {
    await crmCall({ type: "stock.release", order_id: orderId });
  } catch (e) {
    console.error("Falha ao liberar reserva no CRM", orderId, e instanceof Error ? e.message : e);
  }
}

const CRM_STATUS: Record<Order["status"], "pendente" | "pago" | "cancelado" | "estornado"> = {
  awaiting_payment: "pendente",
  pending_payment: "pendente",
  paid: "pago",
  cancelled: "cancelado",
  refunded: "estornado",
};

/**
 * Envia o estado atual do pedido ao CRM. Idempotente: o CRM não duplica nada se chamado de novo.
 * Nunca lança erro: falhas ficam registradas em crm_error para reenviar pelo /admin.
 */
export async function syncOrderToCrm(orderId: string): Promise<void> {
  if (!crmEnabled()) return;
  const { data: order } = await db().from(ORDERS).select("*").eq("id", orderId).maybeSingle<Order>();
  if (!order) return;
  const status = CRM_STATUS[order.status];
  try {
    const r = await crmCall<{ ok: boolean; first_payment: boolean; stock_ok: boolean | null }>({
      type: "order.upsert",
      order: {
        id: order.id,
        status,
        total: order.total_cents / 100,
        subtotal: order.subtotal_cents / 100,
        shipping: order.shipping_cents / 100,
        discount: 0,
        kit: Math.min(order.kit ?? 1, 3), // CRM só conhece kits 1-3; cadernos avulsos entram em notebooks
        notebooks: order.items.filter((i) => i.productId === "caderno-001").reduce((s, i) => s + i.quantity, 0),
        pens: order.items.filter((i) => i.productId.startsWith("caneta-")).reduce((s, i) => s + i.quantity, 0),
        payment_method: order.payment_method,
        created_at: order.created_at,
        paid_at: order.paid_at,
        region: order.address?.state ?? null,
        country: "BR",
        utm_source: order.utm_source,
        utm_medium: order.utm_medium,
        utm_campaign: order.utm_campaign,
        utm_content: order.utm_content,
        whatsapp: order.customer_phone,
      },
    });
    await db()
      .from(ORDERS)
      .update({
        crm_synced_status: status,
        crm_synced_at: new Date().toISOString(),
        crm_error: null,
        ...(r.first_payment && r.stock_ok === false ? { stock_issue: true } : {}),
      })
      .eq("id", order.id);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("Falha ao enviar pedido ao CRM", order.id, message);
    await db().from(ORDERS).update({ crm_error: message.slice(0, 500) }).eq("id", order.id);
  }
}
