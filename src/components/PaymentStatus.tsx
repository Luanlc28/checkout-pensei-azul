"use client";
import { useEffect, useState } from "react";
import { initMercadoPago, StatusScreen } from "@mercadopago/sdk-react";

/** Status Screen Brick: mostra o QR code/código do Pix ou o resultado do cartão. */
export default function PaymentStatus({ publicKey, paymentId }: { publicKey: string; paymentId: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    initMercadoPago(publicKey, { locale: "pt-BR" });
    setReady(true);
  }, [publicKey]);
  if (!ready) return null;
  return <StatusScreen initialization={{ paymentId }} />;
}
