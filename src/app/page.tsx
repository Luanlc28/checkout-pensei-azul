import { KitProvider } from "@/components/KitProvider";
import { Landing } from "@/components/Landing";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { VipIntro } from "@/components/VipIntro";
import { parseKit } from "@/lib/kits";
import { availableNotebooks } from "@/lib/stock";
import { DropCountdown, PurchaseToasts, SoldOut, StockBar } from "@/components/Drop";
import { dropState } from "@/lib/dropAccess";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const stock = await availableNotebooks();
  const drop = await dropState(stock);
  if (drop.soldOut) {
    return (
      <KitProvider initialKit={1}>
        <SiteHeader />
        <SoldOut />
        <SiteFooter />
      </KitProvider>
    );
  }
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
      <div className="mx-auto max-w-[1180px] px-[17px] pt-3 md:px-[26px]">
        {drop.open ? <StockBar stock={stock} total={drop.total} waitlist={drop.waitlist} /> : <DropCountdown opensAt={drop.opensAt} compact waitlist={drop.waitlist} total={drop.total} />}
      </div>
      {drop.open && <PurchaseToasts />}
      <Landing stock={stock} />
      <SiteFooter />
    </KitProvider>
  );
}
