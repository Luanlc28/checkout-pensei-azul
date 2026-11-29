// PRODUTOS PROVISÓRIOS — substituir pelos produtos reais da Pensei Azul.
// Peso e medidas são exemplos: o Gabriel vai pesar/medir cada produto
// (já embalado). Valores errados aqui deixam o frete errado.
export type Product = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  /** Caminho em /public, ex.: "/produtos/camiseta.jpg". Opcional. */
  image?: string;
  /** Peso do produto embalado, em kg. */
  weightKg: number;
  heightCm: number;
  widthCm: number;
  lengthCm: number;
};

export const products: Product[] = [
  {
    id: "produto-1",
    name: "Produto exemplo 1",
    description: "Descrição provisória. Troque pelos dados reais.",
    priceCents: 8990,
    weightKg: 0.3,
    heightCm: 4,
    widthCm: 20,
    lengthCm: 28,
  },
  {
    id: "produto-2",
    name: "Produto exemplo 2",
    description: "Descrição provisória. Troque pelos dados reais.",
    priceCents: 12990,
    weightKg: 0.5,
    heightCm: 6,
    widthCm: 22,
    lengthCm: 30,
  },
  {
    id: "produto-3",
    name: "Produto exemplo 3",
    description: "Descrição provisória. Troque pelos dados reais.",
    priceCents: 4990,
    weightKg: 0.2,
    heightCm: 3,
    widthCm: 15,
    lengthCm: 20,
  },
];

export function findProduct(id: string): Product | undefined {
  return products.find((p) => p.id === id);
}
