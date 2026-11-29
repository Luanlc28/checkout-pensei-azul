import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Cliente com service role: só roda no servidor. A tabela tem RLS sem políticas públicas. */
export function db(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY não configurados");
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}

export type OrderAddress = {
  cep: string;
  street: string;
  number: string;
  complement?: string;
  district: string;
  city: string;
  state: string;
};

export type OrderItem = { productId: string; name: string; quantity: number; unitCents: number };

export type Order = {
  id: string;
  created_at: string;
  status: "awaiting_payment" | "pending_payment" | "paid" | "cancelled" | "refunded";
  customer_name: string;
  customer_email: string;
  customer_cpf: string;
  customer_phone: string;
  address: OrderAddress;
  items: OrderItem[];
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  shipping_service_id: number;
  shipping_service_name: string;
  shipping_days: number | null;
  package: { heightCm: number; widthCm: number; lengthCm: number; weightKg: number };
  mp_payment_id: string | null;
  mp_status: string | null;
  mp_status_detail: string | null;
  payment_method: string | null;
  label_status: "none" | "processing" | "ready" | "error";
  label_paid: boolean;
  me_order_id: string | null;
  label_url: string | null;
  tracking_code: string | null;
  label_error: string | null;
  kit: number | null;
  stock_taken: boolean;
  stock_issue: boolean;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  crm_synced_status: string | null;
  crm_synced_at: string | null;
  crm_error: string | null;
  paid_at: string | null;
  signature_path: string | null;
  founder_number: number | null;
};

export const ORDERS = "pa_orders";
