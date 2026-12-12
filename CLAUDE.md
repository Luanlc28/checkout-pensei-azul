# Checkout PenseiAzul — contexto para o Claude Code

Página de venda + checkout do **Caderno PenseiAzul Edição 001** (Drop 001). Este arquivo é o
"passa-bastão": o que já foi decidido, onde está cada coisa e o que falta. Responda em português.

## Stack e serviços

- **Next.js 15 (App Router) + React 19 + Tailwind 4 + TypeScript**, hospedado na **Vercel**
  (time `lc28`, projeto `checkout-pensei-azul`). Cada push na `main` publica sozinho.
  Domínio oficial: https://www.penseiazul.com.br (penseiazul.com.br e *.vercel.app redirecionam pra ele). A lista de espera/CRM fica em outro domínio (decisão do dono).
- **Supabase** (org "Luanlc28's Org"):
  - `penseiazul-loja` (ref `alkfcbiehanttlcuolxe`, **São Paulo**) — banco da loja. Destino oficial.
  - "Luanlc28's Project" (ref `eiczybigaqyilmhdyley`, EUA) — tem outros sistemas do dono e uma
    cópia antiga das tabelas `pa_*`. Confirmar na Vercel qual está conectado antes de mexer;
    as migrações foram aplicadas nos dois. Não apagar as `pa_*` antigas sem o dono autorizar.
- **Stripe** — Payment Element (cartão, Pix, Apple/Google Pay) dentro do site, via API REST (sem SDK npm). O id do PaymentIntent fica nas colunas antigas `mp_payment_id`/`mp_status`.
- **Melhor Envio** — cotação de frete (Correios PAC/SEDEX) e compra de etiqueta com saldo pré-pago.
  Token ainda não existe; sem token o frete usa valores de TESTE (em produção só com `MODO_TESTE=true`).
- **CRM** — projeto Lovable **"Penseiazul"** (id `327ec530-8065-4dc1-9f52-474066f31d16`, workspace
  "gabrielferrreira's Lovable"): lista de espera, leads, analytics, financeiro, estoque. Banco próprio.

## Regras de negócio fixas (não mudar sem o dono pedir)

- Kits (`src/lib/kits.ts`): 1 caderno + 1 caneta **R$ 68,68** · 2 + 2 canetas **R$ 63,63/un = R$ 127,26**
  · 3 + 3 canetas **R$ 58,58/un = R$ 175,74** ("MELHOR VALOR"). Uma caneta por caderno, sem custo extra.
  Cadernos avulsos: botões − / + abaixo do kit de 3 (só caderno, sem caneta; continuam 3 canetas), R$ 58,58/un, até 10 cadernos
  no total (`MAX_NOTEBOOKS`). `kit` no pedido = nº total de cadernos.
  Nos cartões de kit aparece só o preço por caderno; o total aparece no resumo do pedido.
  Sem descontos extras. Preço e frete são sempre recalculados no servidor.
- Trocar de kit limpa a cotação de frete (peso/caixa mudam).
- **Drop 001**: abre sábado 12/12 00h00 (`NEXT_PUBLIC_DROP_OPENS_AT`, `src/lib/drop.ts`); antes disso a vitrine
  mostra contagem regressiva e `/api/pedidos` recusa (quem entrou no `/admin` ganha cookie `pa_early` e compra
  antes, para testes; previews da Vercel sempre abertos). Lote de 300. Estoque 0 → vitrine e checkout viram
  "Esgotado" com link para a lista de espera (`NEXT_PUBLIC_WAITLIST_URL`) e o servidor trava novos pedidos.
- Oferta extra no fim do checkout: **+2 canetas brancas por R$ 9,90** (começa desmarcada).
- Avisos "Fulano acabou de garantir o kit N": só compras pagas reais, só o primeiro nome (`/api/drop/recentes`).
- Edição Fundador e assinatura na capa foram **removidas** (10/12). As colunas antigas ficam no banco sem uso.
- Estoque inicial: 300 cadernos. Com o CRM ligado, o estoque oficial é o do CRM.
- Peso/medidas: cadastrados por kit em `/admin` (tabela `pa_kit_packages`); sem cadastro valem as
  medidas PROVISÓRIAS de `src/lib/package.ts`.

## Fluxo

1. `/` vitrine → escolhe kit → `/checkout?kit=N` (kit na URL + localStorage; UTMs guardadas).
2. Abertura VIP (`VipIntro.tsx`): capa do caderno → pessoa vira a página → caneta escreve
   "Boas-vindas! … E isso é só o começo." em folha azul `#021EE4` com escrita branca (igual ao
   caderno real) → cortina sobe. Aparece na primeira visita do aparelho, na vitrine ou no checkout (`localStorage pa_vip`).
3. `POST /api/frete/cotar` → `POST /api/pedidos` (cria pedido `pa_orders`) → `POST /api/pagamentos`
   (cria PaymentIntent, devolve client_secret) → Payment Element.
4. `POST /api/webhooks/stripe` (assinatura `Stripe-Signature`; sempre reconsulta o PaymentIntent) →
   pago: envio ao CRM, baixa de estoque, compra da etiqueta.
5. `/pedido/[id]` mostra status/Pix; `/admin` (Basic Auth `ADMIN_USER`/`ADMIN_PASSWORD`) lista
   pedidos, etiquetas, estoque e caixas.

## Integração com o CRM (Lovable)

- **LIGADA em 11/12** (`CRM_PAUSED = false` em `src/lib/crm.ts`), senha confirmada em `/admin/crm`. O estoque oficial é o
  do CRM (300 no lote, acertado em 11/12); reserva antes do pagamento e baixa no pedido pago ficam no CRM. O CRM só aceita `kit` 1-3: pedido com cadernos avulsos vai como kit 3 + `notebooks` com o total.

- Checkout → `POST {CRM_SYNC_URL}` (rota `/api/public/checkout-sync` no CRM), corpo JSON assinado:
  `X-Checkout-Timestamp` + `X-Checkout-Signature = hex(HMAC-SHA256(segredo, "${ts}.${corpo}"))`.
  Tipos: `stock.get`, `stock.reserve`, `stock.release`, `waitlist.count` e `order.upsert` (ver `src/lib/crm.ts`). O CRM faz tudo numa função SQL
  idempotente `checkout_apply_order`: pedido em `orders`, lead (mesmo WhatsApp) → "Comprou",
  receita em "Vendas de produtos", baixa de estoque `caderno-001`. Nunca rebaixa um pedido pago.
- As mudanças do CRM foram feitas num **rascunho (draft) do Lovable** "Integração com o checkout"
  — o dono prefere revisar rascunhos antes de publicar (cada pedido ao agente do Lovable gasta créditos).

## Convenções

- Visual: navy `#050719`, azul elétrico `#0738fa`, folha do caderno `#021EE4`; títulos/preços em
  Fredoka (aproxima a fonte própria "Penseiazul Typeface", que só existe em imagem); escrita à mão
  em Caveat. Logos em `public/img` e `brand/`.
- Animações: transform/opacity, easing forte, respeitar `prefers-reduced-motion`.
  **Safari**: ao animar `transform`, use a MESMA lista de funções nos dois estados
  (já deu bug do caderno "parado" no meio da tela no iPhone).
- Testar em celular comum, **iPhone Pro e Pro Max** (pedido do dono) e computador. Playwright aqui
  roda só Chromium; problemas de Safari precisam ser confirmados no iPhone do dono.
- Nunca colocar chaves no código nem pedir no chat: tudo em variáveis da Vercel (ver `.env.example`).
- O dono tem preferido envio direto na `main`.

## Feito em 11/12 (véspera da abertura)

- Stripe em produção (conta "Pensei Azul"): webhook live em `https://www.penseiazul.com.br/api/webhooks/stripe`
  (payment_intent.succeeded/payment_failed/canceled, charge.refunded); domínio www.penseiazul.com.br ativo para Apple/Google Pay.
- Domínio oficial www.penseiazul.com.br; CRM ligado e estoque 300 nos dois lados.

## Pendências (em 30/11/2026)

1. **Stripe**: hoje com chaves de TESTE. Para vender: chaves live (`pk_live_`/`sk_live_`), webhook live
   `https://<domínio>/api/webhooks/stripe` + `STRIPE_WEBHOOK_SECRET`, e domínios de forma de pagamento
   (Apple Pay) cadastrados também no modo live.
2. **CRM**: aceitar e publicar o rascunho no Lovable; criar o mesmo segredo em `CHECKOUT_SYNC_SECRET`
   (Lovable) e `CRM_SYNC_SECRET` (Vercel, ainda não existe); conferir `CRM_SYNC_URL`; redeploy.
3. **Supabase São Paulo**: confirmar que a Vercel aponta para `penseiazul-loja`.
4. **Melhor Envio**: token, `MELHOR_ENVIO_USER_AGENT`, dados do remetente (`SENDER_*`), CEP de
   origem, saldo na carteira. Depois remover `MODO_TESTE`.
5. **Peso e medidas** da caixa pronta de cada kit (o Gabriel vai pesar) → cadastrar em `/admin`.
6. **Domínio** da loja e `NEXT_PUBLIC_SITE_URL`.
7. `ADMIN_USER` / `ADMIN_PASSWORD` na Vercel (sem eles o `/admin` fica fechado).
8. Fonte oficial Penseiazul em arquivo (.otf/.woff2), se existir, para trocar `--font-display`.
