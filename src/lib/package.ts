import "server-only";
import type { KitId } from "@/lib/kits";

export type Package = { heightCm: number; widthCm: number; lengthCm: number; weightKg: number };

// PROVISÓRIO: medidas e peso da caixa de cada kit (já com cadernos, canetas e embalagem).
// O Gabriel vai pesar e medir. Para trocar sem mexer no código, use a variável
// SHIPPING_PACKAGES, ex.: {"1":{"h":3,"w":16,"l":22,"kg":0.35},"2":{...},"3":{...}}
const DEFAULTS: Record<KitId, Package> = {
  1: { heightCm: 3, widthCm: 16, lengthCm: 22, weightKg: 0.35 },
  2: { heightCm: 5, widthCm: 16, lengthCm: 22, weightKg: 0.65 },
  3: { heightCm: 7, widthCm: 16, lengthCm: 22, weightKg: 0.95 },
};

export function packageForKit(kit: KitId): Package {
  const raw = process.env.SHIPPING_PACKAGES;
  if (raw) {
    try {
      const p = (JSON.parse(raw) as Record<string, { h: number; w: number; l: number; kg: number }>)[String(kit)];
      if (p && p.h > 0 && p.w > 0 && p.l > 0 && p.kg > 0) {
        return { heightCm: p.h, widthCm: p.w, lengthCm: p.l, weightKg: p.kg };
      }
    } catch {
      console.error("SHIPPING_PACKAGES inválido; usando medidas provisórias");
    }
  }
  return DEFAULTS[kit];
}
