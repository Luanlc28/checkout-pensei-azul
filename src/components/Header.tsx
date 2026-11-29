"use client";
import Link from "next/link";
import { useCart } from "@/components/CartProvider";

export function Header() {
  const { count } = useCart();
  return (
    <header className="bg-brand text-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Link href="/" className="text-xl font-bold tracking-tight">
          Pensei Azul
        </Link>
        <Link href="/checkout" className="rounded-full bg-white/15 px-4 py-2 text-sm font-medium hover:bg-white/25">
          Carrinho ({count})
        </Link>
      </div>
    </header>
  );
}
