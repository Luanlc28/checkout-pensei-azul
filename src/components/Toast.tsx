"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Aviso discreto no rodapé da tela. */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback((msg: string) => {
    setMessage(msg);
    setVisible(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVisible(false), 3000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const node = (
    <div
      role="status"
      aria-live="polite"
      className={`toast fixed bottom-[22px] left-1/2 z-[99] max-w-[calc(100vw-32px)] rounded-[9px] bg-[#dbe6ff] px-[21px] py-[13px] text-xs font-bold text-[#10216a] shadow-[0_12px_30px_#0006] ${
        visible ? "-translate-x-1/2 translate-y-0 opacity-100" : "pointer-events-none -translate-x-1/2 translate-y-[100px] opacity-0"
      }`}
    >
      {message}
    </div>
  );
  return { show, node };
}
