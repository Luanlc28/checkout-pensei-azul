import { CheckoutClient } from "@/components/CheckoutClient";
import { KitProvider } from "@/components/KitProvider";
import { VipIntro } from "@/components/VipIntro";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { parseKit } from "@/lib/kits";
import { availableNotebooks } from "@/lib/stock";
import Link from "next/link";
import { DropCountdown, PurchaseToasts, SoldOut, StockBar } from "@/components/Drop";
import { dropState } from "@/lib/dropAccess";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout · PenseiAzul" };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const stock = await availableNotebooks();
  const drop = await dropState(stock);
  if (drop.soldOut || !drop.open) {
    return (
      <KitProvider initialKit={parseKit(params.kit)}>
        <SiteHeader />
        {drop.soldOut ? (
          <SoldOut />
        ) : (
          <main className="mx-auto max-w-xl px-[17px] py-12">
            <DropCountdown opensAt={drop.opensAt} waitlist={drop.waitlist} total={drop.total} />
            <p className="mt-5 text-center text-sm text-sub">Volte aqui na hora da abertura para garantir o seu.</p>
            <Link href="/" className="mt-3 block text-center text-xs tracking-[1px] text-[#b6bdd5] underline">
              Ver o caderno
            </Link>
          </main>
        )}
        <SiteFooter />
      </KitProvider>
    );
  }
  return (
    <KitProvider initialKit={parseKit(params.kit)}>
      {/* Quem já abriu o acesso nesta sessão não vê a abertura de novo (decidido antes de pintar a tela). */}
      <script
        dangerouslySetInnerHTML={{
          __html: "try{if(localStorage.getItem('pa_vip'))document.documentElement.dataset.vip='seen'}catch(e){}",
        }}
      />
      <VipIntro />
      <SiteHeader />
      <PurchaseToasts />
      <div className="mx-auto max-w-[1180px] px-[17px] pt-3 md:px-[26px]">
        <StockBar stock={stock} total={drop.total} waitlist={drop.waitlist} />
      </div>
      <CheckoutClient publicKey={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ""} stock={stock} />
      <SiteFooter />
    </KitProvider>
  );
}
