"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/**
 * Seção "O caderno de verdade": aparece a capa e, logo depois, ela abre e mostra as páginas.
 * Acontece uma vez, quando a foto entra na tela.
 */
export function RevealPhoto() {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!shown) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setOpened(true), reduce ? 0 : 1400);
    return () => clearTimeout(t);
  }, [shown]);

  return (
    <div
      ref={ref}
      data-shown={shown}
      data-opened={opened}
      className="reveal reveal-book relative aspect-[4/5] w-full overflow-hidden rounded-3xl bg-[#f6f6f4] md:aspect-square"
    >
      <Image
        src="/img/caderno-aberto.jpg"
        alt="Caderno PenseiAzul aberto, com páginas azuis escritas à mão em branco"
        fill
        sizes="(min-width: 768px) 520px, 100vw"
        className="reveal-book-open object-contain"
      />
      <Image
        src="/img/caderno-capa-foto.jpg"
        alt=""
        aria-hidden
        fill
        sizes="(min-width: 768px) 520px, 100vw"
        className="reveal-book-cover object-contain"
      />
    </div>
  );
}
