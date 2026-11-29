import "server-only";
import type { Package } from "@/lib/package";
import type { Order } from "@/lib/supabase";
import { onlyDigits } from "@/lib/format";

export type ShippingOption = {
  serviceId: number;
  name: string;
  company: string;
  priceCents: number;
  days: number | null;
};

const baseUrl = () =>
  process.env.MELHOR_ENVIO_ENV === "production"
    ? "https://melhorenvio.com.br/api/v2"
    : "https://sandbox.melhorenvio.com.br/api/v2";

export const shippingIsMocked = () => !process.env.MELHOR_ENVIO_TOKEN;

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Variável de ambiente ${name} não configurada`);
  return v;
}

async function me<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, {
    method: "POST",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${requireEnv("MELHOR_ENVIO_TOKEN")}`,
      // Exigido pelo Melhor Envio: "Nome da aplicação (email de contato)".
      "User-Agent": requireEnv("MELHOR_ENVIO_USER_AGENT"),
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Melhor Envio ${path} ${res.status}: ${text.slice(0, 500)}`);
  return JSON.parse(text) as T;
}

const toCents = (v: string | number) => Math.round(Number(v) * 100);

type MeQuote = {
  id: number;
  name: string;
  price?: string;
  custom_price?: string;
  delivery_time?: number;
  custom_delivery_time?: number;
  error?: string;
  company?: { name: string };
};

/** Cota o frete para o CEP do cliente. Sem token configurado, devolve valores de teste (só fora de produção). */
export async function quoteShipping(toCep: string, pkg: Package, insuranceCents: number): Promise<ShippingOption[]> {
  if (shippingIsMocked()) {
    // Em produção, o frete de teste só aparece com MODO_TESTE=true (para ver a loja antes das credenciais).
    if (process.env.VERCEL_ENV === "production" && process.env.MODO_TESTE !== "true") {
      throw new Error("MELHOR_ENVIO_TOKEN não configurado");
    }
    return [
      { serviceId: 1, name: "PAC (teste)", company: "Correios", priceCents: 2290, days: 8 },
      { serviceId: 2, name: "SEDEX (teste)", company: "Correios", priceCents: 3990, days: 3 },
    ];
  }

  const quotes = await me<MeQuote[]>("/me/shipment/calculate", {
    from: { postal_code: onlyDigits(requireEnv("SENDER_CEP")) },
    to: { postal_code: onlyDigits(toCep) },
    package: { height: pkg.heightCm, width: pkg.widthCm, length: pkg.lengthCm, weight: pkg.weightKg },
    options: { insurance_value: insuranceCents / 100, receipt: false, own_hand: false },
    services: process.env.MELHOR_ENVIO_SERVICES || "1,2",
  });

  return quotes
    .filter((q) => !q.error && (q.custom_price ?? q.price))
    .map((q) => ({
      serviceId: q.id,
      name: q.name,
      company: q.company?.name ?? "",
      priceCents: toCents(q.custom_price ?? q.price!),
      days: q.custom_delivery_time ?? q.delivery_time ?? null,
    }))
    .sort((a, b) => a.priceCents - b.priceCents);
}

function sender() {
  return {
    name: requireEnv("SENDER_NAME"),
    phone: onlyDigits(requireEnv("SENDER_PHONE")),
    email: requireEnv("SENDER_EMAIL"),
    // Use SENDER_DOCUMENT (CPF) ou SENDER_COMPANY_DOCUMENT (CNPJ).
    ...(process.env.SENDER_COMPANY_DOCUMENT
      ? { company_document: onlyDigits(process.env.SENDER_COMPANY_DOCUMENT) }
      : { document: onlyDigits(requireEnv("SENDER_DOCUMENT")) }),
    address: requireEnv("SENDER_ADDRESS"),
    number: requireEnv("SENDER_NUMBER"),
    complement: process.env.SENDER_COMPLEMENT ?? "",
    district: requireEnv("SENDER_DISTRICT"),
    city: requireEnv("SENDER_CITY"),
    state_abbr: requireEnv("SENDER_STATE"),
    postal_code: onlyDigits(requireEnv("SENDER_CEP")),
  };
}

/** Passo 1: coloca a etiqueta no carrinho do Melhor Envio. Devolve o id da etiqueta. */
export async function addLabelToCart(order: Order): Promise<string> {
  const a = order.address;
  const cart = await me<{ id: string }>("/me/cart", {
    service: order.shipping_service_id,
    from: sender(),
    to: {
      name: order.customer_name,
      phone: onlyDigits(order.customer_phone),
      email: order.customer_email,
      document: onlyDigits(order.customer_cpf),
      address: a.street,
      number: a.number,
      complement: a.complement ?? "",
      district: a.district,
      city: a.city,
      state_abbr: a.state,
      postal_code: onlyDigits(a.cep),
    },
    products: order.items.filter((i) => i.unitCents > 0).map((i) => ({ name: i.name, quantity: i.quantity, unitary_value: i.unitCents / 100 })),
    volumes: [
      {
        height: order.package.heightCm,
        width: order.package.widthCm,
        length: order.package.lengthCm,
        weight: order.package.weightKg,
      },
    ],
    options: {
      insurance_value: order.subtotal_cents / 100,
      receipt: false,
      own_hand: false,
      reverse: false,
      // true = envio com declaração de conteúdo (sem nota fiscal).
      non_commercial: process.env.MELHOR_ENVIO_NON_COMMERCIAL !== "false",
      platform: "Pensei Azul",
      tags: [{ tag: order.id }],
    },
  });
  return cart.id;
}

/** Passo 2: paga a etiqueta com o saldo da carteira do Melhor Envio. */
export async function payLabel(meOrderId: string): Promise<void> {
  await me("/me/shipment/checkout", { orders: [meOrderId] });
}

/** Passo 3: gera a etiqueta e devolve o link para imprimir. */
export async function generateAndPrintLabel(meOrderId: string): Promise<{ url: string; tracking: string | null }> {
  await me("/me/shipment/generate", { orders: [meOrderId] });
  const print = await me<{ url: string }>("/me/shipment/print", { mode: "public", orders: [meOrderId] });
  let tracking: string | null = null;
  try {
    const t = await me<Record<string, { tracking?: string | null }>>("/me/shipment/tracking", { orders: [meOrderId] });
    tracking = t[meOrderId]?.tracking ?? null;
  } catch {
    // Código de rastreio pode não estar disponível logo após gerar; não é erro.
  }
  return { url: print.url, tracking };
}
