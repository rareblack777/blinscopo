import { confirmPayment, syncAuthorizedPayment, syncSubscription } from "../_shared/mp.ts";

Deno.serve(async (req) => {
  const url = new URL(req.url);
  let body: any = {};
  try { body = await req.json(); } catch { /* query-only notification */ }

  const type = url.searchParams.get("type") ?? body.type;
  const topic = url.searchParams.get("topic") ?? body.topic;
  const dataId = url.searchParams.get("data.id") ?? body?.data?.id;

  try {
    if (type === "subscription_preapproval") {
      const id = dataId != null ? String(dataId) : null;
      if (!id || !/^[a-zA-Z0-9]+$/.test(id)) return new Response("ok");
      await syncSubscription(id);
      return new Response("ok");
    }

    if (type === "subscription_authorized_payment") {
      const id = dataId != null ? String(dataId) : null;
      if (!id || !/^\d+$/.test(id)) return new Response("ok");
      await syncAuthorizedPayment(id);
      return new Response("ok");
    }

    let id: string | null = null;
    if (type === "payment") id = dataId != null ? String(dataId) : null;
    else if (topic === "payment") id = url.searchParams.get("id");
    if (!id || !/^\d+$/.test(id)) return new Response("ok");

    await confirmPayment(id);
    return new Response("ok");
  } catch (error: any) {
    if (error.status === 404 && type !== "subscription_authorized_payment") return new Response("ok");
    console.error(error);
    return new Response("error", { status: 500 });
  }
});
