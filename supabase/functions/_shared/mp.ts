import { createClient } from "npm:@supabase/supabase-js@2";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/mercadopago";
export const PRECOS = { avulso: 14.9, pro: 39.9 } as const;
export const NOMES = { avulso: "Blinscopo Passe Avulso (3 contratos)", pro: "Blinscopo Plano Pro (30 dias)" } as const;

export const admin = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

export async function mercadopago(path: string, init: { method?: string; body?: unknown; idempotencyKey?: string } = {}) {
  const key = Deno.env.get("LOVABLE_API_KEY"), conn = Deno.env.get("MERCADOPAGO_CONNECTION_KEY");
  if (!key || !conn) throw new Error("Mercado Pago não configurado");
  const r = await fetch(`${GATEWAY_URL}/${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${key}`, "X-Connection-Api-Key": conn, "Content-Type": "application/json",
      ...(init.idempotencyKey ? { "X-Idempotency-Key": init.idempotencyKey } : {}),
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  const text = await r.text();
  if (!r.ok) { console.error(`MP ${path} [${r.status}]: ${text}`); const e: any = new Error(`Mercado Pago [${r.status}]: ${text}`); e.status = r.status; throw e; }
  return JSON.parse(text);
}

/** Fetch an MP payment and apply it to our order. Idempotent. */
export async function confirmPayment(paymentId: string) {
  const db = admin();
  const p = await mercadopago(`v1/payments/${paymentId}`);
  const orderId = p.external_reference;
  if (!orderId) return "ignored";
  const { data: o } = await db.from("pagamentos").select("*").eq("id", orderId).maybeSingle();
  if (!o) return "ignored";
  const pid = String(p.id);
  if (p.status === "approved" && p.currency_id === "BRL" &&
      Math.round(Number(p.transaction_amount) * 100) === Math.round(Number(o.valor) * 100)) {
    const { error } = await db.rpc("fulfil_pagamento", { _id: o.id, _mp_id: pid });
    if (error) throw error;
    return "paid";
  }
  if (p.status === "refunded" || p.status === "charged_back") {
    const { error } = await db.rpc("refund_pagamento", { _id: o.id, _mp_id: pid });
    if (error) throw error;
    return "refunded";
  }
  return p.status;
}

export async function confirmByOrder(orderId: string) {
  const r = await mercadopago(`v1/payments/search?external_reference=${orderId}&sort=date_created&criteria=desc`);
  for (const p of r.results ?? []) if (p.status === "approved") return confirmPayment(String(p.id));
  return "pending";
}
