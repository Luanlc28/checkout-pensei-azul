import { crmCheck, crmEnabled } from "@/lib/crm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Teste do CRM | Pensei Azul", robots: { index: false } };

/** Mostra se o checkout consegue falar com o CRM (senha e endereço certos). Protegida pelo login do /admin. */
export default async function CrmCheckPage() {
  const r = await crmCheck();
  return (
    <main className="mx-auto max-w-xl p-8 font-sans">
      <h1 className="mb-4 text-xl font-bold">Conexão com o CRM</h1>
      <p className="mb-2">Integração no checkout: {crmEnabled() ? "LIGADA" : "PAUSADA"}</p>
      {r.ok ? (
        <p className="text-green-400">
          OK: o CRM respondeu. Estoque disponível: {String(r.stock)} · Lista de espera: {String(r.waitlist)}
        </p>
      ) : (
        <p className="text-red-400">ERRO: {r.error}</p>
      )}
    </main>
  );
}
