"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/** Foto que se abre suavemente quando entra na tela (só uma vez). */
export function RevealPhoto() {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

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

  return (
    <div ref={ref} data-shown={shown} className="reveal relative aspect-[4/5] w-full overflow-hidden rounded-3xl md:aspect-square">
      <Image
        src="/img/caderno-aberto.jpg"
        alt="Caderno PenseiAzul aberto, com páginas azuis escritas à mão em branco"
        fill
        sizes="(min-width: 768px) 520px, 100vw"
        className="object-cover object-center"
      />
    </div>
  );
}
