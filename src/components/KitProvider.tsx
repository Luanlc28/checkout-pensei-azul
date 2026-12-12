"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { getKit, MAX_NOTEBOOKS, type Kit, type KitId } from "@/lib/kits";
import { captureUtm } from "@/lib/utm";

type KitContextValue = { kit: Kit; setKit: (id: KitId) => void };
const KitContext = createContext<KitContextValue | null>(null);
const STORAGE_KEY = "pa_kit";

/** Kit escolhido: vem da URL (?kit=) e fica salvo no navegador. */
export function KitProvider({ initialKit, children }: { initialKit: KitId; children: ReactNode }) {
  const [kitId, setKitId] = useState<KitId>(initialKit);

  const setKit = useCallback((id: KitId) => {
    setKitId(id);
    try {
      localStorage.setItem(STORAGE_KEY, String(id));
    } catch {}
    const url = new URL(window.location.href);
    url.searchParams.set("kit", String(id));
    window.history.replaceState(window.history.state, "", url);
  }, []);

  // Sem ?kit na URL, retoma o último kit escolhido.
  useEffect(() => {
    captureUtm();
    if (new URLSearchParams(window.location.search).has("kit")) return;
    try {
      const saved = Number(localStorage.getItem(STORAGE_KEY));
      if (Number.isInteger(saved) && saved >= 2 && saved <= MAX_NOTEBOOKS) setKitId(saved);
    } catch {}
  }, []);

  return <KitContext.Provider value={{ kit: getKit(kitId), setKit }}>{children}</KitContext.Provider>;
}

export function useKit() {
  const ctx = useContext(KitContext);
  if (!ctx) throw new Error("useKit fora do KitProvider");
  return ctx;
}
