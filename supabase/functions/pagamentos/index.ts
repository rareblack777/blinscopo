import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import {
  admin,
  mercadopago,
  confirmByOrder,
  syncSubscription,
  PRECOS,
  NOMES,
} from "../_shared/mp.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

const PUBLISHED = "https://blinscopo.lovable.app";
const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    produto: z.enum(["avulso", "pro"]),
    metodo: z.enum(["pix", "cartao"]),
    origin: z.string().max(200).optional(),
  }),
  z.object({
    action: z.literal("status"),
    id: z.string().uuid(),
    force: z.boolean().optional(),
  }),
]);

function returnOrigin(origin?: string) {
  try {
    const url = new URL(origin ?? "");
    if (url.protocol === "https:" && url.host === "blinscopo.lovable.app" && !url.host.includes("--")) {
      return url.origin;
    }
  } catch { /* use the published origin */ }
  return PUBLISHED;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const db = admin();
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return json({ error: "Não autenticado" }, 401);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: "Dados inválidos" }, 400);
    const body = parsed.data;

    if (body.action === "create") {
      if (!user.email) return json({ error: "Sua conta precisa de um e-mail válido para pagar" }, 400);
      const valor = PRECOS[body.produto];
      const { data: order, error } = await db.from("pagamentos")
        .insert({ user_id: user.id, produto: body.produto, metodo: body.metodo, valor })
        .select().single();
      if (error) throw error;

      const notificationUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/mercadopago-webhook`;
      const backUrl = `${returnOrigin(body.origin)}/?pagamento=${order.id}`;

      try {
        if (body.metodo === "pix") {
          const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
          const payment = await mercadopago("v1/payments", {
            method: "POST",
            idempotencyKey: `pix-${order.id}-1`,
            body: {
              transaction_amount: valor,
              payment_method_id: "pix",
              description: body.produto === "pro" ? `${NOMES.pro} (30 dias, sem renovação)` : NOMES[body.produto],
              external_reference: order.id,
              notification_url: notificationUrl,
              date_of_expiration: expiresAt,
              payer: { email: user.email },
            },
          });
          const transaction = payment.point_of_interaction?.transaction_data ?? {};
          const pixExpiresAt = payment.date_of_expiration ?? expiresAt;
          await db.from("pagamentos").update({
            mp_payment_id: String(payment.id),
            pix_qr_code: transaction.qr_code,
            pix_qr_base64: transaction.qr_code_base64,
            pix_expires_at: pixExpiresAt,
          }).eq("id", order.id);
          return json({
            id: order.id,
            pix_qr_code: transaction.qr_code,
            pix_qr_base64: transaction.qr_code_base64,
            expires_at: pixExpiresAt,
          });
        }

        if (body.produto === "pro") {
          const subscription = await mercadopago("preapproval", {
            method: "POST",
            idempotencyKey: `sub-${order.id}-1`,
            body: {
              reason: NOMES.pro,
              external_reference: order.id,
              payer_email: user.email,
              back_url: backUrl,
              status: "pending",
              auto_recurring: {
                frequency: 1,
                frequency_type: "months",
                transaction_amount: valor,
                currency_id: "BRL",
              },
            },
          });
          await db.from("pagamentos").update({
            checkout_url: subscription.init_point,
            mp_preapproval_id: String(subscription.id),
          }).eq("id", order.id);
          return json({ id: order.id, checkout_url: subscription.init_point, assinatura: true });
        }

        const preference = await mercadopago("checkout/preferences", {
          method: "POST",
          idempotencyKey: `pref-${order.id}-1`,
          body: {
            items: [{ title: NOMES[body.produto], quantity: 1, unit_price: valor, currency_id: "BRL" }],
            external_reference: order.id,
            notification_url: notificationUrl,
            payer: { email: user.email },
            back_urls: { success: backUrl, pending: backUrl, failure: backUrl },
            auto_return: "approved",
          },
        });
        await db.from("pagamentos").update({ checkout_url: preference.init_point }).eq("id", order.id);
        return json({ id: order.id, checkout_url: preference.init_point });
      } catch (providerError) {
        await db.from("pagamentos").update({ status: "failed" }).eq("id", order.id);
        throw providerError;
      }
    }

    const { data: order } = await db.from("pagamentos").select("*")
      .eq("id", body.id).eq("user_id", user.id).maybeSingle();
    if (!order) return json({ error: "Pagamento não encontrado" }, 404);

    const lastCheck = order.last_check_at ? new Date(order.last_check_at).getTime() : 0;
    if (!body.force && Date.now() - lastCheck < 5000) {
      return json({ status: order.status });
    }
    await db.from("pagamentos").update({ last_check_at: new Date().toISOString() }).eq("id", order.id);

    if (order.mp_preapproval_id) {
      const status = await syncSubscription(order.mp_preapproval_id);
      return json({ status });
    }
    if (order.status !== "pending") return json({ status: order.status });

    const result = await confirmByOrder(order.id);
    return json({ status: result === "paid" ? "paid" : result === "pending" ? "pending" : result });
  } catch (error: any) {
    console.error(error);
    return json({
      error: "Não foi possível processar o pagamento",
      details: error.message ?? "Erro inesperado",
    }, Number(error.status) >= 400 && Number(error.status) < 600 ? Number(error.status) : 500);
  }
});
