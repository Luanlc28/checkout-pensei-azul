import { revalidatePath } from "next/cache";
import { KITS, SKU, notebooksLabel, type KitId } from "@/lib/kits";
import { PROVISIONAL_PACKAGES, savedPackages, type Package } from "@/lib/package";
import { db } from "@/lib/supabase";
import { crmAvailableNotebooks, crmEnabled } from "@/lib/crm";

const num = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(",", "."));

async function saveStock(formData: FormData) {
  "use server";
  const available = num(formData.get("available"));
  if (!Number.isInteger(available) || available < 0 || available > 100000) return;
  await db().from("pa_inventory").upsert({ sku: SKU, available, updated_at: new Date().toISOString() });
  revalidatePath("/admin");
}

async function savePackage(formData: FormData) {
  "use server";
  const kit = num(formData.get("kit"));
  const row = {
    kit,
    height_cm: num(formData.get("height")),
    width_cm: num(formData.get("width")),
    length_cm: num(formData.get("length")),
    weight_kg: num(formData.get("weight")),
    updated_at: new Date().toISOString(),
  };
  const valid =
    [1, 2, 3].includes(kit) &&
    row.height_cm > 0 && row.height_cm <= 100 &&
    row.width_cm > 0 && row.width_cm <= 100 &&
    row.length_cm > 0 && row.length_cm <= 100 &&
    row.weight_kg > 0 && row.weight_kg <= 30;
  if (!valid) return;
  await db().from("pa_kit_packages").upsert(row);
  revalidatePath("/admin");
}

const input = "field !py-2 !text-sm";

/** Estoque e caixa de envio de cada kit, editáveis sem mexer no código. */
export async function AdminSettings() {
  const crmStock = crmEnabled() ? await crmAvailableNotebooks().catch(() => null) : null;
  const [{ data: stock }, saved] = await Promise.all([
    db().from("pa_inventory").select("available").eq("sku", SKU).maybeSingle(),
    savedPackages().catch(() => ({}) as Partial<Record<KitId, Package>>),
  ]);

  return (
    <div className="mb-10 grid gap-5 lg:grid-cols-[280px_1fr]">
      <section className="rounded-[15px] border border-white/12 bg-panel p-5">
        <h2 className="font-display mb-3 text-lg font-semibold">Estoque</h2>
        {crmEnabled() ? (
          <div className="grid gap-2 text-sm">
            <p>
              <strong className="font-display text-2xl font-semibold">{crmStock ?? "—"}</strong> cadernos disponíveis
            </p>
            <p className="text-[11px] text-[#8a91ad]">Controlado no CRM PenseiAzul (Lovable). Ajuste o estoque por lá.</p>
          </div>
        ) : (
        <form action={saveStock} className="grid gap-2">
          <label htmlFor="available" className="text-xs text-[#c4c9db]">Cadernos disponíveis</label>
          <input id="available" name="available" type="number" min={0} step={1} defaultValue={stock?.available ?? ""} className={input} required />
          <button className="pressable mt-1 rounded-[7px] bg-electric px-3 py-2 text-xs font-bold">Salvar estoque</button>
          <p className="text-[11px] text-[#8a91ad]">Baixa sozinho quando um pagamento é aprovado.</p>
        </form>
        )}
      </section>

      <section className="rounded-[15px] border border-white/12 bg-panel p-5">
        <h2 className="font-display mb-1 text-lg font-semibold">Caixa de envio de cada kit</h2>
        <p className="mb-4 text-[11px] text-[#8a91ad]">
          Medidas da caixa já fechada, com cadernos e canetas. É o que vai para a cotação de frete e para a etiqueta.
        </p>
        <div className="grid gap-3">
          {KITS.map((k) => {
            const p = saved[k.id];
            const shown = p ?? PROVISIONAL_PACKAGES[k.id as 1 | 2 | 3];
            return (
              <form key={k.id} action={savePackage} className="grid grid-cols-2 items-end gap-2 rounded-[10px] border border-line p-3 sm:grid-cols-[140px_repeat(4,1fr)_auto]">
                <input type="hidden" name="kit" value={k.id} />
                <div className="col-span-2 sm:col-span-1">
                  <strong className="block text-sm">Kit {k.id}</strong>
                  <span className="text-[11px] text-[#8a91ad]">{notebooksLabel(k.notebooks)} + {k.pens} canetas</span>
                  {!p && <span className="mt-1 block text-[11px] font-bold text-[#ffcf7a]">Provisório</span>}
                </div>
                {(
                  [
                    ["height", "Altura (cm)", shown.heightCm, "0.1"],
                    ["width", "Largura (cm)", shown.widthCm, "0.1"],
                    ["length", "Comprimento (cm)", shown.lengthCm, "0.1"],
                    ["weight", "Peso (kg)", shown.weightKg, "0.001"],
                  ] as const
                ).map(([name, label, value, step]) => (
                  <label key={name} className="grid gap-1 text-[11px] text-[#c4c9db]">
                    {label}
                    <input name={name} type="number" min={0} step={step} defaultValue={value} className={input} required />
                  </label>
                ))}
                <button className="pressable col-span-2 rounded-[7px] bg-electric px-3 py-2 text-xs font-bold sm:col-span-1">Salvar</button>
              </form>
            );
          })}
        </div>
      </section>
    </div>
  );
}
