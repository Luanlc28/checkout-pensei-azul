"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { KitOptions } from "@/components/KitOptions";
import { NotebookStack } from "@/components/NotebookStack";
import { useKit } from "@/components/KitProvider";
import { useToast } from "@/components/Toast";
import { flyToCart } from "@/lib/flyToCart";
import { formatBRL, isValidCpf, onlyDigits } from "@/lib/format";
import { KITS, getKit, notebooksLabel, pensLabel, type KitId } from "@/lib/kits";
import { readUtm } from "@/lib/utm";
import { EXTRA_PENS } from "@/lib/drop";
import { fbqTrack } from "@/lib/metaPixel";

const PaymentStep = dynamic(() => import("@/components/PaymentStep"), {
  ssr: false,
  loading: () => <p className="text-xs text-sub">Carregando formas de pagamento…</p>,
});

type ShippingOption = { serviceId: number; name: string; company: string; priceCents: number; days: number | null };
type Form = {
  name: string; email: string; phone: string; cpf: string;
  street: string; number: string; complement: string; district: string; city: string; state: string;
};
const emptyForm: Form = { name: "", email: "", phone: "", cpf: "", street: "", number: "", complement: "", district: "", city: "", state: "" };

const maskCep = (v: string) => {
  const d = onlyDigits(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};
const maskCpf = (v: string) =>
  onlyDigits(v).slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
const maskPhone = (v: string) => {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
};

function validate(f: Form, cep: string): Partial<Record<keyof Form | "cep", string>> {
  const e: Partial<Record<keyof Form | "cep", string>> = {};
  if (f.name.trim().split(/\s+/).length < 2) e.name = "Digite nome e sobrenome";
  if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "E-mail inválido";
  const phone = onlyDigits(f.phone);
  if (phone.length < 10 || phone.length > 11) e.phone = "WhatsApp com DDD";
  if (!isValidCpf(f.cpf)) e.cpf = "CPF inválido";
  if (onlyDigits(cep).length !== 8) e.cep = "CEP inválido";
  if (f.street.trim().length < 2) e.street = "Informe a rua";
  if (!f.number.trim()) e.number = "Informe o número";
  if (!f.district.trim()) e.district = "Informe o bairro";
  if (!f.city.trim()) e.city = "Informe a cidade";
  if (!/^[A-Za-z]{2}$/.test(f.state.trim())) e.state = "UF";
  return e;
}

const panel = "mb-[18px] rounded-[15px] border border-white/12 bg-panel p-[17px] md:p-6";
const h2 = "font-display mb-[19px] text-[17px] font-semibold";

export function CheckoutClient({ publicKey, stock }: { publicKey: string; stock: number | null }) {
  const router = useRouter();
  const { kit, setKit } = useKit();
  const toast = useToast();
  const paymentRef = useRef<HTMLElement>(null);

  const [cep, setCep] = useState("");
  const [quote, setQuote] = useState<{ status: "idle" | "loading" | "error" | "done"; message?: string; options: ShippingOption[] }>({
    status: "idle",
    options: [],
  });
  const [serviceId, setServiceId] = useState<number | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({});
  const [order, setOrder] = useState<{ orderId: string; totalCents: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const shipping = quote.options.find((o) => o.serviceId === serviceId) ?? null;
  const [extraPens, setExtraPens] = useState(false);
  const subtotal = kit.totalCents + (extraPens ? EXTRA_PENS.totalCents : 0);
  const total = subtotal + (shipping?.priceCents ?? 0);

  function changeKit(id: KitId, origin: HTMLElement) {
    if (id === kit.id) return;
    const added = getKit(id).notebooks - kit.notebooks;
    setKit(id);
    if (added > 0) flyToCart(origin, added);
    // Peso e caixa mudam com o kit: a cotação anterior não vale mais.
    setQuote({ status: "idle", options: [] });
    setServiceId(null);
    setOrder(null);
    const k = getKit(id);
    toast.show(added > 0 ? `+${added} ${added === 1 ? "caderno" : "cadernos"} no carrinho · ${notebooksLabel(k.notebooks)} no total` : `Kit atualizado: ${notebooksLabel(k.notebooks)} no carrinho`);
  }

  async function calcShipping(value = cep) {
    const digits = onlyDigits(value);
    if (digits.length !== 8) {
      setQuote({ status: "error", message: "Digite um CEP válido com 8 números.", options: [] });
      return;
    }
    setQuote({ status: "loading", options: [] });
    setServiceId(null);
    setOrder(null);
    // Preenche o endereço pelo CEP (não bloqueia a cotação).
    fetch(`https://viacep.com.br/ws/${digits}/json/`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.erro) return;
        setForm((f) => ({
          ...f,
          street: d.logradouro || f.street,
          district: d.bairro || f.district,
          city: d.localidade || f.city,
          state: d.uf || f.state,
        }));
      })
      .catch(() => {});
    try {
      const res = await fetch("/api/frete/cotar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cep: digits, kit: kit.id }),
      });
      const data = await res.json();
      if (!res.ok) return setQuote({ status: "error", message: data.error, options: [] });
      if (!data.options.length) return setQuote({ status: "error", message: "Nenhuma entrega disponível para este CEP.", options: [] });
      setQuote({ status: "done", options: data.options });
      setServiceId(data.options[0].serviceId);
    } catch {
      setQuote({ status: "error", message: "Não foi possível calcular o frete. Verifique sua conexão.", options: [] });
    }
  }

  const set = (field: keyof Form, mask?: (v: string) => string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = mask ? mask(e.target.value) : e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
    setOrder(null);
  };

  async function continueToPayment() {
    setSubmitError(null);
    if (!shipping) {
      setSubmitError("Calcule e escolha o frete antes de continuar.");
      document.getElementById("cep")?.focus();
      return;
    }
    const v = validate(form, cep);
    setErrors(v);
    const first = Object.keys(v)[0];
    if (first) {
      document.getElementById(first)?.focus();
      setSubmitError("Confira os campos destacados.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kit: kit.id,
          extraPens,
          serviceId: shipping.serviceId,
          utm: readUtm(),
          customer: { name: form.name, email: form.email, cpf: form.cpf, phone: form.phone },
          address: {
            cep,
            street: form.street,
            number: form.number,
            complement: form.complement || undefined,
            district: form.district,
            city: form.city,
            state: form.state,
          },
        }),
      });
      const data = await res.json();
      if (data.soldOut) return router.refresh();
      if (!res.ok) return setSubmitError(data.error ?? "Não foi possível criar o pedido.");
      setOrder(data);
      fbqTrack("InitiateCheckout", { value: data.totalCents / 100, currency: "BRL", num_items: kit.notebooks, content_type: "product" }, `ic-${data.orderId}`);
      requestAnimationFrame(() => paymentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch {
      setSubmitError("Sem conexão. Tente de novo.");
    } finally {
      setSubmitting(false);
    }
  }

  const field = (id: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, mask?: (v: string) => string, span2 = false) => (
    <div className={`grid gap-[7px] ${span2 ? "col-span-2" : "col-span-2 sm:col-span-1"}`}>
      <label htmlFor={id} className="text-[11px] text-[#c4c9db]">{label}</label>
      <input
        id={id}
        className="field"
        value={form[id]}
        onChange={set(id, mask)}
        aria-invalid={!!errors[id]}
        aria-describedby={errors[id] ? `${id}-err` : undefined}
        {...props}
      />
      {errors[id] && <span id={`${id}-err`} className="text-[11px] text-[#ff9aa7]">{errors[id]}</span>}
    </div>
  );

  const cta = (className: string) => (
    <div className={className}>
      {/* Oferta extra: começa desmarcada; marcar ou desmarcar exige confirmar o pedido de novo. */}
      <label
        className={`pressable mt-5 flex cursor-pointer items-start gap-3 rounded-[12px] border p-3.5 ${
          extraPens ? "border-[#708cff] bg-[#152258]" : "border-[#2c559b] bg-[#0b1440]"
        }`}
      >
        <input
          type="checkbox"
          className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[#0738fa]"
          checked={extraPens}
          onChange={(e) => {
            setExtraPens(e.target.checked);
            setOrder(null);
          }}
        />
        <span className="text-[13px] leading-[1.5]">
          <strong>+2 canetas brancas por {formatBRL(EXTRA_PENS.totalCents)}</strong>{" "}
          <span className="ml-1 rounded-[5px] bg-[#16205e] px-1.5 py-0.5 text-[10px] text-[#c9d2ff]">só nesta compra</span>
          <span className="mt-1 block text-[11px] text-[#aab2c6]">Uma pra levar na bolsa, outra de reserva.</span>
        </span>
      </label>
      {submitError && <p role="alert" className="mt-4 rounded-lg bg-[#3a1220] p-3 text-xs text-[#ffc2cb]">{submitError}</p>}
      {!order && (
        <button
          type="button"
          onClick={continueToPayment}
          disabled={submitting}
          className="pressable cta mt-[21px] flex min-h-14 w-full items-center justify-center gap-[15px] rounded-[9px] border border-[#2453ff] bg-electric text-[13px] font-extrabold uppercase tracking-[1px] disabled:opacity-60"
        >
          {submitting ? "CRIANDO PEDIDO…" : <>CONTINUAR PARA PAGAMENTO <span aria-hidden>↗</span></>}
        </button>
      )}
      <p className="my-3.5 flex items-center justify-center gap-2 text-[11px] text-[#a0abc5]">
        <Image src="/img/logo-pa.png" alt="" width={983} height={625} sizes="20px" className="h-auto w-5 opacity-80" />
        Checkout seguro • Dados protegidos
      </p>
    </div>
  );

  return (
    <main className="mx-auto max-w-[1180px] px-[17px] pb-16 pt-1.5 md:px-[26px] md:pt-[30px]">
      <div className="mb-[19px] flex items-center justify-between md:mb-8">
        <div>
          <Link href={`/?kit=${kit.id}`} className="inline-block py-2.5 text-xs tracking-[1px] text-[#b6bdd5]">
            ← VOLTAR PARA A PÁGINA DO CADERNO
          </Link>
          <div className="mb-3 text-[10px] tracking-[3px] text-[#bdc8f5]">PENSEIAZUL / CHECKOUT</div>
          <h1 className="font-display my-[7px] text-[26px] font-semibold md:text-[32px]">Seu caderno azul está quase chegando.</h1>
          <p className="my-[7px] text-[13px] text-[#929bb5]">Revise seu kit e finalize os dados da compra.</p>
        </div>
        <div className="hidden flex-col items-end gap-3 md:flex">
          <Image src="/img/logo-pa.png" alt="" width={983} height={625} sizes="56px" className="h-auto w-14" />
        </div>
      </div>

      <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1.13fr)_minmax(330px,.87fr)] lg:items-start lg:gap-[30px]">
        <div className="order-2 lg:order-1">
          <section className={panel} aria-labelledby="kit-title">
            <h2 id="kit-title" className={h2}>01. Seu kit</h2>
            <KitOptions selected={kit.id} onSelect={changeKit} stock={stock} label="Seu kit" compact />
            {kit.id < 3 ? (
              <div>
                <div className="mb-[13px] mt-6 flex items-center justify-between gap-2.5">
                  <strong className="text-sm">Que tal aproveitar mais?</strong>
                  <span className="text-xs text-[#c2d0ff]">PREÇO MENOR POR CADERNO ↗</span>
                </div>
                {KITS.filter((k) => k.id > kit.id && (stock === null || stock >= k.notebooks)).map((k) => (
                  <div key={k.id} className="my-[9px] flex items-center justify-between gap-2.5 rounded-[10px] border border-[#2c559b] bg-[#0b2141] px-3.5 py-[15px]">
                    <div>
                      <strong className="text-[13px]">LEVE {k.notebooks} CADERNOS + {k.pens} CANETAS</strong>
                      <p className="mt-[5px] text-[11px] text-[#b9c4e1]">
                        {formatBRL(k.unitCents)} por caderno · Você economiza {formatBRL((KITS[0].unitCents - k.unitCents) * k.notebooks)} em relação
                        ao preço unitário do kit de 1.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => changeKit(k.id, e.currentTarget)}
                      className="pressable whitespace-nowrap rounded-[7px] bg-[#1e49ed] px-3.5 py-2.5 text-[11px] font-extrabold"
                    >
                      QUERO ESSE →
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-[11px] leading-[1.6] text-[#929cb7]">✓ Você escolheu o kit com o menor preço por caderno com uma caneta por caderno.</p>
            )}
          </section>


          <section className={panel} aria-labelledby="frete-title">
            <h2 id="frete-title" className={h2}>02. Calcule o frete</h2>
            <form
              className="flex gap-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                calcShipping();
              }}
            >
              <input
                id="cep"
                className="field"
                inputMode="numeric"
                autoComplete="postal-code"
                placeholder="Digite seu CEP"
                aria-label="CEP"
                aria-invalid={!!errors.cep}
                value={cep}
                onChange={(e) => {
                  const next = maskCep(e.target.value);
                  setCep(next);
                  setErrors((er) => ({ ...er, cep: undefined }));
                  // Ao digitar o 8º número, já busca o endereço e calcula o frete, sem clicar.
                  if (onlyDigits(next).length === 8 && onlyDigits(next) !== onlyDigits(cep)) calcShipping(next);
                }}
              />
              <button
                type="submit"
                disabled={quote.status === "loading"}
                className="pressable whitespace-nowrap rounded-[7px] border border-[#7488ff] bg-[#243fbe] px-[19px] text-xs font-bold disabled:opacity-60"
              >
                {quote.status === "loading" ? "…" : "CALCULAR →"}
              </button>
            </form>
            <div aria-live="polite">
              {quote.status === "idle" && (
                <p className="mt-2.5 text-[11px] leading-[1.6] text-[#929cb7]">Transportadora, valor e prazo aparecem aqui depois do cálculo.</p>
              )}
              {quote.status === "loading" && <p className="mt-2.5 text-[11px] text-[#929cb7]">Consultando transportadoras…</p>}
              {quote.status === "error" && <p className="mt-2.5 text-[11px] text-[#ff9aa7]">{quote.message}</p>}
              {quote.status === "done" && (
                <div role="radiogroup" aria-label="Opções de frete" className="mt-3.5 grid gap-2">
                  {quote.options.map((o) => {
                    const active = o.serviceId === serviceId;
                    return (
                      <button
                        key={o.serviceId}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setServiceId(o.serviceId);
                          setOrder(null);
                        }}
                        className={`pressable flex items-center justify-between gap-3 rounded-[10px] border p-3.5 text-left ${
                          active ? "border-[#708cff] bg-[#152258]" : "border-[#343d57] bg-[#090e23]"
                        }`}
                      >
                        <span>
                          <span className="block text-[13px] font-bold">{o.company} {o.name}</span>
                          {o.days != null && <span className="mt-1 block text-[11px] text-[#aab2c6]">Até {o.days} {o.days === 1 ? "dia útil" : "dias úteis"}</span>}
                        </span>
                        <strong className="font-display text-base font-semibold">{formatBRL(o.priceCents)}</strong>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <section className={panel} aria-labelledby="dados-title">
            <h2 id="dados-title" className={h2}>03. Seus dados</h2>
            {/* Cartão-convite: o nome aparece enquanto a pessoa digita. */}
            <div
              aria-hidden="true"
              className="relative mx-auto mb-5 flex aspect-[1.6/1] w-full max-w-[340px] flex-col justify-between overflow-hidden rounded-[16px] bg-[linear-gradient(135deg,#2a4bff_0%,#0738fa_45%,#041fa8_100%)] p-[18px] text-white shadow-[0_24px_50px_-18px_#0738fab3]"
            >
              <span className="pointer-events-none absolute -left-10 -top-16 h-44 w-44 rounded-full bg-white/15 blur-2xl" />
              <div className="relative flex items-start justify-between">
                <Image src="/img/logo-penseiazul.png" alt="" width={2094} height={557} sizes="96px" className="h-auto w-[92px]" />
                <span className="text-[9px] font-bold tracking-[2.5px] text-white/85">CONVITE</span>
              </div>
              <div className="relative flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <span className="block text-[8px] font-bold tracking-[2px] text-white/60">TITULAR</span>
                  {(() => {
                    const n = form.name.trim().toUpperCase() || "SEU NOME";
                    const size = n.length <= 16 ? "text-[15px]" : n.length <= 24 ? "text-[12.5px]" : n.length <= 34 ? "text-[11px]" : "text-[9.5px]";
                    return <span className={`mt-1 block break-words font-extrabold leading-[1.2] tracking-[1px] ${size}`}>{n}</span>;
                  })()}
                </div>
                <div className="shrink-0 text-right">
                  <span className="block text-[8px] font-bold tracking-[2px] text-white/60">ACESSO</span>
                  <span className="mt-1 block text-[13px] font-extrabold tracking-[1.5px]">ANTECIPADO</span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 md:gap-3">
              {field("name", "Nome completo", { autoComplete: "name", placeholder: "Seu nome completo" }, undefined, true)}
              {field("email", "E-mail", { type: "email", autoComplete: "email", placeholder: "voce@email.com" })}
              {field("phone", "WhatsApp", { type: "tel", autoComplete: "tel", placeholder: "(21) 99999-9999" }, maskPhone)}
              {field("cpf", "CPF (para nota e etiqueta)", { inputMode: "numeric", placeholder: "000.000.000-00" }, maskCpf, true)}
              {field("street", "Rua", { autoComplete: "address-line1", placeholder: "Preenchida pelo CEP" }, undefined, true)}
              {field("number", "Número", { autoComplete: "off", placeholder: "123" })}
              {field("complement", "Complemento (opcional)", { autoComplete: "address-line2", placeholder: "Apto, bloco…" })}
              {field("district", "Bairro", { placeholder: "Bairro" })}
              {field("city", "Cidade", { autoComplete: "address-level2", placeholder: "Cidade" })}
              {field("state", "UF", { autoComplete: "address-level1", placeholder: "RJ", maxLength: 2 }, (v) => v.toUpperCase())}
            </div>
            {cta("lg:hidden")}
          </section>

          <section ref={paymentRef} className={`${panel} scroll-mt-28`} aria-labelledby="pagamento-title">
            <h2 id="pagamento-title" className={h2}>04. Forma de pagamento</h2>
            {!order && <p className="text-[11px] leading-[1.6] text-[#929cb7]">Pix e cartão aparecem aqui depois que você confirmar kit, frete e dados.</p>}
            {order &&
              (publicKey ? (
                <PaymentStep
                  publicKey={publicKey}
                  orderId={order.orderId}
                  totalCents={order.totalCents}
                  email={form.email}
                  onPaid={() => router.push(`/pedido/${order.orderId}`)}
                />
              ) : (
                <p className="text-xs text-[#ff9aa7]">Pagamento ainda não configurado (NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY).</p>
              ))}
          </section>
        </div>

        <aside className="order-1 lg:sticky lg:top-[110px] lg:order-2">
          <section className={panel} aria-labelledby="resumo-title">
            <h2 id="resumo-title" className={h2}>Resumo do pedido</h2>
            <div className="flex items-center gap-4 border-b border-line pb-[19px]">
              <NotebookStack
                count={kit.notebooks}
                src="/img/caderno-espiral.png"
                alt="Caderno PenseiAzul oficial"
                width={1500}
                height={2106}
                sizes="80px"
                className="h-[104px] w-[104px] shrink-0 md:h-[124px] md:w-[124px]"
                imgClassName="h-[82px] w-auto drop-shadow-[0_10px_16px_#000c] md:h-[100px]"
              />
              <div>
                <strong className="block text-sm leading-[1.4]">Caderno PenseiAzul<br />Edição 001</strong>
                <p className="mt-1 text-xs leading-[1.5] text-[#aab2c6]">
                  {notebooksLabel(kit.notebooks)} · {pensLabel(kit.pens)}
                </p>
              </div>
            </div>
            <dl className="pt-3 text-[13px] text-[#b7c0d5]">
              <div className="my-[13px] flex justify-between gap-3"><dt>Subtotal</dt><dd className="font-bold text-white">{formatBRL(kit.totalCents)}</dd></div>
              {extraPens && (
                <div className="my-[13px] flex justify-between gap-3"><dt>+2 canetas brancas</dt><dd className="font-bold text-white">{formatBRL(EXTRA_PENS.totalCents)}</dd></div>
              )}
                            <div className="my-[13px] flex justify-between gap-3"><dt>Frete</dt><dd className="font-bold text-white">{shipping ? formatBRL(shipping.priceCents) : "A calcular"}</dd></div>
              <div className="mt-[19px] flex items-baseline justify-between gap-3 border-t border-line pt-5 text-base font-extrabold text-white">
                <dt>{shipping ? "Total" : "Total, sem frete"}</dt>
                <dd className="font-display text-[28px] font-semibold">{formatBRL(total)}</dd>
              </div>
            </dl>
            {cta("hidden lg:block")}
          </section>
        </aside>
      </div>
      {toast.node}
    </main>
  );
}
