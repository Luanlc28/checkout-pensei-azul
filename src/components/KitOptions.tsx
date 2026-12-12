"use client";
import { KITS, MAX_NOTEBOOKS, type KitId } from "@/lib/kits";
import { formatBRL } from "@/lib/format";

type Props = {
  selected: KitId;
  onSelect: (id: KitId, origin: HTMLElement) => void;
  /** Cadernos disponíveis; null = sem controle de estoque. */
  stock: number | null;
  label: string;
  compact?: boolean;
};

/** Cartões de escolha do kit (radio group acessível por teclado). */
export function KitOptions({ selected, onSelect, stock, label, compact }: Props) {
  const available = (n: number) => stock === null || stock >= n;

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].includes(e.key)) return;
    e.preventDefault();
    const dir = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
    const ids = KITS.filter((k) => available(k.notebooks)).map((k) => k.id);
    const next = ids[(ids.indexOf(Math.min(selected, 3)) + dir + ids.length) % ids.length];
    const el = e.currentTarget.querySelector<HTMLElement>(`[data-kit="${next}"]`);
    if (el && next) {
      el.focus();
      onSelect(next, el);
    }
  }

  const card = Math.min(selected, 3);
  const canAdd = selected < MAX_NOTEBOOKS && available(selected + 1);
  const stepBtn = "pressable grid h-9 w-9 place-items-center rounded-full border border-white/25 text-lg font-bold disabled:cursor-not-allowed disabled:opacity-35";

  return (
    <div className={`grid ${compact ? "gap-2.5" : "gap-[11px]"}`}>
    <div role="radiogroup" aria-label={label} className={`grid ${compact ? "gap-2.5" : "gap-[11px]"}`} onKeyDown={onKeyDown}>
      {KITS.map((k) => {
        const active = k.id === card;
        const n = active && k.id === 3 ? selected : k.notebooks;
        const soldOut = !available(k.notebooks);
        return (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={soldOut}
            data-kit={k.id}
            onClick={(e) => onSelect(k.id, e.currentTarget)}
            className={`pressable pressable-lift flex items-center justify-between gap-4 rounded-[13px] border text-left disabled:cursor-not-allowed disabled:opacity-45 ${
              compact ? "p-[15px]" : "px-3 py-3.5 md:px-[18px] md:py-[17px]"
            } ${active ? "border-[#607dff] bg-[#111e56] shadow-[0_0_0_1px_#607dff33]" : "border-white/18 bg-card"}`}
          >
            <span className="flex items-center gap-3">
              <span
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] ${active ? "border-[#98afff]" : "border-[#aeb5ca]"}`}
                aria-hidden
              >
                {active && <span className="h-2.5 w-2.5 rounded-full bg-accent-soft" />}
              </span>
              <span>
                {k.tag && (
                  <span className="mb-[7px] inline-block rounded-[3px] bg-tag px-2 py-[5px] text-[9px] font-extrabold tracking-[1.2px] text-[#132d8a]">
                    {k.tag}
                  </span>
                )}
                <span className="block text-xs font-bold md:text-sm">
                  {n} {n > 1 ? "CADERNOS" : "CADERNO"} + {n} {n > 1 ? "CANETAS" : "CANETA"}
                </span>
                <span className="mt-1.5 block text-[10px] text-[#b4b9ce] md:text-[11px]">
                  {soldOut ? "Esgotado" : `${n} ${n > 1 ? "canetas brancas" : "caneta branca"} no kit`}
                </span>
              </span>
            </span>
            <span className="whitespace-nowrap text-right">
              <strong className="font-display text-[18px] font-semibold md:text-[22px]">{formatBRL(k.unitCents)}</strong>
              <small className="mt-1 block text-[10px] text-[#aab4d3]">por caderno</small>
            </span>
          </button>
        );
      })}
    </div>
      {card === 3 && (
        <div className="flex items-center justify-between gap-3 rounded-[13px] border border-[#2c559b] bg-[#0b2141] px-3.5 py-3">
          <span>
            <strong className="block text-xs md:text-[13px]">QUER LEVAR MAIS?</strong>
            <span className="mt-1 block text-[10px] text-[#b9c4e1] md:text-[11px]">Mesmo preço por caderno · até {MAX_NOTEBOOKS} por pedido</span>
          </span>
          <span className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Um caderno a menos"
              disabled={selected <= 3}
              onClick={(e) => onSelect(selected - 1, e.currentTarget)}
              className={stepBtn}
            >
              −
            </button>
            <strong className="w-6 text-center font-display text-lg" aria-live="polite">
              {selected}
            </strong>
            <button
              type="button"
              aria-label="Um caderno a mais"
              disabled={!canAdd}
              onClick={(e) => onSelect(selected + 1, e.currentTarget)}
              className={stepBtn}
            >
              +
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
