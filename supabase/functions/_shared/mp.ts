import { createClient } from "npm:@supabase/supabase-js@2";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/mercadopago";
export const PRECOS = { avulso: 14.9, pro: 39.9 } as const;
export const NOMES = {
  avulso: "Blinscopo Passe Avulso (3 contratos)",
  pro: "Blinscopo Pro Mensal",
} as const;

export const admin = () => createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

export async function mercadopago(
  path: string,
  init: { method?: string; body?: unknown; idempotencyKey?: string } = {},
) {
  const key = Deno.env.get("LOVABLE_API_KEY");
  const conn = Deno.env.get("MERCADOPAGO_CONNECTION_KEY");
  if (!key || !conn) throw new Error("Mercado Pago não configurado");

  const response = await fetch(`${GATEWAY_URL}/${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      "X-Connection-Api-Key": conn,
      "Content-Type": "application/json",
      ...(init.idempotencyKey ? { "X-Idempotency-Key": init.idempotencyKey } : {}),
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  const text = await response.text();
  if (!response.ok) {
    console.error(`Mercado Pago ${path} [${response.status}]: ${text}`);
    const error: any = new Error(`Mercado Pago [${response.status}]: ${text}`);
    error.status = response.status;
    throw error;
  }
  return JSON.parse(text);
}

/** Fetch an MP payment and apply it to our one-off order. Idempotent. */
export async function confirmPayment(paymentId: string) {
  const db = admin();
  const payment = await mercadopago(`v1/payments/${paymentId}`);
  const orderId = payment.external_reference;
  if (!orderId) return "ignored";

  const { data: order } = await db.from("pagamentos").select("*").eq("id", orderId).maybeSingle();
  if (!order) return "ignored";
  if (order.mp_preapproval_id) return syncSubscription(order.mp_preapproval_id);

  const paymentIdText = String(payment.id);
  const paidAmount = Number(payment.transaction_details?.total_paid_amount ?? payment.transaction_amount);
  if (
    payment.status === "approved" &&
    payment.currency_id === "BRL" &&
    Math.round(paidAmount * 100) === Math.round(Number(order.valor) * 100)
  ) {
    const { error } = await db.rpc("fulfil_pagamento", { _id: order.id, _mp_id: paymentIdText });
    if (error) throw error;
    return "paid";
  }

  if (payment.status === "refunded" || payment.status === "charged_back") {
    const { error } = await db.rpc("refund_pagamento", { _id: order.id, _mp_id: paymentIdText });
    if (error) throw error;
    return "refunded";
  }
  return payment.status;
}

export async function confirmByOrder(orderId: string) {
  const result = await mercadopago(
    `v1/payments/search?external_reference=${orderId}&sort=date_created&criteria=desc`,
  );
  for (const payment of result.results ?? []) {
    if (payment.status === "approved") return confirmPayment(String(payment.id));
  }
  return "pending";
}

/** Read the subscription from MP before changing local access. */
export async function syncSubscription(preapprovalId: string) {
  const subscription = await mercadopago(`preapproval/${preapprovalId}`);
  const orderId = subscription.external_reference;
  if (!orderId) return "ignored";

  const db = admin();
  const { data: order } = await db.from("pagamentos").select("*").eq("id", orderId).maybeSingle();
  if (!order || order.produto !== "pro" || order.metodo !== "cartao") return "ignored";

  const amount = Number(subscription.auto_recurring?.transaction_amount);
  const currency = subscription.auto_recurring?.currency_id;
  if (Math.round(amount * 100) !== Math.round(PRECOS.pro * 100) || currency !== "BRL") {
    throw new Error("Valor ou moeda da assinatura não confere com o Plano Pro");
  }

  const status = String(subscription.status ?? "pending");
  if (!["pending", "authorized", "paused", "cancelled"].includes(status)) return "ignored";

  const { data: synced, error } = await db.rpc("sync_preapproval", {
    _id: order.id,
    _preapproval_id: String(subscription.id ?? preapprovalId),
    _status: status,
    _next_payment_date: subscription.next_payment_date ?? null,
  });
  if (error) throw error;
  if (!synced) throw new Error("Pedido da assinatura não pôde ser sincronizado");
  return status === "authorized" ? "paid" : status;
}

export async function syncAuthorizedPayment(authorizedPaymentId: string) {
  const payment = await mercadopago(`authorized_payments/${authorizedPaymentId}`);
  const preapprovalId = String(payment.preapproval_id ?? "");
  if (!/^[a-zA-Z0-9]+$/.test(preapprovalId)) throw new Error("Assinatura do pagamento não identificada");
  return syncSubscription(preapprovalId);
}
