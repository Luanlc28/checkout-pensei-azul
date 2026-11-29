"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useKit } from "@/components/KitProvider";

const KEY = "pa_vip";
type Phase = "closed" | "opening" | "open" | "leaving" | "done";

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Abertura do checkout: a capa do caderno aparece e a pessoa "vira a página" (toque ou arrasto)
 * para liberar o acesso VIP. Aparece uma vez por sessão.
 */
export function VipIntro() {
  const { kit } = useKit();
  const [phase, setPhase] = useState<Phase>("closed");
  const cover = useRef<HTMLDivElement>(null);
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

  const finish = useCallback((fast = false) => {
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {}
    const reduced = reduceMotion();
    if (fast || reduced) {
      setPhase("leaving");
      timers.current.push(setTimeout(() => setPhase("done"), reduced ? 300 : 700));
      return;
    }
    setPhase("opening");
    timers.current.push(setTimeout(() => setPhase("open"), 900));
    timers.current.push(setTimeout(() => setPhase("leaving"), 2000));
    timers.current.push(setTimeout(() => setPhase("done"), 3000));
  }, []);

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
    // Atrito: além do fim a capa anda menos; para a direita quase não anda.
    d.progress = raw < 0 ? raw * 0.15 : Math.min(1, raw);
    cover.current.style.transform = `rotateY(${-d.progress * 165}deg)`;
  }
  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d || !cover.current) return;
    const velocity = (d.progress * d.width) / Math.max(1, Date.now() - d.t);
    cover.current.style.transition = "";
    if (d.progress > 0.35 || (d.progress > 0.05 && velocity > 0.5)) {
      cover.current.style.transform = "";
      finish();
    } else if (d.progress < 0.02) {
      cover.current.style.transform = "";
      open(); // foi um toque
    } else {
      cover.current.style.transform = "";
    }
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
    >
      <button type="button" className="vip-skip" onClick={() => finish(true)}>
        Pular
      </button>

      <div className="vip-content">
        <p className="vip-eyebrow">PENSEIAZUL · DROP 001</p>
        <h2 id="vip-title" className="vip-title font-display">
          Seu acesso <span className="text-accent">VIP</span>
        </h2>

        <div className="vip-stage">
          <div className="vip-book">
            {/* Página de dentro, revelada quando a capa vira */}
            <div className="vip-page">
              <Image src="/img/logo-pa.png" alt="" width={983} height={625} sizes="64px" className="vip-page-mark" />
              <p className="vip-page-eyebrow">ACESSO VIP</p>
              <p className="vip-page-title font-display">liberado.</p>
              <p className="vip-page-text">
                Lista de espera · Edição 001
                <br />
                {kit.notebooks} {kit.notebooks === 1 ? "caderno" : "cadernos"} + {kit.pens} {kit.pens === 1 ? "caneta" : "canetas"} de brinde
              </p>
            </div>
            {/* Capa (frente: foto do caderno; verso: papel) */}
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
              <div className="vip-cover-back" aria-hidden />
            </div>
          </div>
        </div>

        <button ref={button} type="button" className="vip-open pressable cta" onClick={open}>
          ABRIR MEU ACESSO <span aria-hidden>↗</span>
        </button>
        <p className="vip-hint">ou arraste a capa para virar a página</p>
      </div>
    </div>
  );
}
