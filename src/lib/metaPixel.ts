/** Meta Pixel (navegador). Só dispara fora do /admin. */
export const META_PIXEL_ID = "1474275198249363";

type Fbq = (...args: unknown[]) => void;
declare global { interface Window { fbq?: Fbq } }

export function fbqTrack(event: string, params?: Record<string, unknown>, eventId?: string) {
  if (typeof window === "undefined" || !window.fbq) return;
  if (window.location.pathname.startsWith("/admin")) return;
  try {
    window.fbq("track", event, params ?? {}, eventId ? { eventID: eventId } : undefined);
  } catch { /* medição nunca quebra o site */ }
}
