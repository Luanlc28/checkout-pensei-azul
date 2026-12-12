"use client";
import { useEffect } from "react";
import { fbqTrack } from "@/lib/metaPixel";

/** Purchase no navegador, uma vez por pedido. eventID = id do pedido (deduplica com a API de Conversões). */
export function PurchasePixel({ orderId, totalCents, notebooks }: { orderId: string; totalCents: number; notebooks: number }) {
  useEffect(() => {
    const key = `pa_px_purchase_${orderId}`;
    try { if (localStorage.getItem(key)) return; } catch {}
    let tries = 0;
    const t = setInterval(() => {
      if (!window.fbq && ++tries < 20) return;
      clearInterval(t);
      fbqTrack("Purchase", { value: totalCents / 100, currency: "BRL", content_type: "product", num_items: notebooks }, orderId);
      try { localStorage.setItem(key, "1"); } catch {}
    }, 250);
    return () => clearInterval(t);
  }, [orderId, totalCents, notebooks]);
  return null;
}
