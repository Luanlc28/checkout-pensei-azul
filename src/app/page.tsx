import { KitProvider } from "@/components/KitProvider";
import { Landing } from "@/components/Landing";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { parseKit } from "@/lib/kits";
import { availableNotebooks } from "@/lib/stock";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const stock = await availableNotebooks();
  return (
    <KitProvider initialKit={parseKit(params.kit)}>
      <SiteHeader />
      <Landing stock={stock} />
      <SiteFooter />
    </KitProvider>
  );
}
