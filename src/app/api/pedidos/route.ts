import { NextResponse } from "next/server";
import { buildPackage, priceCart } from "@/lib/cart";
import { createOrderSchema } from "@/lib/schemas";
import { quoteShipping } from "@/lib/melhorEnvio";
import { db, ORDERS } from "@/lib/supabase";

/** Cria o pedido. Preço e frete são recalculados aqui: o navegador só informa o que foi escolhido. */
export async function POST(req: Request) {
  const parsed = createOrderSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos", issues: parsed.error.issues }, { status: 400 });
  }
  const { items, serviceId, customer, address } = parsed.data;

  try {
    const cart = priceCart(items);
    const pkg = buildPackage(cart.lines);
    const options = await quoteShipping(address.cep, pkg, cart.subtotalCents);
    const shipping = options.find((o) => o.serviceId === serviceId);
    if (!shipping) return NextResponse.json({ error: "Opção de frete indisponível. Calcule de novo." }, { status: 409 });

    const totalCents = cart.subtotalCents + shipping.priceCents;
    const { data, error } = await db()
      .from(ORDERS)
      .insert({
        customer_name: customer.name,
        customer_email: customer.email,
        customer_cpf: customer.cpf,
        customer_phone: customer.phone,
        address,
        items: cart.lines.map((l) => ({
          productId: l.product.id,
          name: l.product.name,
          quantity: l.quantity,
          unitCents: l.product.priceCents,
        })),
        subtotal_cents: cart.subtotalCents,
        shipping_cents: shipping.priceCents,
        total_cents: totalCents,
        shipping_service_id: shipping.serviceId,
        shipping_service_name: `${shipping.company} ${shipping.name}`.trim(),
        shipping_days: shipping.days,
        package: pkg,
      })
      .select("id")
      .single();
    if (error) throw error;

    return NextResponse.json({ orderId: data.id, totalCents });
  } catch (e) {
    console.error("Erro ao criar pedido", e);
    return NextResponse.json({ error: "Não foi possível criar o pedido" }, { status: 500 });
  }
}
