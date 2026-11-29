import { NextResponse, after } from "next/server";
import { syncOrderToCrm } from "@/lib/crm";
import { getKit, parseKit, PRODUCT_NAME, SKU } from "@/lib/kits";
import { packageForKit } from "@/lib/package";
import { createOrderSchema } from "@/lib/schemas";
import { quoteShipping } from "@/lib/melhorEnvio";
import { availableNotebooks } from "@/lib/stock";
import { db, ORDERS } from "@/lib/supabase";

/** Cria o pedido. Preço do kit e frete são recalculados aqui: o navegador só diz o que foi escolhido. */
export async function POST(req: Request) {
  const parsed = createOrderSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Confira os dados", issues: parsed.error.issues }, { status: 400 });
  }
  const { serviceId, customer, address } = parsed.data;
  const kit = getKit(parseKit(parsed.data.kit));

  try {
    const stock = await availableNotebooks();
    if (stock !== null && stock < kit.notebooks) {
      return NextResponse.json({ error: "Este kit esgotou. Escolha outro kit." }, { status: 409 });
    }

    const pkg = await packageForKit(kit.id);
    const options = await quoteShipping(address.cep, pkg, kit.totalCents);
    const shipping = options.find((o) => o.serviceId === serviceId);
    if (!shipping) return NextResponse.json({ error: "Opção de frete indisponível. Calcule de novo." }, { status: 409 });

    const totalCents = kit.totalCents + shipping.priceCents;
    const { data, error } = await db()
      .from(ORDERS)
      .insert({
        kit: kit.id,
        customer_name: customer.name,
        customer_email: customer.email,
        customer_cpf: customer.cpf,
        customer_phone: customer.phone,
        address,
        items: [
          { productId: SKU, name: PRODUCT_NAME, quantity: kit.notebooks, unitCents: kit.unitCents },
          { productId: "caneta-branca", name: "Caneta branca (brinde)", quantity: kit.pens, unitCents: 0 },
        ],
        subtotal_cents: kit.totalCents,
        shipping_cents: shipping.priceCents,
        total_cents: totalCents,
        shipping_service_id: shipping.serviceId,
        shipping_service_name: `${shipping.company} ${shipping.name}`.trim(),
        shipping_days: shipping.days,
        package: pkg,
        signature_path: parsed.data.signature?.trim() || null,
        utm_source: parsed.data.utm?.source || null,
        utm_medium: parsed.data.utm?.medium || null,
        utm_campaign: parsed.data.utm?.campaign || null,
        utm_content: parsed.data.utm?.content || null,
      })
      .select("id")
      .single();
    if (error) throw error;

    after(() => syncOrderToCrm(data.id));
    return NextResponse.json({ orderId: data.id, totalCents });
  } catch (e) {
    console.error("Erro ao criar pedido", e);
    return NextResponse.json({ error: "Não foi possível criar o pedido. Tente de novo." }, { status: 500 });
  }
}
