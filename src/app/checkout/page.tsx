import { CheckoutClient } from "@/components/CheckoutClient";
import { KitProvider } from "@/components/KitProvider";
import { VipIntro } from "@/components/VipIntro";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { parseKit } from "@/lib/kits";
import { availableNotebooks } from "@/lib/stock";
import { foundersLeft } from "@/lib/founders";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout · PenseiAzul" };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const [stock, founders] = await Promise.all([availableNotebooks(), foundersLeft()]);
  return (
    <KitProvider initialKit={parseKit(params.kit)}>
      {/* Quem já abriu o acesso nesta sessão não vê a abertura de novo (decidido antes de pintar a tela). */}
      <script
        dangerouslySetInnerHTML={{
          __html: "try{if(sessionStorage.getItem('pa_vip'))document.documentElement.dataset.vip='seen'}catch(e){}",
        }}
      />
      <VipIntro />
      <SiteHeader />
      <CheckoutClient publicKey={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ""} stock={stock} foundersLeft={founders} />
      <SiteFooter />
    </KitProvider>
  );
}
