"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useKit } from "@/components/KitProvider";
import { dropStarted, opensAtMs } from "@/lib/drop";

export function SiteHeader() {
  const { kit } = useKit();
  // Até a abertura: "SÓ PELA LISTA DE ESPERA"; na hora certa troca sozinho para "PRÉ-VENDA ABERTA".
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (dropStarted()) return setOpen(true);
    const t = setTimeout(() => setOpen(true), Math.min(opensAtMs() - Date.now(), 2_147_000_000));
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      <div className="flex h-[57px] items-center justify-center gap-2.5 border-b border-line text-[9px] uppercase tracking-[2.5px] md:h-[74px] md:gap-6 md:text-xs md:tracking-[4px]">
        <strong className="font-extrabold">DROP 001</strong>
        <span className="h-[21px] w-px bg-white/20" aria-hidden />
        <span className="text-[#b8b9c5] tracking-[1.7px] md:tracking-[3px]">{open ? "PRÉ-VENDA ABERTA" : "SÓ PELA LISTA DE ESPERA →"}</span>
      </div>
      <nav className="sticky top-0 z-40 border-b border-transparent bg-navy/85 backdrop-blur-md">
        <div className="mx-auto flex h-[74px] max-w-[1180px] items-center justify-between px-[17px] md:h-[85px] md:px-[26px]">
          <Link href="/" aria-label="PenseiAzul, página inicial">
            <Image src="/img/logo-penseiazul.png" alt="penseiazul" width={2094} height={557} priority sizes="180px" className="h-auto w-[149px] md:w-[180px]" />
          </Link>
          <Link
            href={`/checkout?kit=${kit.id}`}
            aria-label={`Carrinho: ${kit.notebooks} ${kit.notebooks === 1 ? "caderno" : "cadernos"}`}
            className="pressable pressable-lift flex items-center gap-2.5 rounded-full border border-line px-4 py-[11px] text-xs tracking-[1px]"
          >
            <Image
              id="cart-thumb"
              src="/img/caderno-espiral.png"
              alt=""
              width={27}
              height={31}
              className="h-[31px] w-[27px] rounded-[3px] border border-white/25 object-cover"
            />
            <span>CARRINHO</span>
            <span
              key={kit.notebooks}
              className="badge-pop grid h-[21px] w-[21px] place-items-center rounded-full bg-electric text-[10px]"
              aria-hidden
            >
              {kit.notebooks}
            </span>
          </Link>
        </div>
      </nav>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto flex max-w-[1180px] justify-between gap-2 border-t border-line px-[17px] pb-10 pt-6 text-[9px] uppercase tracking-[1px] text-[#8a91ad] md:px-[26px] md:text-[11px] md:tracking-[2px]">
      <span>PENSEIAZUL © 2026</span>
      <span className="text-center">SEUS PENSAMENTOS MERECEM PAPEL.</span>
    </footer>
  );
}
