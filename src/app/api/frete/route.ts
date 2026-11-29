import { NextResponse } from "next/server";
import { z } from "zod";
import { buildPackage, priceCart } from "@/lib/cart";
import { cartLinesSchema, cepSchema } from "@/lib/schemas";
import { quoteShipping } from "@/lib/melhorEnvio";

const bodySchema = z.object({ cep: cepSchema, items: cartLinesSchema });

export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "CEP ou carrinho inválido" }, { status: 400 });

  try {
    const cart = priceCart(parsed.data.items);
    const options = await quoteShipping(parsed.data.cep, buildPackage(cart.lines), cart.subtotalCents);
    return NextResponse.json({ options });
  } catch (e) {
    console.error("Erro ao cotar frete", e);
    return NextResponse.json({ error: "Não foi possível calcular o frete agora" }, { status: 502 });
  }
}
