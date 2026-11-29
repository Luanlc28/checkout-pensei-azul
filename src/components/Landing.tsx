"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { KitOptions } from "@/components/KitOptions";
import { useKit } from "@/components/KitProvider";
import { ContainerScroll } from "@/components/ui/container-scroll-animation";

export function Landing({ stock }: { stock: number | null }) {
  const router = useRouter();
  const { kit, setKit } = useKit();

  return (
    <main className="mx-auto max-w-[1180px] px-[17px] pb-16 pt-1.5 md:px-[26px] md:pt-[30px]">
      <div className="flex flex-col gap-1.5 md:grid md:grid-cols-[1.02fr_.98fr] md:items-center md:gap-14 md:pt-[22px]">
        <div className="relative grid min-h-[420px] w-full place-items-center overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_center,#0b1b72_0,#070b29_44%,#050719_74%)] md:min-h-[565px]">
          <Image
            src="/img/caderno-hero.jpg"
            alt="Caderno PenseiAzul azul com caneta branca"
            width={915}
            height={960}
            priority
            sizes="(min-width: 768px) 560px, 100vw"
            className="max-h-[440px] w-[93%] object-contain mix-blend-lighten md:max-h-[570px]"
          />
          <span className="absolute bottom-[22px] text-[11px] tracking-[5px] text-[#9a9bae]">EDIÇÃO 001</span>
        </div>

        <div className="w-full">
          <div className="text-[11px] font-bold tracking-[5px] text-[#8b93ae]">PENSEIAZUL · EDIÇÃO LIMITADA 001</div>
          <h1 className="font-display mb-1.5 mt-3.5 text-[34px] font-semibold leading-[1.01] tracking-[1px] md:mb-3.5 md:mt-5 md:text-[clamp(37px,4.2vw,65px)]">
            CADERNO
            <br />
            <span className="text-accent">PENSEIAZUL.</span>
          </h1>
          <div className="text-[11px] tracking-[4px] text-[#aeb0c2] md:text-sm">CANETAS BRANCAS DE BRINDE</div>
          <p className="mb-5 mt-3 max-w-[460px] text-xs leading-[1.8] text-sub md:mb-[30px] md:mt-[27px] md:text-[15px]">
            O espaço para transformar pensamentos em ideias. O seu primeiro caderno azul, com canetas brancas de presente em todos os kits.
          </p>

          <h2 className="mb-3 mt-[22px] text-xs font-bold uppercase tracking-[3px] md:mb-[17px] md:mt-7">01 / ESCOLHA SEU KIT</h2>
          <KitOptions selected={kit.id} onSelect={(id) => setKit(id)} stock={stock} label="Escolha seu kit" />

          <p className="mt-3.5 text-xs leading-[1.6] text-[#aab3ca]">
            ✦ Canetas incluídas gratuitamente em todos os kits.
            <br />✦ Frete calculado no próximo passo.
          </p>
          <button
            type="button"
            onClick={() => router.push(`/checkout?kit=${kit.id}`)}
            className="pressable cta mt-[21px] flex min-h-14 w-full items-center justify-center gap-[15px] rounded-[9px] border border-[#2453ff] bg-electric text-[13px] font-extrabold uppercase tracking-[1px]"
          >
            GARANTIR MEU CADERNO <span aria-hidden>↗</span>
          </button>
          <p className="mt-3 text-center text-[10px] text-[#8d98b6]">VOCÊ ESCOLHE O FRETE ANTES DE CONCLUIR O PEDIDO</p>
        </div>
      </div>

      <ContainerScroll
        titleComponent={
          <>
            <p className="text-[11px] font-bold tracking-[5px] text-[#8b93ae]">O CADERNO DE VERDADE</p>
            <h2 className="font-display mt-3 text-[30px] font-semibold leading-[1.05] md:text-[60px]">
              SEUS PENSAMENTOS
              <br />
              <span className="text-accent">MERECEM PAPEL.</span>
            </h2>
          </>
        }
      >
        <Image
          src="/img/caderno-real.jpg"
          alt="Caderno PenseiAzul Edição 001 na mão"
          width={1200}
          height={1216}
          sizes="(min-width: 768px) 1000px, 100vw"
          className="mx-auto h-full w-full object-cover"
          draggable={false}
        />
      </ContainerScroll>
    </main>
  );
}
