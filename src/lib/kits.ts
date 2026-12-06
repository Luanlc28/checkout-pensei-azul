// Regras fixas do Drop 001. Preços em centavos. Uma caneta por caderno; as canetas não entram no preço.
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
  { id: 1, notebooks: 1, pens: 1, unitCents: 6868, totalCents: 6868 },
  { id: 2, notebooks: 2, pens: 2, unitCents: 6363, totalCents: 12726, tag: "ECONOMIZE POR CADERNO" },
  { id: 3, notebooks: 3, pens: 3, unitCents: 5858, totalCents: 17574, tag: "MELHOR VALOR" },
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
