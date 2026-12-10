import "server-only";
import { cookies } from "next/headers";
import { DROP_OPENS_AT, DROP_TOTAL, dropStarted } from "@/lib/drop";
import { earlyAccessToken, EARLY_COOKIE } from "@/lib/earlyAccess";

export type DropState = { open: boolean; soldOut: boolean; opensAt: string; total: number };

/**
 * A venda está aberta? Antes da abertura, só quem entrou no /admin (cookie de acesso antecipado)
 * ou os previews da Vercel conseguem comprar — para os testes do dono.
 */
export async function canBuyNow(cookieValue?: string): Promise<boolean> {
  if (dropStarted() || process.env.VERCEL_ENV !== "production") return true;
  const token = await earlyAccessToken();
  return !!token && cookieValue === token;
}

export async function dropState(stock: number | null): Promise<DropState> {
  const jar = await cookies();
  return {
    open: await canBuyNow(jar.get(EARLY_COOKIE)?.value),
    soldOut: stock !== null && stock <= 0,
    opensAt: new Date(DROP_OPENS_AT).toISOString(),
    total: DROP_TOTAL,
  };
}
