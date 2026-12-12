import { NextResponse } from "next/server";
import { z } from "zod";
import { getKit, MAX_NOTEBOOKS, parseKit } from "@/lib/kits";
import { packageForKit } from "@/lib/package";
import { cepSchema } from "@/lib/schemas";
import { quoteShipping } from "@/lib/melhorEnvio";

const bodySchema = z.object({ cep: cepSchema, kit: z.number().int().min(1).max(MAX_NOTEBOOKS) });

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
    // CEP que não existe na base dos Correios: avisa o cliente em vez de pedir para tentar de novo.
    if (e instanceof Error && / 422: /.test(e.message) && /postal_code|cep/i.test(e.message)) {
      return NextResponse.json({ error: "CEP não encontrado nos Correios. Confira o número e tente de novo." }, { status: 400 });
    }
    return NextResponse.json({ error: "Não foi possível calcular o frete agora. Tente de novo em instantes." }, { status: 502 });
  }
}
