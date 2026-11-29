"use client";
import Image from "next/image";

type Props = {
  count: number;
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes: string;
  priority?: boolean;
  /** Imagem com fundo escuro que se funde ao fundo (render do hero). */
  blend?: boolean;
  className?: string;
  imgClassName?: string;
};

// Posição de cada caderno no leque: 0 = frente, 1 = esquerda, 2 = direita.
const SPREAD = [
  "translate(0, 0) rotate(0deg)",
  "translate(-17%, -3%) rotate(-8deg)",
  "translate(17%, -5%) rotate(8deg)",
];

/** Pilha de cadernos: mostra quantos cadernos tem no kit, entrando em leque quando aumenta. */
export function NotebookStack({ count, src, alt, width, height, sizes, priority, blend, className = "", imgClassName = "" }: Props) {
  return (
    <div className={`relative ${className}`} aria-label={`${alt} (${count} ${count === 1 ? "caderno" : "cadernos"})`} role="img">
      {[2, 1, 0].map((i) => {
        const visible = i < count;
        return (
          <div
            key={i}
            className="notebook-layer absolute inset-0 flex items-center justify-center"
            style={{
              transform: visible ? SPREAD[i] : "translate(0, 0) rotate(0deg) scale(0.94)",
              opacity: visible ? 1 : 0,
              zIndex: 3 - i,
              filter: i > 0 ? "brightness(0.78)" : undefined,
              transitionDelay: visible ? `${(i - 1) * 70}ms` : "0ms",
            }}
            aria-hidden
          >
            <Image
              src={src}
              alt=""
              width={width}
              height={height}
              sizes={sizes}
              priority={priority && i === 0}
              className={`${blend ? "mix-blend-lighten" : ""} ${imgClassName}`}
            />
          </div>
        );
      })}
    </div>
  );
}
