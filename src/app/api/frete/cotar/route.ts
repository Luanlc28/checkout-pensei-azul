import { NextResponse } from "next/server";
import { z } from "zod";
import { getKit, parseKit } from "@/lib/kits";
import { packageForKit } from "@/lib/package";
import { cepSchema } from "@/lib/schemas";
import { quoteShipping } from "@/lib/melhorEnvio";

const bodySchema = z.object({ cep: cepSchema, kit: z.union([z.literal(1), z.literal(2), z.literal(3)]) });

/** Cota o frete no Melhor Envio. O token fica só no servidor. */
export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Digite um CEP válido com 8 números." }, { status: 400 });

  const kitId = parseKit(parsed.data.kit);
  try {
    const options = await quoteShipping(parsed.data.cep, await packageForKit(kitId), getKit(kitId).totalCents);
    return NextResponse.json({ options });
  } catch (e) {
    console.error("Erro ao cotar frete", e);
    return NextResponse.json({ error: "Não foi possível calcular o frete agora. Tente de novo em instantes." }, { status: 502 });
  }
}
