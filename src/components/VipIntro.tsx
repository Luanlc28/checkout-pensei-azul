"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useKit } from "@/components/KitProvider";

const KEY = "pa_vip";
type Phase = "closed" | "opening" | "open" | "leaving" | "done";

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Mensagem escrita à mão pela caneta, linha por linha. */
const LINES: { text: string; className: string }[] = [
  { text: "Boas-vindas!", className: "vip-w-title" },
  { text: "Você está entre os primeiros.", className: "vip-w-line" },
  { text: "Agora faz parte de uma", className: "vip-w-line" },
  { text: "comunidade forte e unida.", className: "vip-w-line" },
  { text: "E isso é só o começo.", className: "vip-w-end" },
];

/**
 * Abertura do checkout: a capa do caderno aparece e a pessoa "vira a página" (toque ou arrasto).
 * Por dentro, uma caneta escreve a mensagem de boas-vindas. Aparece uma vez por sessão.
 */
export function VipIntro() {
  const { kit } = useKit();
  const [phase, setPhase] = useState<Phase>("closed");
  const cover = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const pen = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; t: number; width: number; progress: number } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(KEY)) return setPhase("done");
    } catch {}
    button.current?.focus();
  }, []);

  // Trava a rolagem enquanto a abertura está na tela.
  useEffect(() => {
    if (phase === "done") {
      document.body.style.overflow = "";
      return;
    }
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [phase]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));

  // Sai da tela (cortina sobe).
  const leave = useCallback(() => {
    setPhase((p) => (p === "open" || p === "opening" ? "leaving" : p));
    later(() => setPhase("done"), 1000);
  }, []);

  const finish = useCallback(
    (fast = false) => {
      try {
        sessionStorage.setItem(KEY, "1");
      } catch {}
      if (fast) {
        setPhase("leaving");
        later(() => setPhase("done"), reduceMotion() ? 300 : 1000);
        return;
      }
      setPhase("opening");
      later(() => setPhase("open"), 900);
    },
    [],
  );

  // Quando a página abre, a caneta escreve a mensagem; depois de um tempo para ler, a cortina sobe.
  useEffect(() => {
    if (phase !== "open") return;
    const pageEl = page.current;
    const penEl = pen.current;
    if (!pageEl || !penEl) return;
    const lines = [...pageEl.querySelectorAll<HTMLElement>("[data-write]")];

    if (reduceMotion()) {
      lines.forEach((l) => (l.style.clipPath = "none"));
      later(leave, 4000);
      return;
    }

    let cancelled = false;
    const anims: Animation[] = [];
    (async () => {
      const box = pageEl.getBoundingClientRect();
      penEl.style.opacity = "1";
      for (const line of lines) {
        if (cancelled) return;
        const r = line.getBoundingClientRect();
        const x0 = r.left - box.left;
        const x1 = r.right - box.left;
        const y = r.bottom - box.top - r.height * 0.28;
        const duration = Math.max(420, (line.textContent ?? "").length * 45);
        anims.push(
          line.animate([{ clipPath: "inset(-30% 100% -30% -5%)" }, { clipPath: "inset(-30% -5% -30% -5%)" }], {
            duration,
            easing: "linear",
            fill: "forwards",
          }),
        );
        const move = penEl.animate(
          [{ transform: `translate(${x0}px, ${y}px)` }, { transform: `translate(${x1}px, ${y}px)` }],
          { duration, easing: "linear", fill: "forwards" },
        );
        anims.push(move);
        await move.finished.catch(() => undefined);
        // pequena pausa ao trocar de linha, como quem levanta a caneta
        await new Promise((res) => later(() => res(null), 140));
      }
      if (cancelled) return;
      penEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" });
      later(leave, 2200);
    })();
    return () => {
      cancelled = true;
      anims.forEach((a) => a.cancel());
    };
  }, [phase, leave]);

  function open() {
    if (phase !== "closed") return;
    if (cover.current) {
      cover.current.style.transition = "";
      cover.current.style.transform = "";
    }
    finish();
  }

  // Arrastar a capa para a esquerda vira a página; solta antes do meio e ela volta.
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (phase !== "closed" || !cover.current || drag.current) return;
    cover.current.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, t: Date.now(), width: cover.current.offsetWidth, progress: 0 };
    cover.current.style.transition = "none";
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || !cover.current) return;
    const raw = (d.x - e.clientX) / d.width;
    d.progress = raw < 0 ? raw * 0.15 : Math.min(1, raw);
    cover.current.style.transform = `rotateY(${-d.progress * 165}deg)`;
  }
  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d || !cover.current) return;
    const velocity = (d.progress * d.width) / Math.max(1, Date.now() - d.t);
    cover.current.style.transition = "";
    cover.current.style.transform = "";
    if (d.progress > 0.35 || (d.progress > 0.05 && velocity > 0.5) || d.progress < 0.02) open();
  }

  if (phase === "done") return null;

  return (
    <div
      className="vip-intro"
      data-phase={phase}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vip-title"
      onKeyDown={(e) => e.key === "Escape" && finish(true)}
      onClick={() => phase === "open" && leave()}
    >
      <button
        type="button"
        className="vip-skip"
        onClick={(e) => {
          e.stopPropagation();
          finish(true);
        }}
      >
        Pular
      </button>

      <div className="vip-content">
        <p className="vip-eyebrow">PENSEIAZUL · DROP 001</p>
        <h2 id="vip-title" className="vip-title font-display">
          Seu acesso <span className="text-accent">VIP</span>
        </h2>

        <div className="vip-stage">
          <div className="vip-book">
            {/* Página de dentro: papel pautado onde a caneta escreve */}
            <div ref={page} className="vip-page">
              <p className="vip-page-eyebrow">ACESSO VIP LIBERADO</p>
              <div className="vip-writing" aria-label={LINES.map((l) => l.text).join(" ")}>
                {LINES.map((l) => (
                  <span key={l.text} data-write className={l.className} aria-hidden>
                    {l.text}
                  </span>
                ))}
              </div>
              <p className="vip-page-kit">
                {kit.notebooks} {kit.notebooks === 1 ? "caderno" : "cadernos"} + {kit.pens} {kit.pens === 1 ? "caneta" : "canetas"} de brinde
              </p>
              {/* Caneta: a ponta fica no canto inferior esquerdo do desenho */}
              <div ref={pen} className="vip-pen" aria-hidden>
                <svg viewBox="0 0 24 120" className="vip-pen-svg">
                  <defs>
                    <linearGradient id="penBody" x1="0" x2="1">
                      <stop offset="0" stopColor="#e9ecf4" />
                      <stop offset="0.5" stopColor="#ffffff" />
                      <stop offset="1" stopColor="#c9cfdc" />
                    </linearGradient>
                  </defs>
                  <path d="M12 118 L7 98 L17 98 Z" fill="#cfd5e2" />
                  <path d="M12 118 L10.5 112 L13.5 112 Z" fill="#0b1b72" />
                  <rect x="6" y="18" width="12" height="82" rx="3" fill="url(#penBody)" stroke="#b9c1d3" strokeWidth="0.8" />
                  <rect x="5" y="4" width="14" height="22" rx="4" fill="#f4f6fb" stroke="#b9c1d3" strokeWidth="0.8" />
                  <rect x="16" y="10" width="3" height="30" rx="1.5" fill="#dfe4ee" />
                </svg>
              </div>
            </div>
            {/* Capa (frente: foto do caderno; verso: azul da marca) */}
            <div
              ref={cover}
              className="vip-cover"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <div className="vip-cover-front">
                <Image src="/img/caderno-recorte.png" alt="Capa do caderno PenseiAzul" fill sizes="300px" priority draggable={false} />
                <span className="vip-shine" aria-hidden />
              </div>
              <div className="vip-cover-back" aria-hidden>
                <Image src="/img/logo-pa.png" alt="" width={983} height={625} sizes="120px" className="vip-back-mark" />
                <span className="vip-back-text">COMUNIDADE</span>
                <span className="vip-back-text">EDIÇÃO 001</span>
              </div>
            </div>
          </div>
        </div>

        <button
          ref={button}
          type="button"
          className="vip-open pressable cta"
          onClick={(e) => {
            e.stopPropagation();
            open();
          }}
        >
          ABRIR MEU ACESSO <span aria-hidden>↗</span>
        </button>
        <p className="vip-hint">ou arraste a capa para virar a página</p>
        <p className="vip-continue" aria-live="polite">
          {phase === "open" ? "Toque para continuar" : ""}
        </p>
      </div>
    </div>
  );
}
