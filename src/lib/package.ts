import "server-only";
import type { KitId } from "@/lib/kits";
import { db } from "@/lib/supabase";

export type Package = { heightCm: number; widthCm: number; lengthCm: number; weightKg: number };

// PROVISÓRIO: usado só enquanto a caixa do kit não for cadastrada no painel /admin.
export const PROVISIONAL_PACKAGES: Record<1 | 2 | 3, Package> = {
  1: { heightCm: 3, widthCm: 16, lengthCm: 22, weightKg: 0.35 },
  2: { heightCm: 5, widthCm: 16, lengthCm: 22, weightKg: 0.65 },
  3: { heightCm: 7, widthCm: 16, lengthCm: 22, weightKg: 0.95 },
};

type Row = { kit: number; height_cm: number; width_cm: number; length_cm: number; weight_kg: number };

/** Caixas cadastradas no painel (kit -> medidas). Kits sem cadastro ficam de fora. */
export async function savedPackages(): Promise<Partial<Record<KitId, Package>>> {
  const { data, error } = await db().from("pa_kit_packages").select("kit,height_cm,width_cm,length_cm,weight_kg").returns<Row[]>();
  if (error) throw error;
  const out: Partial<Record<KitId, Package>> = {};
  for (const r of data ?? []) {
    out[r.kit as KitId] = {
      heightCm: Number(r.height_cm),
      widthCm: Number(r.width_cm),
      lengthCm: Number(r.length_cm),
      weightKg: Number(r.weight_kg),
    };
  }
  return out;
}

/** Caixa usada na cotação e na etiqueta: a do painel ou, se não houver, a provisória. */
export async function packageForKit(kit: KitId): Promise<Package> {
  // Acima de 3 cadernos: parte da caixa do kit 3 e soma, por caderno extra, a diferença entre os kits 2 e 3.
  const base = Math.min(kit, 3) as 1 | 2 | 3;
  let saved: Partial<Record<KitId, Package>> = {};
  try {
    saved = await savedPackages();
  } catch (e) {
    console.error("Erro ao ler caixas dos kits; usando medidas provisórias", e);
  }
  const pkg = saved[base] ?? PROVISIONAL_PACKAGES[base];
  if (kit <= 3) return pkg;
  const prev = saved[2] ?? PROVISIONAL_PACKAGES[2];
  const extra = kit - 3;
  const stepH = Math.max(pkg.heightCm - prev.heightCm, 1);
  const stepW = Math.max(pkg.weightKg - prev.weightKg, 0.1);
  return { ...pkg, heightCm: pkg.heightCm + stepH * extra, weightKg: Math.round((pkg.weightKg + stepW * extra) * 1000) / 1000 };
}
