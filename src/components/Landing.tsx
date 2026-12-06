"use client";
import { useRouter } from "next/navigation";
import { KitOptions } from "@/components/KitOptions";
import { useKit } from "@/components/KitProvider";
import { NotebookStack } from "@/components/NotebookStack";
import { RevealPhoto } from "@/components/RevealPhoto";
import { useToast } from "@/components/Toast";
import { flyToCart } from "@/lib/flyToCart";
import { getKit, notebooksLabel, type KitId } from "@/lib/kits";

export function Landing({ stock }: { stock: number | null }) {
  const router = useRouter();
  const { kit, setKit } = useKit();
  const toast = useToast();

  function selectKit(id: KitId, origin: HTMLElement) {
    if (id === kit.id) return;
    const added = getKit(id).notebooks - kit.notebooks;
    setKit(id);
    if (added > 0) {
      flyToCart(origin, added);
      toast.show(`+${added} ${added === 1 ? "caderno" : "cadernos"} no carrinho · ${notebooksLabel(getKit(id).notebooks)} no total`);
    }
  }

  return (
    <main className="mx-auto max-w-[1180px] px-[17px] pb-16 pt-1.5 md:px-[26px] md:pt-[30px]">
      <div className="flex flex-col gap-1.5 md:grid md:grid-cols-[1.02fr_.98fr] md:items-center md:gap-14 md:pt-[22px]">
        <div className="relative grid min-h-[420px] w-full place-items-center overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_center,#0b1b72_0,#070b29_44%,#050719_74%)] md:min-h-[565px]">
          <NotebookStack
            count={kit.notebooks}
            src="/img/caderno-espiral.png"
            alt="Caderno PenseiAzul azul com caneta branca"
            width={1500}
            height={2106}
            sizes="(min-width: 768px) 320px, 240px"
            priority
            className="h-[400px] w-full md:h-[540px]"
            imgClassName="h-[300px] w-auto drop-shadow-[0_30px_50px_#000c] md:h-[420px]"
          />
          <span className="absolute bottom-[22px] text-[11px] tracking-[5px] text-[#9a9bae]">{kit.notebooks > 1 ? `${kit.notebooks} CADERNOS · ` : ""}EDIÇÃO 001</span>
        </div>

        <div className="w-full">
          <div className="text-[11px] font-bold tracking-[5px] text-[#8b93ae]">PENSEIAZUL · EDIÇÃO LIMITADA 001</div>
          <h1 className="font-display mb-1.5 mt-3.5 text-[34px] font-semibold leading-[1.01] tracking-[1px] md:mb-3.5 md:mt-5 md:text-[clamp(37px,4.2vw,65px)]">
            CADERNO
            <br />
            <span className="text-accent">PENSEIAZUL.</span>
          </h1>
          <div className="text-[11px] tracking-[4px] text-[#aeb0c2] md:text-sm">CANETAS BRANCAS NO KIT</div>
          <p className="mb-5 mt-3 max-w-[460px] text-xs leading-[1.8] text-sub md:mb-[30px] md:mt-[27px] md:text-[15px]">
            O espaço para transformar pensamentos em ideias. O seu primeiro caderno azul, com canetas brancas em todos os kits.
          </p>

          <h2 className="mb-3 mt-[22px] text-xs font-bold uppercase tracking-[3px] md:mb-[17px] md:mt-7">01 / ESCOLHA SEU KIT</h2>
          <KitOptions selected={kit.id} onSelect={selectKit} stock={stock} label="Escolha seu kit" />

          <p className="mt-3.5 text-xs leading-[1.6] text-[#aab3ca]">
            ✦ Canetas brancas incluídas em todos os kits.
            <br />✦ Frete calculado no próximo passo.
          </p>
          <button
            type="button"
            onClick={() => {
              // Quem vem da vitrine já viu o caderno: não mostra a abertura no checkout.
              try {
                localStorage.setItem("pa_vip", "1");
              } catch {}
              router.push(`/checkout?kit=${kit.id}`);
            }}
            className="pressable cta mt-[21px] flex min-h-14 w-full items-center justify-center gap-[15px] rounded-[9px] border border-[#2453ff] bg-electric text-[13px] font-extrabold uppercase tracking-[1px]"
          >
            GARANTIR MEU CADERNO <span aria-hidden>↗</span>
          </button>
          <p className="mt-3 text-center text-[10px] text-[#8d98b6]">VOCÊ ESCOLHE O FRETE ANTES DE CONCLUIR O PEDIDO</p>
        </div>
      </div>

      <section className="mt-20 grid items-center gap-8 md:mt-28 md:grid-cols-2 md:gap-14">
        <div className="order-2 md:order-1">
          <p className="text-[11px] font-bold tracking-[5px] text-[#8b93ae]">O CADERNO DE VERDADE</p>
          <h2 className="font-display mt-3 text-[30px] font-semibold leading-[1.05] md:text-[52px]">
            SEUS PENSAMENTOS
            <br />
            <span className="text-accent">MERECEM PAPEL.</span>
          </h2>
          <p className="mt-5 max-w-[420px] text-sm leading-[1.8] text-sub">
            Essa é a Edição 001 de verdade, na mão: capa azul, logo branca e páginas esperando as suas ideias.
          </p>
        </div>
        <div className="order-1 md:order-2">
          <RevealPhoto />
        </div>
      </section>
      {toast.node}
    </main>
  );
}
