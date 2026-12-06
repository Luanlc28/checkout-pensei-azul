# Checkout Pensei Azul

Página de venda + checkout do Caderno PenseiAzul Edição 001 (Next.js na Vercel).

Kits (fixos em `src/lib/kits.ts`): 1 caderno + 1 caneta R$ 68,68 · 2 cadernos + 2 canetas R$ 63,63/un (R$ 127,26) · 3 cadernos + 3 canetas R$ 58,58/un (R$ 175,74). Uma caneta por caderno.

- **Pagamento:** Stripe Payment Element (cartão e Pix, conforme ativados no painel da Stripe), dentro do site.
- **Frete:** calculado pelo CEP via Melhor Envio (Correios PAC e SEDEX).
- **Etiqueta:** quando o pagamento é aprovado, o webhook compra a etiqueta com o saldo do Melhor Envio e ela aparece pronta para imprimir em `/admin`.
- **Pedidos e estoque:** Supabase, tabelas `pa_orders` e `pa_inventory` (`supabase/migrations/`).

## Edição Fundador (#1 a #50)

- Enquanto houver vagas, o checkout mostra "Assine o seu caderno" (opcional). A assinatura é guardada como desenho vetorial (SVG) no pedido.
- Os 50 primeiros pagamentos **aprovados** recebem o número de Fundador (#1 a #50), na ordem de aprovação (`pa_assign_founder`, sem número repetido).
- No `/admin`, a coluna "Fundador" mostra o número, a prévia da assinatura e o botão "Baixar SVG" para gravar na capa.

## CRM PenseiAzul (Lovable)

Com `CRM_SYNC_URL` e `CRM_SYNC_SECRET` configurados, cada pedido é enviado ao CRM (rota `/api/public/checkout-sync`, assinada com HMAC):
- o pedido aparece no Analytics do CRM (pendente → pago/cancelado/estornado);
- quando é pago: o lead com o mesmo WhatsApp vira "Comprou", entra uma receita em "Vendas de produtos" e o estoque de cadernos baixa no CRM;
- o estoque mostrado na loja vem do CRM. Se o CRM estiver fora do ar, a loja continua vendendo e o `/admin` mostra "Reenviar".

A origem do cliente (`utm_*` da URL) é guardada no navegador e vai junto com o pedido.

## Fluxo

1. Cliente escolhe o kit (`/`) e vai para `/checkout?kit=N` (kit salvo na URL e no navegador).
2. No checkout pode trocar de kit (cartões de upgrade + animação até o carrinho). Trocar o kit limpa o frete.
3. Digita o CEP: endereço é preenchido (ViaCEP) e o frete é cotado (`POST /api/frete/cotar`).
4. "Continuar para pagamento" cria o pedido (`POST /api/pedidos`). Preço e frete são recalculados no servidor.
5. `POST /api/pagamentos` cria o PaymentIntent da Stripe com o valor do pedido salvo; o Payment Element cobra no próprio checkout.
6. Stripe chama `POST /api/webhooks/stripe`. O servidor confere o PaymentIntent direto na API da Stripe, marca o pedido como pago, baixa o estoque e gera a etiqueta.
7. Em `/admin` você vê os pedidos e imprime as etiquetas.

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencha os valores
npm run dev
```

Sem `MELHOR_ENVIO_TOKEN`, o frete usa valores de teste (fora de produção).

## Antes de ir ao ar

- Peso e medidas reais da caixa de cada kit: cadastrar em `/admin` (até lá valem as medidas provisórias de `src/lib/package.ts`).
- Estoque: editável em `/admin` (começou com 250 cadernos).
- Fonte: títulos e preços usam Fredoka (arredondada, próxima da Penseiazul Typeface). Quando existir o arquivo da fonte oficial, trocar `--font-display` em `src/app/globals.css`.
- Logos em PNG (fundo transparente e fundo azul) ficam na pasta `brand/`.
- Cadastrar as variáveis do `.env.example` na Vercel.
- Na Stripe, ativar Pix e cartão em Configurações > Formas de pagamento, cadastrar o webhook `https://SEU-DOMINIO/api/webhooks/stripe` (eventos `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.canceled`, `charge.refunded`) e copiar o segredo para `STRIPE_WEBHOOK_SECRET`.
- No Melhor Envio, gerar o token com permissões de cotação, carrinho, compra, geração e impressão de etiquetas, e manter saldo na carteira.
