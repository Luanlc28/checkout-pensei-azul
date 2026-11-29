import { NextResponse, after } from "next/server";
import { z } from "zod";
import { paymentClient, orderStatusFromPayment } from "@/lib/mercadoPago";
import { createLabelForOrder } from "@/lib/labels";
import { takeStockForOrder } from "@/lib/stock";
import { syncOrderToCrm } from "@/lib/crm";
import { assignFounder } from "@/lib/founders";
import { db, ORDERS, type Order } from "@/lib/supabase";

const bodySchema = z.object({
  orderId: z.uuid(),
  formData: z.object({
    payment_method_id: z.string().min(1),
    token: z.string().optional(),
    installments: z.coerce.number().int().min(1).max(24).optional(),
    issuer_id: z.union([z.string(), z.number()]).optional(),
    payer: z
      .object({
        email: z.string().optional(),
        identification: z.object({ type: z.string(), number: z.string() }).optional(),
      })
      .optional(),
  }),
});

export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dados de pagamento inválidos" }, { status: 400 });
  const { orderId, formData } = parsed.data;

  const { data: order } = await db().from(ORDERS).select("*").eq("id", orderId).maybeSingle<Order>();
  if (!order) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
  if (order.status === "paid" || order.status === "refunded") {
    return NextResponse.json({ error: "Este pedido já foi pago" }, { status: 409 });
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const [firstName, ...rest] = order.customer_name.split(" ");
  const isPix = formData.payment_method_id === "pix";

  try {
    const payment = await paymentClient().create({
      body: {
        // Valor sempre vem do pedido salvo no banco, nunca do navegador.
        transaction_amount: order.total_cents / 100,
        description: `Pedido Pensei Azul ${order.id.slice(0, 8)}`,
        payment_method_id: formData.payment_method_id,
        ...(isPix
          ? {}
          : {
              token: formData.token,
              installments: formData.installments ?? 1,
              issuer_id: formData.issuer_id ? Number(formData.issuer_id) : undefined,
            }),
        payer: {
          email: formData.payer?.email || order.customer_email,
          first_name: firstName,
          last_name: rest.join(" ") || undefined,
          identification: formData.payer?.identification?.number
            ? formData.payer.identification
            : { type: "CPF", number: order.customer_cpf },
        },
        external_reference: order.id,
        // O Mercado Pago só aceita URL pública com https (não funciona em localhost).
        notification_url: siteUrl.startsWith("https://") ? `${siteUrl}/api/webhooks/mercadopago` : undefined,
        statement_descriptor: process.env.MP_STATEMENT_DESCRIPTOR || "PENSEIAZUL",
        additional_info: {
          items: order.items.filter((i) => i.unitCents > 0).map((i) => ({
            id: i.productId,
            title: i.name,
            quantity: i.quantity,
            unit_price: i.unitCents / 100,
          })),
          payer: { first_name: firstName, last_name: rest.join(" ") || undefined },
          shipments: {
            receiver_address: {
              zip_code: order.address.cep,
              street_name: order.address.street,
              street_number: order.address.number,
              city_name: order.address.city,
              state_name: order.address.state,
            },
          },
        },
      },
      requestOptions: { idempotencyKey: crypto.randomUUID() },
    });

    const status = orderStatusFromPayment(payment.status);
    await db()
      .from(ORDERS)
      .update({
        mp_payment_id: String(payment.id),
        mp_status: payment.status,
        mp_status_detail: payment.status_detail,
        payment_method: payment.payment_method_id,
        status,
      })
      .eq("id", order.id);

    // Cartão aprovado na hora: já gera a etiqueta (o webhook também tenta; a função não duplica).
    after(async () => {
      if (status === "paid") await assignFounder(order.id);
      await syncOrderToCrm(order.id);
      if (status === "paid") {
        await takeStockForOrder(order);
        await createLabelForOrder(order.id);
      }
    });

    return NextResponse.json({ paymentId: payment.id, status: payment.status, statusDetail: payment.status_detail });
  } catch (e) {
    console.error("Erro ao criar pagamento", e);
    return NextResponse.json({ error: "Não foi possível processar o pagamento" }, { status: 502 });
  }
}
