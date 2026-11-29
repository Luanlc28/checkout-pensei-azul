"use client";
import dynamic from "next/dynamic";

const PaymentStatus = dynamic(() => import("@/components/PaymentStatus"), { ssr: false });

export function PaymentStatusLoader(props: { publicKey: string; paymentId: string }) {
  return <PaymentStatus {...props} />;
}
