import { confirmPayment } from "../_shared/mp.ts";

Deno.serve(async (req) => {
  const url = new URL(req.url);
  let body: any = {};
  try { body = await req.json(); } catch { /* query-only */ }
  const type = url.searchParams.get("type") ?? body.type;
  const topic = url.searchParams.get("topic") ?? body.topic;
  let id: string | null = null;
  if (type === "payment") id = url.searchParams.get("data.id") ?? body?.data?.id ?? null;
  else if (topic === "payment") id = url.searchParams.get("id") ?? body?.resource ?? null;
  id = id != null ? String(id) : null;
  if (!id || !/^\d+$/.test(id)) return new Response("ok");
  try {
    await confirmPayment(id);
    return new Response("ok");
  } catch (e: any) {
    if (e.status === 404) return new Response("ok");
    console.error(e);
    return new Response("error", { status: 500 });
  }
});
