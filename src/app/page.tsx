import { KitProvider } from "@/components/KitProvider";
import { Landing } from "@/components/Landing";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { VipIntro } from "@/components/VipIntro";
import { parseKit } from "@/lib/kits";
import { availableNotebooks } from "@/lib/stock";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const stock = await availableNotebooks();
  return (
    <KitProvider initialKit={parseKit(params.kit)}>
      {/* Abertura na primeira visita do aparelho (mesma da página do checkout). */}
      <script
        dangerouslySetInnerHTML={{
          __html: "try{if(localStorage.getItem('pa_vip'))document.documentElement.dataset.vip='seen'}catch(e){}",
        }}
      />
      <VipIntro />
      <SiteHeader />
      <Landing stock={stock} />
      <SiteFooter />
    </KitProvider>
  );
}
