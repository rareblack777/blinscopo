import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { admin, mercadopago, confirmByOrder, PRECOS, NOMES } from "../_shared/mp.ts";

const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const PUBLISHED = "https://blinscopo.lovable.app";
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), produto: z.enum(["avulso", "pro"]), metodo: z.enum(["pix", "cartao"]), origin: z.string().max(200).optional() }),
  z.object({ action: z.literal("status"), id: z.string().uuid(), force: z.boolean().optional() }),
]);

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
      const valor = PRECOS[body.produto];
      const { data: o, error } = await db.from("pagamentos")
        .insert({ user_id: user.id, produto: body.produto, metodo: body.metodo, valor }).select().single();
      if (error) throw error;
      const notification_url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/mercadopago-webhook`;
      if (body.metodo === "pix") {
        const p = await mercadopago("v1/payments", {
          method: "POST", idempotencyKey: `pix-${o.id}-1`,
          body: { transaction_amount: valor, payment_method_id: "pix", description: NOMES[body.produto],
            external_reference: o.id, notification_url, payer: { email: user.email } },
        });
        const td = p.point_of_interaction?.transaction_data ?? {};
        await db.from("pagamentos").update({ mp_payment_id: String(p.id), pix_qr_code: td.qr_code, pix_qr_base64: td.qr_code_base64 }).eq("id", o.id);
        return json({ id: o.id, pix_qr_code: td.qr_code, pix_qr_base64: td.qr_code_base64 });
      }
      let base = PUBLISHED;
      try { const u = new URL(body.origin ?? ""); if (u.protocol === "https:" && u.host === "blinscopo.lovable.app") base = u.origin; } catch { /* use published */ }
      const back = `${base}/?pagamento=${o.id}`;
      const pref = await mercadopago("checkout/preferences", {
        method: "POST", idempotencyKey: `pref-${o.id}-1`,
        body: { items: [{ title: NOMES[body.produto], quantity: 1, unit_price: valor, currency_id: "BRL" }],
          external_reference: o.id, notification_url, payer: { email: user.email },
          back_urls: { success: back, pending: back, failure: back }, auto_return: "approved" },
      });
      await db.from("pagamentos").update({ checkout_url: pref.init_point }).eq("id", o.id);
      return json({ id: o.id, checkout_url: pref.init_point });
    }

    const { data: o } = await db.from("pagamentos").select("*").eq("id", body.id).eq("user_id", user.id).maybeSingle();
    if (!o) return json({ error: "Pagamento não encontrado" }, 404);
    if (o.status !== "pending") return json({ status: o.status });
    const last = o.last_check_at ? new Date(o.last_check_at).getTime() : 0;
    if (!body.force && Date.now() - last < 15000) return json({ status: "pending" });
    await db.from("pagamentos").update({ last_check_at: new Date().toISOString() }).eq("id", o.id);
    const r = await confirmByOrder(o.id);
    return json({ status: r === "paid" ? "paid" : "pending" });
  } catch (e: any) {
    console.error(e);
    return json({ error: e.message ?? "Erro" }, 500);
  }
});
