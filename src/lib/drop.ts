// Regras do Drop 001: abertura, tamanho do lote e a oferta extra de canetas. Vale no navegador e no servidor.
export const DROP_OPENS_AT = process.env.NEXT_PUBLIC_DROP_OPENS_AT || "2026-12-12T00:00:00-03:00";
export const DROP_TOTAL = 300;
// Quando esgotar, o botão leva para a lista de espera no site do CRM (o domínio principal fica com o checkout).
export const WAITLIST_URL = process.env.NEXT_PUBLIC_WAITLIST_URL || "https://penseiazulgabrileferreira.vercel.app";

/** Oferta no fim do checkout: +2 canetas brancas por R$ 9,90. */
export const EXTRA_PENS = { productId: "caneta-extra", name: "Canetas brancas extras", quantity: 2, totalCents: 990 } as const;

export const opensAtMs = () => Date.parse(DROP_OPENS_AT);
export const dropStarted = (now = Date.now()) => now >= opensAtMs();
