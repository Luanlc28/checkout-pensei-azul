import { CheckoutClient } from "@/components/CheckoutClient";

export const metadata = { title: "Checkout | Pensei Azul" };

export default function CheckoutPage() {
  return <CheckoutClient publicKey={process.env.NEXT_PUBLIC_MP_PUBLIC_KEY ?? ""} />;
}
