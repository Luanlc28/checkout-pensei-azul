// Guarda a origem do visitante (UTM) para o CRM saber de qual campanha veio a venda.
const KEY = "pa_utm";
const FIELDS = ["source", "medium", "campaign", "content"] as const;
export type Utm = Partial<Record<(typeof FIELDS)[number], string>>;

/** Lê ?utm_* da URL atual; se houver algum, substitui o que estava salvo (último clique com UTM). */
export function captureUtm(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    const utm: Utm = {};
    for (const f of FIELDS) {
      const v = params.get(`utm_${f}`)?.trim().slice(0, 100);
      if (v) utm[f] = v;
    }
    if (Object.keys(utm).length) localStorage.setItem(KEY, JSON.stringify(utm));
  } catch {}
}

export function readUtm(): Utm | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Utm) : undefined;
  } catch {
    return undefined;
  }
}
