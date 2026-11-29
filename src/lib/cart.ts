import { findProduct, type Product } from "@/data/products";

export type CartLine = { productId: string; quantity: number };
export type PricedLine = { product: Product; quantity: number; totalCents: number };

export type Package = { heightCm: number; widthCm: number; lengthCm: number; weightKg: number };

/** Resolve o carrinho contra o catálogo do servidor (nunca confia em preço vindo do navegador). */
export function priceCart(lines: CartLine[]): { lines: PricedLine[]; subtotalCents: number } {
  const priced: PricedLine[] = [];
  for (const line of lines) {
    const product = findProduct(line.productId);
    if (!product) throw new Error(`Produto não encontrado: ${line.productId}`);
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 20) {
      throw new Error("Quantidade inválida");
    }
    priced.push({ product, quantity: line.quantity, totalCents: product.priceCents * line.quantity });
  }
  if (priced.length === 0) throw new Error("Carrinho vazio");
  return { lines: priced, subtotalCents: priced.reduce((s, l) => s + l.totalCents, 0) };
}

/**
 * Monta uma caixa única: itens empilhados (soma das alturas), maior largura e
 * maior comprimento. Respeita o mínimo dos Correios (2 x 11 x 16 cm).
 * A mesma caixa é usada na cotação e na compra da etiqueta, para o preço bater.
 */
export function buildPackage(lines: PricedLine[]): Package {
  let height = 0, width = 0, length = 0, weight = 0;
  for (const { product, quantity } of lines) {
    height += product.heightCm * quantity;
    width = Math.max(width, product.widthCm);
    length = Math.max(length, product.lengthCm);
    weight += product.weightKg * quantity;
  }
  return {
    heightCm: Math.max(2, Math.ceil(height)),
    widthCm: Math.max(11, Math.ceil(width)),
    lengthCm: Math.max(16, Math.ceil(length)),
    weightKg: Math.max(0.1, Number(weight.toFixed(3))),
  };
}
