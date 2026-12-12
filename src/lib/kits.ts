// Regras fixas do Drop 001. Preços em centavos. Uma caneta por caderno; as canetas não entram no preço.
export const SKU = "caderno-001";
export const PRODUCT_NAME = "Caderno PenseiAzul Edição 001";

/** Quantidade de cadernos do pedido: 1, 2 e 3 são os kits; de 4 a MAX_NOTEBOOKS é o kit 3 + cadernos extras
 *  (só caderno, sem caneta), ao preço do kit 3. */
export type KitId = number;
export const MAX_NOTEBOOKS = 10;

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
  const kit = KITS.find((k) => k.id === id);
  if (kit) return kit;
  const n = Math.min(Math.max(Math.trunc(id) || 1, 4), MAX_NOTEBOOKS);
  const unitCents = KITS[2].unitCents;
  return { id: n, notebooks: n, pens: KITS[2].pens, unitCents, totalCents: unitCents * n };
}

export function parseKit(value: unknown): KitId {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(n) && n >= 1 && n <= MAX_NOTEBOOKS ? n : 1;
}

export const notebooksLabel = (n: number) => `${n} ${n === 1 ? "caderno" : "cadernos"}`;
export const pensLabel = (n: number) => `${n} ${n === 1 ? "caneta" : "canetas"}`;
