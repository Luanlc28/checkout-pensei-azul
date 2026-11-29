"use client";
import { useState } from "react";
import { useCart } from "@/components/CartProvider";

export function AddToCartButton({ productId }: { productId: string }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        add(productId);
        setAdded(true);
        setTimeout(() => setAdded(false), 1200);
      }}
      className="w-full rounded-lg bg-brand px-4 py-2.5 font-medium text-white hover:bg-brand-dark"
    >
      {added ? "Adicionado ✓" : "Adicionar ao carrinho"}
    </button>
  );
}
