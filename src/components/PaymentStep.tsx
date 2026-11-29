"use client";
import { useEffect, useState } from "react";
import { initMercadoPago, Payment } from "@mercadopago/sdk-react";

type Props = {
  publicKey: string;
  orderId: string;
  totalCents: number;
  email: string;
  onPaid: (paymentId: number) => void;
};

/** Payment Brick do Mercado Pago: Pix, cartão de crédito e cartão de débito dentro do site. */
export default function PaymentStep({ publicKey, orderId, totalCents, email, onPaid }: Props) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    initMercadoPago(publicKey, { locale: "pt-BR" });
    setReady(true);
  }, [publicKey]);

  if (!ready) return null;

  return (
    <div>
      {error && <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <Payment
        initialization={{ amount: totalCents / 100, payer: { email } }}
        customization={{
          paymentMethods: {
            bankTransfer: "all", // Pix
            creditCard: "all",
            debitCard: "all",
            maxInstallments: 12,
          },
          visual: { style: { theme: "default" } },
        }}
        onSubmit={async ({ formData }) => {
          setError(null);
          const res = await fetch("/api/pagamentos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId, formData }),
          });
          const data = await res.json();
          if (!res.ok) {
            setError(data.error ?? "Não foi possível processar o pagamento");
            throw new Error(data.error);
          }
          onPaid(data.paymentId);
        }}
        onError={(e) => console.error("Payment Brick", e)}
      />
    </div>
  );
}
