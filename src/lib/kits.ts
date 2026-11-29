// Regras fixas do Drop 001. Preços em centavos. As canetas são brinde: nunca entram no preço.
export const SKU = "caderno-001";
export const PRODUCT_NAME = "Caderno PenseiAzul Edição 001";

export type KitId = 1 | 2 | 3;

export type Kit = {
  id: KitId;
  notebooks: number;
  pens: number;
  unitCents: number;
  totalCents: number;
  tag?: string;
};

export const KITS: readonly Kit[] = [
  { id: 1, notebooks: 1, pens: 1, unitCents: 7979, totalCents: 7979 },
  { id: 2, notebooks: 2, pens: 2, unitCents: 6969, totalCents: 13938, tag: "ECONOMIZE POR CADERNO" },
  { id: 3, notebooks: 3, pens: 5, unitCents: 5959, totalCents: 17877, tag: "MELHOR VALOR" },
];

export function getKit(id: KitId): Kit {
  return KITS.find((k) => k.id === id)!;
}

export function parseKit(value: unknown): KitId {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return n === 2 || n === 3 ? n : 1;
}

export const notebooksLabel = (n: number) => `${n} ${n === 1 ? "caderno" : "cadernos"}`;
export const pensLabel = (n: number) => `${n} ${n === 1 ? "caneta" : "canetas"}`;
