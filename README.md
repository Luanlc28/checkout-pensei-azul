# Checkout Pensei Azul

Vitrine + checkout transparente da loja Pensei Azul (Next.js na Vercel).

- **Pagamento:** Mercado Pago Payment Brick (Pix, cartão de crédito e débito), dentro do site.
- **Frete:** calculado pelo CEP via Melhor Envio (Correios PAC e SEDEX).
- **Etiqueta:** quando o pagamento é aprovado, o webhook compra a etiqueta com o saldo do Melhor Envio e ela aparece pronta para imprimir em `/admin`.
- **Pedidos:** Supabase, tabela `pa_orders` (`supabase/migrations/0001_pa_orders.sql`).

## Fluxo

1. Cliente escolhe produtos (`/`) e vai para `/checkout`.
2. Digita o CEP: endereço é preenchido (ViaCEP) e o frete é cotado (`POST /api/frete`).
3. "Ir para o pagamento" cria o pedido (`POST /api/pedidos`). Preço e frete são recalculados no servidor.
4. Payment Brick envia o pagamento (`POST /api/pagamentos`). O valor cobrado vem do pedido salvo.
5. Mercado Pago chama `POST /api/webhooks/mercadopago`. O servidor confere o pagamento direto na API do Mercado Pago, marca o pedido como pago e gera a etiqueta.
6. Em `/admin` você vê os pedidos e imprime as etiquetas.

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencha os valores
npm run dev
```

Sem `MELHOR_ENVIO_TOKEN`, o frete usa valores de teste (fora de produção).

## Antes de ir ao ar

- Trocar os produtos provisórios em `src/data/products.ts` (peso e medidas reais, embalado).
- Cores e logo da marca em `src/app/globals.css` e `src/components/Header.tsx`.
- Cadastrar as variáveis do `.env.example` na Vercel.
- No Mercado Pago, cadastrar o webhook `https://SEU-DOMINIO/api/webhooks/mercadopago` (evento Pagamentos) e copiar a assinatura secreta para `MP_WEBHOOK_SECRET`.
- No Melhor Envio, gerar o token com permissões de cotação, carrinho, compra, geração e impressão de etiquetas, e manter saldo na carteira.
