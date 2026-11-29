import Image from "next/image";
import { products } from "@/data/products";
import { formatBRL } from "@/lib/format";
import { AddToCartButton } from "@/components/AddToCartButton";

export default function Home() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Produtos</h1>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <article key={p.id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="relative aspect-square bg-brand-light">
              {p.image ? (
                <Image src={p.image} alt={p.name} fill className="object-cover" sizes="(min-width: 1024px) 33vw, 100vw" />
              ) : (
                <div className="flex h-full items-center justify-center text-brand-dark/60">Foto em breve</div>
              )}
            </div>
            <div className="flex flex-1 flex-col gap-2 p-4">
              <h2 className="font-semibold">{p.name}</h2>
              <p className="flex-1 text-sm text-slate-600">{p.description}</p>
              <p className="text-lg font-bold">{formatBRL(p.priceCents)}</p>
              <AddToCartButton productId={p.id} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
