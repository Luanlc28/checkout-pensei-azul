"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { findProduct } from "@/data/products";
import { formatBRL, onlyDigits } from "@/lib/format";

const PaymentStep = dynamic(() => import("@/components/PaymentStep"), {
  ssr: false,
  loading: () => <p className="text-sm text-slate-500">Carregando pagamento…</p>,
});

type ShippingOption = { serviceId: number; name: string; company: string; priceCents: number; days: number | null };

const emptyForm = {
  name: "",
  email: "",
  cpf: "",
  phone: "",
  cep: "",
  street: "",
  number: "",
  complement: "",
  district: "",
  city: "",
  state: "",
};

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-brand";

export function CheckoutClient({ publicKey }: { publicKey: string }) {
  const router = useRouter();
  const { lines, setQuantity, clear } = useCart();
  const [form, setForm] = useState(emptyForm);
  const [options, setOptions] = useState<ShippingOption[]>([]);
  const [serviceId, setServiceId] = useState<number | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [order, setOrder] = useState<{ orderId: string; totalCents: number } | null>(null);
  const [creating, setCreating] = useState(false);

  const items = useMemo(
    () =>
      lines
        .map((l) => ({ line: l, product: findProduct(l.productId) }))
        .filter((x): x is { line: typeof x.line; product: NonNullable<typeof x.product> } => !!x.product),
    [lines],
  );
  const subtotal = items.reduce((s, { line, product }) => s + product.priceCents * line.quantity, 0);
  const shipping = options.find((o) => o.serviceId === serviceId);
  const cep = onlyDigits(form.cep);
  const cartKey = JSON.stringify(lines);

  const set = (field: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setOrder(null); // mudou algo: precisa recriar o pedido
  };

  // Preenche o endereço pelo CEP (ViaCEP).
  useEffect(() => {
    if (cep.length !== 8) return;
    fetch(`https://viacep.com.br/ws/${cep}/json/`)
      .then((r) => r.json())
      .then((d) => {
        if (d.erro) return;
        setForm((f) => ({
          ...f,
          street: f.street || d.logradouro || "",
          district: f.district || d.bairro || "",
          city: d.localidade || f.city,
          state: d.uf || f.state,
        }));
      })
      .catch(() => {});
  }, [cep]);

  // Calcula o frete quando o CEP está completo ou o carrinho muda.
  useEffect(() => {
    setOptions([]);
    setServiceId(null);
    setOrder(null);
    if (cep.length !== 8 || lines.length === 0) return;
    let cancelled = false;
    setQuoting(true);
    setMessage(null);
    fetch("/api/frete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cep, items: lines }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (cancelled) return;
        if (!r.ok) return setMessage(d.error ?? "Erro ao calcular frete");
        setOptions(d.options);
        if (d.options.length === 0) setMessage("Nenhuma opção de entrega para este CEP.");
        else setServiceId(d.options[0].serviceId);
      })
      .catch(() => !cancelled && setMessage("Erro ao calcular frete"))
      .finally(() => !cancelled && setQuoting(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cep, cartKey]);

  async function goToPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!serviceId) return setMessage("Escolha uma opção de frete.");
    setCreating(true);
    setMessage(null);
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: lines,
          serviceId,
          customer: { name: form.name, email: form.email, cpf: form.cpf, phone: form.phone },
          address: {
            cep: form.cep,
            street: form.street,
            number: form.number,
            complement: form.complement || undefined,
            district: form.district,
            city: form.city,
            state: form.state,
          },
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        const fields = (d.issues ?? []).map((i: { path: string[] }) => i.path.join(".")).join(", ");
        return setMessage(`${d.error ?? "Erro ao criar pedido"}${fields ? `: confira ${fields}` : ""}`);
      }
      setOrder(d);
    } finally {
      setCreating(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="mb-4">Seu carrinho está vazio.</p>
        <Link href="/" className="font-medium text-brand underline">
          Ver produtos
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <form onSubmit={goToPayment} className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold">Seus dados</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className={`${input} sm:col-span-2`} placeholder="Nome completo" value={form.name} onChange={set("name")} required autoComplete="name" />
            <input className={input} type="email" placeholder="E-mail" value={form.email} onChange={set("email")} required autoComplete="email" />
            <input className={input} placeholder="Celular com DDD" value={form.phone} onChange={set("phone")} required inputMode="tel" autoComplete="tel" />
            <input className={input} placeholder="CPF" value={form.cpf} onChange={set("cpf")} required inputMode="numeric" />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold">Entrega</h2>
          <div className="grid gap-3 sm:grid-cols-6">
            <input className={`${input} sm:col-span-2`} placeholder="CEP" value={form.cep} onChange={set("cep")} required inputMode="numeric" maxLength={9} autoComplete="postal-code" />
            <input className={`${input} sm:col-span-4`} placeholder="Rua" value={form.street} onChange={set("street")} required />
            <input className={`${input} sm:col-span-2`} placeholder="Número" value={form.number} onChange={set("number")} required />
            <input className={`${input} sm:col-span-4`} placeholder="Complemento (opcional)" value={form.complement} onChange={set("complement")} />
            <input className={`${input} sm:col-span-3`} placeholder="Bairro" value={form.district} onChange={set("district")} required />
            <input className={`${input} sm:col-span-2`} placeholder="Cidade" value={form.city} onChange={set("city")} required />
            <input className={`${input} sm:col-span-1`} placeholder="UF" value={form.state} onChange={set("state")} required maxLength={2} />
          </div>

          <div className="mt-5 space-y-2">
            {cep.length !== 8 && <p className="text-sm text-slate-500">Digite o CEP para calcular o frete.</p>}
            {quoting && <p className="text-sm text-slate-500">Calculando frete…</p>}
            {options.map((o) => (
              <label key={o.serviceId} className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-light">
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="shipping"
                    checked={serviceId === o.serviceId}
                    onChange={() => {
                      setServiceId(o.serviceId);
                      setOrder(null);
                    }}
                  />
                  <span>
                    <span className="font-medium">{o.company} {o.name}</span>
                    {o.days != null && <span className="block text-sm text-slate-500">até {o.days} dias úteis</span>}
                  </span>
                </span>
                <span className="font-semibold">{formatBRL(o.priceCents)}</span>
              </label>
            ))}
          </div>
        </section>

        {message && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{message}</p>}

        {!order && (
          <button
            type="submit"
            disabled={creating || !serviceId}
            className="w-full rounded-lg bg-brand px-4 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {creating ? "Aguarde…" : "Ir para o pagamento"}
          </button>
        )}

        {order && (
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-lg font-semibold">Pagamento</h2>
            {publicKey ? (
              <PaymentStep
                publicKey={publicKey}
                orderId={order.orderId}
                totalCents={order.totalCents}
                email={form.email}
                onPaid={() => {
                  clear();
                  router.push(`/pedido/${order.orderId}`);
                }}
              />
            ) : (
              <p className="text-sm text-red-700">NEXT_PUBLIC_MP_PUBLIC_KEY não configurada.</p>
            )}
          </section>
        )}
      </form>

      <aside className="h-fit rounded-xl border border-slate-200 bg-white p-5 lg:sticky lg:top-6">
        <h2 className="mb-4 text-lg font-semibold">Resumo</h2>
        <ul className="space-y-3">
          {items.map(({ line, product }) => (
            <li key={product.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="flex-1">{product.name}</span>
              <span className="flex items-center gap-1">
                <button type="button" className="h-7 w-7 rounded border" onClick={() => setQuantity(product.id, line.quantity - 1)} aria-label="Diminuir">−</button>
                <span className="w-6 text-center">{line.quantity}</span>
                <button type="button" className="h-7 w-7 rounded border" onClick={() => setQuantity(product.id, line.quantity + 1)} aria-label="Aumentar">+</button>
              </span>
              <span className="w-20 text-right">{formatBRL(product.priceCents * line.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1 border-t pt-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatBRL(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Frete</dt><dd>{shipping ? formatBRL(shipping.priceCents) : "—"}</dd></div>
          <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{formatBRL(subtotal + (shipping?.priceCents ?? 0))}</dd></div>
        </dl>
      </aside>
    </div>
  );
}
