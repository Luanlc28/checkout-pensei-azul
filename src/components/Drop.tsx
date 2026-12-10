"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { WAITLIST_URL } from "@/lib/drop";

const pad = (n: number) => String(n).padStart(2, "0");

/** "1.200 pessoas na lista de espera para 250 cadernos" (número real do CRM). */
function WaitlistLine({ waitlist, total }: { waitlist: number | null; total: number }) {
  if (!waitlist) return <p className="mt-2 text-[11px] text-[#bdc8f5]">Lote único de {total} cadernos</p>;
  return (
    <p className="mt-2 text-[11px] text-[#bdc8f5]">
      <strong className="text-white">{waitlist.toLocaleString("pt-BR")} pessoas</strong> na lista de espera para {total} cadernos
    </p>
  );
}

/** Contagem regressiva até a abertura. Ao chegar a zero, recarrega a página já com a venda aberta. */
export function DropCountdown({ opensAt, compact = false, waitlist = null, total = 250 }: { opensAt: string; compact?: boolean; waitlist?: number | null; total?: number }) {
  const router = useRouter();
  const target = Date.parse(opensAt);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = now === null ? null : Math.max(0, target - now);
  useEffect(() => {
    if (left === 0) router.refresh();
  }, [left, router]);

  const s = left === null ? 0 : Math.floor(left / 1000);
  const parts = [
    { v: Math.floor(s / 86400), l: "dias" },
    { v: Math.floor((s % 86400) / 3600), l: "horas" },
    { v: Math.floor((s % 3600) / 60), l: "min" },
    { v: s % 60, l: "seg" },
  ].filter((p, i) => i > 0 || p.v > 0);

  return (
    <div className={`rounded-[15px] border border-[#2c559b] bg-[#0b1440] text-center ${compact ? "p-4" : "p-6"}`} role="timer" aria-live="off">
      <p className="text-[10px] font-bold tracking-[3px] text-[#bdc8f5]">DROP 001 · PRÉ-VENDA</p>
      <p className="font-display mt-2 text-lg font-semibold">A pré-venda abre em</p>
      <div className="mt-3 flex justify-center gap-2">
        {parts.map((p) => (
          <div key={p.l} className="w-[58px] rounded-[9px] bg-electric py-2">
            <span className="font-display block text-[24px] font-semibold leading-none tabular-nums">{left === null ? "--" : pad(p.v)}</span>
            <span className="mt-1 block text-[10px] text-[#c9d2ff]">{p.l}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-[#c9d2ff]">Sábado, 12/12, à 00h00 (horário de Brasília)</p>
      <WaitlistLine waitlist={waitlist} total={total} />
    </div>
  );
}

/** Barra de estoque do drop: "Restam 187 de 250". Some se o estoque não for conhecido. */
export function StockBar({ stock, total, waitlist = null }: { stock: number | null; total: number; waitlist?: number | null }) {
  if (stock === null || stock <= 0) return null;
  const left = Math.min(stock, total);
  const pct = Math.max(3, Math.round((left / total) * 100));
  return (
    <div className="rounded-[12px] border border-white/12 bg-panel px-4 py-3">
      <div className="flex justify-between text-[11px] text-[#bdc8f5]">
        <span>
          Restam <strong className="text-white">{left}</strong> de {total} cadernos
        </span>
        <span>Lote único</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded bg-[#1b2147]">
        <div className="h-full rounded bg-electric" style={{ width: `${pct}%` }} />
      </div>
      <WaitlistLine waitlist={waitlist} total={total} />
    </div>
  );
}

/** Tela de esgotado: o drop acabou, convida para a lista de espera. */
export function SoldOut() {
  return (
    <main className="mx-auto max-w-xl px-[17px] py-16 text-center">
      <p className="text-[10px] font-bold tracking-[3px] text-[#bdc8f5]">DROP 001</p>
      <h1 className="font-display mt-3 text-[32px] font-semibold">Esgotado</h1>
      <p className="mt-3 text-sm leading-[1.7] text-sub">Os cadernos do primeiro drop encontraram dono. Obrigado a cada um de vocês!</p>
      <div className="mt-6 rounded-[15px] border border-white/12 bg-panel p-5 text-sm">Entre na lista e seja avisado primeiro do próximo drop.</div>
      {WAITLIST_URL && (
        <a
          href={WAITLIST_URL}
          className="pressable cta mt-5 flex min-h-14 w-full items-center justify-center rounded-[9px] border border-[#2453ff] bg-electric text-[13px] font-extrabold uppercase tracking-[1px]"
        >
          Entrar na lista de espera
        </a>
      )}
    </main>
  );
}

type Purchase = { name: string; kit: number; at: string };
const minutesAgo = (at: string) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 60000));
  return m < 1 ? "agora mesmo" : m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)} h`;
};

/**
 * Avisos "Mariana acabou de garantir o kit 3": só compras pagas de verdade (primeiro nome).
 * Mostra a mais recente ao entrar (se for dos últimos 30 min) e cada compra nova que chegar.
 */
export function PurchaseToasts() {
  const [current, setCurrent] = useState<Purchase | null>(null);
  const [visible, setVisible] = useState(false);
  const seen = useRef<Set<string>>(new Set());
  const queue = useRef<Purchase[]>([]);
  const busy = useRef(false);

  useEffect(() => {
    let stopped = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));

    function next() {
      if (stopped || busy.current) return;
      const p = queue.current.shift();
      if (!p) return;
      busy.current = true;
      setCurrent(p);
      setVisible(true);
      later(() => setVisible(false), 5000);
      later(() => {
        busy.current = false;
        next();
      }, 9000);
    }

    async function poll(first: boolean) {
      try {
        const res = await fetch("/api/drop/recentes", { cache: "no-store" });
        const { purchases } = (await res.json()) as { purchases: Purchase[] };
        const fresh = purchases.filter((p) => !seen.current.has(p.at + p.name));
        fresh.forEach((p) => seen.current.add(p.at + p.name));
        if (first) {
          const latest = fresh[0];
          if (latest && Date.now() - Date.parse(latest.at) < 30 * 60000) queue.current.push(latest);
        } else {
          queue.current.push(...fresh.reverse());
        }
        if (first) later(next, 4000);
        else next();
      } catch {
        /* sem aviso se a rede falhar */
      }
    }

    poll(true);
    const t = setInterval(() => poll(false), 30000);
    return () => {
      stopped = true;
      clearInterval(t);
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed left-1/2 top-3 z-[100] w-[min(340px,calc(100vw-24px))] -translate-x-1/2 transition-[translate,opacity] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${
        visible && current ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-4 opacity-0"
      }`}
    >
      {current && (
        <div className="flex items-center gap-3 rounded-[12px] bg-white px-3.5 py-2.5 text-[#050719] shadow-[0_12px_30px_#0008]">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-electric text-sm font-bold text-white">{current.name.charAt(0)}</span>
          <span className="text-[13px] leading-[1.35]">
            <strong>{current.name}</strong> acabou de garantir o kit {current.kit}
            <span className="block text-[11px] text-[#6a6f8f]">{minutesAgo(current.at)}</span>
          </span>
        </div>
      )}
    </div>
  );
}
