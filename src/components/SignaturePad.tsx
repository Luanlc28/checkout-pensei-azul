"use client";
import { useRef, useState } from "react";

// Área de desenho em coordenadas fixas: a assinatura é guardada como caminho SVG (escalável para impressão).
const W = 600;
const H = 220;

type Point = { x: number; y: number };

/** Caminho suave passando pelos pontos (curvas pelos pontos médios). */
function strokeToPath(points: Point[]): string {
  if (points.length === 0) return "";
  const f = (n: number) => Math.round(n * 10) / 10;
  if (points.length === 1) {
    const p = points[0];
    return `M${f(p.x)} ${f(p.y)}L${f(p.x + 0.1)} ${f(p.y)}`;
  }
  let d = `M${f(points[0].x)} ${f(points[0].y)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i].x + points[i + 1].x) / 2;
    const my = (points[i].y + points[i + 1].y) / 2;
    d += `Q${f(points[i].x)} ${f(points[i].y)} ${f(mx)} ${f(my)}`;
  }
  const last = points[points.length - 1];
  return d + `L${f(last.x)} ${f(last.y)}`;
}

/**
 * Campo de assinatura com o dedo ou o mouse. A prévia já aparece como na capa: tinta branca sobre o azul.
 * onChange recebe o caminho SVG (ou "" quando limpa).
 */
export function SignaturePad({ value, onChange }: { value: string; onChange: (path: string) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const current = useRef<Point[] | null>(null);
  const [live, setLive] = useState("");

  function toPoint(e: React.PointerEvent): Point {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function down(e: React.PointerEvent<SVGSVGElement>) {
    if (current.current) return; // ignora o segundo dedo
    svg.current!.setPointerCapture(e.pointerId);
    current.current = [toPoint(e)];
    setLive(strokeToPath(current.current));
  }
  function move(e: React.PointerEvent<SVGSVGElement>) {
    if (!current.current) return;
    const p = toPoint(e);
    const last = current.current[current.current.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) < 2) return;
    current.current.push(p);
    setLive(strokeToPath(current.current));
  }
  function up() {
    if (!current.current) return;
    const path = strokeToPath(current.current);
    current.current = null;
    setLive("");
    const next = (value ? value + " " : "") + path;
    if (next.length <= 38000) onChange(next);
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-[12px] border border-[#2c559b] bg-[radial-gradient(ellipse_at_30%_30%,#2a4bff_0,#0738fa_45%,#0a2bd8_100%)]">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="block h-[170px] w-full cursor-crosshair touch-none select-none md:h-[190px]"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          role="img"
          aria-label={value ? "Sua assinatura" : "Campo de assinatura vazio"}
        >
          <line x1="40" y1={H - 52} x2={W - 40} y2={H - 52} stroke="rgba(255,255,255,0.35)" strokeDasharray="6 8" strokeWidth="1.5" />
          {!value && !live && (
            <text x={W / 2} y={H / 2 - 4} textAnchor="middle" fill="rgba(255,255,255,0.6)" fontSize="22" fontFamily="Caveat, cursive">
              Assine aqui com o dedo
            </text>
          )}
          <path d={`${value} ${live}`} fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="pointer-events-none absolute left-3 top-2 text-[9px] font-bold tracking-[3px] text-white/60">PRÉVIA NA CAPA</span>
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-[#929cb7]">
        <span>{value ? "Assinatura pronta ✓" : "Opcional"}</span>
        <button type="button" onClick={() => onChange("")} disabled={!value} className="pressable rounded border border-white/15 px-3 py-1.5 text-xs text-white disabled:opacity-40">
          Limpar
        </button>
      </div>
    </div>
  );
}
