import { CheckoutClient } from "@/components/CheckoutClient";
import { KitProvider } from "@/components/KitProvider";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { parseKit } from "@/lib/kits";
import { availableNotebooks } from "@/lib/stock";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout · PenseiAzul" };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const stock = await availableNotebooks();
  return (
    <KitProvider initialKit={parseKit(params.kit)}>
      <SiteHeader />
      <CheckoutClient publicKey={process.env.NEXT_PUBLIC_MP_PUBLIC_KEY ?? ""} stock={stock} />
      <SiteFooter />
    </KitProvider>
  );
}
