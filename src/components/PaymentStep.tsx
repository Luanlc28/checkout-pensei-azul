"use client";
import { useEffect, useRef, useState } from "react";

type Props = {
  publicKey: string;
  orderId: string;
  totalCents: number;
  email: string;
  onPaid: () => void;
};

/* Tipos mínimos do Stripe.js (carregado de js.stripe.com, sem pacote npm). */
type StripeElements = { create: (t: "payment", o?: object) => { mount: (el: HTMLElement) => void; destroy: () => void; on: (e: "ready", cb: () => void) => void }; submit: () => Promise<{ error?: { message?: string } }> };
type StripeJs = {
  elements: (o: object) => StripeElements;
  confirmPayment: (o: object) => Promise<{ error?: { message?: string }; paymentIntent?: { status: string } }>;
};
declare global { interface Window { Stripe?: (key: string, o?: object) => StripeJs } }

let stripeScript: Promise<void> | null = null;
function loadStripeJs() {
  if (window.Stripe) return Promise.resolve();
  stripeScript ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://js.stripe.com/v3/";
    s.onload = () => resolve();
    s.onerror = () => { stripeScript = null; reject(new Error("Falha ao carregar Stripe.js")); };
    document.head.appendChild(s);
  });
  return stripeScript;
}

/** Payment Element da Stripe: cartão e Pix (conforme ativados no painel) dentro do site. */
export default function PaymentStep({ publicKey, orderId, totalCents, email, onPaid }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stripeRef = useRef<StripeJs | null>(null);
  const elementsRef = useRef<StripeElements | null>(null);
  const [ready, setReady] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let element: { destroy: () => void } | null = null;
    let cancelled = false;
    (async () => {
      try {
        const [res] = await Promise.all([
          fetch("/api/pagamentos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId }) }),
          loadStripeJs(),
        ]);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Não foi possível iniciar o pagamento");
        if (cancelled || !mountRef.current || !window.Stripe) return;

        const stripe = window.Stripe(publicKey, { locale: "pt-BR" });
        const elements = stripe.elements({
          clientSecret: data.clientSecret,
          appearance: {
            theme: "night",
            variables: {
              colorPrimary: "#0738fa",
              colorBackground: "#070b1b",
              colorText: "#ffffff",
              colorTextSecondary: "#9da5be",
              colorDanger: "#ff9aa7",
              borderRadius: "10px",
            },
            rules: { ".Input": { border: "1px solid #303a59" }, ".Tab": { border: "1px solid #303a59", backgroundColor: "#0d122b" } },
          },
        });
        const pe = elements.create("payment", {
          defaultValues: { billingDetails: { email } },
          // Lista vertical (como a demo da Stripe): no celular as abas escondiam carteiras como o Apple Pay.
          layout: { type: "accordion", defaultCollapsed: false, radios: true, spacedAccordionItems: true },
          wallets: { applePay: "auto", googlePay: "auto" },
        });
        pe.on("ready", () => setReady(true));
        pe.mount(mountRef.current);
        element = pe;
        stripeRef.current = stripe;
        elementsRef.current = elements;
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Erro ao carregar pagamento");
      }
    })();
    return () => { cancelled = true; element?.destroy(); };
  }, [publicKey, orderId, email]);

  async function pay() {
    const stripe = stripeRef.current;
    const elements = elementsRef.current;
    if (!stripe || !elements) return;
    setPaying(true);
    setError(null);
    const { error: submitError } = await elements.submit();
    if (submitError) { setError(submitError.message ?? "Confira os dados de pagamento"); setPaying(false); return; }
    // Cartão aprovado volta aqui; Pix abre o QR code da Stripe e, ao concluir, segue para a página do pedido.
    const { error: payError, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/pedido/${orderId}`, receipt_email: email },
      redirect: "if_required",
    });
    if (payError) { setError(payError.message ?? "Pagamento não aprovado"); setPaying(false); return; }
    if (paymentIntent && ["succeeded", "processing", "requires_action"].includes(paymentIntent.status)) onPaid();
    else setPaying(false);
  }

  return (
    <div>
      {error && <p className="mb-3 rounded-lg bg-[#3a1220] p-3 text-xs text-[#ffc2cb]" role="alert">{error}</p>}
      {!ready && !error && <p className="text-xs text-sub">Carregando formas de pagamento…</p>}
      <div ref={mountRef} />
      {ready && (
        <button
          type="button"
          onClick={pay}
          disabled={paying}
          className="mt-4 w-full rounded-[10px] bg-[#0738fa] px-4 py-3.5 text-sm font-extrabold tracking-[1.5px] text-white transition hover:brightness-110 disabled:opacity-60"
        >
          {paying ? "PROCESSANDO…" : `PAGAR ${(totalCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`}
        </button>
      )}
    </div>
  );
}
