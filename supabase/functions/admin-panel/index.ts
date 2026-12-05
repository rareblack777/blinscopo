import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";

const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const uuid = z.string().uuid();
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("overview") }),
  z.object({ action: z.literal("suspend"), userId: uuid }),
  z.object({ action: z.literal("reactivate"), userId: uuid }),
  z.object({ action: z.literal("delete"), userId: uuid }),
  z.object({ action: z.literal("grant_vip"), userId: uuid }),
  z.object({ action: z.literal("revoke_vip"), userId: uuid }),
  z.object({
    action: z.literal("transfer"),
    userId: uuid,
    password: z.string().min(1).max(200),
    confirmText: z.literal("TRANSFERIR"),
    confirmEmail: z.string().email().max(255),
  }),
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: "Não autenticado" }, 401);
    const { data: isAdmin } = await admin.rpc("has_role", { _user_id: user.id, _role: "admin" });
    if (!isAdmin) return json({ error: "Sem permissão" }, 403);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: "Dados inválidos", fields: parsed.error.flatten() }, 400);
    const body = parsed.data;

    if (body.action === "overview") {
      const users: any[] = [];
      for (let page = 1; page < 50; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw error;
        users.push(...data.users);
        if (data.users.length < 1000) break;
      }
      const [{ data: contratos }, { data: clientes }, { data: modulos }, { data: roles }, { data: profiles }, { data: courtesies }] = await Promise.all([
        admin.from("contratos").select("user_id, valor_total, created_at, titulo"),
        admin.from("clientes").select("user_id"),
        admin.from("modulos_escopo").select("user_id"),
        admin.from("user_roles").select("user_id, role").eq("role", "admin"),
        admin.from("profiles").select("id, plan_type, pro_until, avulso_credits"),
        admin.from("vip_courtesies").select("user_id"),
      ]);
      const count = (rows: any[] | null, id: string) => (rows || []).filter((r) => r.user_id === id).length;
      const adminIds = new Set((roles || []).map((r) => r.user_id));
      const now = Date.now();
      const contas = users.map((u) => ({
        id: u.id,
        email: u.email,
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at,
        suspenso: !!u.banned_until && new Date(u.banned_until).getTime() > now,
        admin: adminIds.has(u.id),
        vip_courtesy: (courtesies || []).some((c) => c.user_id === u.id),
        plan_type: profiles?.find((p) => p.id === u.id)?.plan_type ?? "free",
        pro_until: profiles?.find((p) => p.id === u.id)?.pro_until ?? null,
        avulso_credits: profiles?.find((p) => p.id === u.id)?.avulso_credits ?? 0,
        contratos: count(contratos, u.id),
        clientes: count(clientes, u.id),
        modulos: count(modulos, u.id),
        valor: (contratos || []).filter((c) => c.user_id === u.id).reduce((s, c) => s + Number(c.valor_total || 0), 0),
      }));
      const d30 = now - 30 * 864e5;
      const recentes = [...(contratos || [])]
        .sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8)
        .map((c) => ({ ...c, email: users.find((u) => u.id === c.user_id)?.email ?? "—" }));
      return json({
        metricas: {
          usuarios: users.length,
          ativos30d: users.filter((u) => u.last_sign_in_at && new Date(u.last_sign_in_at).getTime() > d30).length,
          novos30d: users.filter((u) => new Date(u.created_at).getTime() > d30).length,
          suspensos: contas.filter((c) => c.suspenso).length,
          contratos: (contratos || []).length,
          clientes: (clientes || []).length,
          modulos: (modulos || []).length,
          volume: (contratos || []).reduce((s, c) => s + Number(c.valor_total || 0), 0),
        },
        contas,
        recentes,
      });
    }

    if (body.userId === user.id) return json({ error: "Ação não permitida na sua própria conta" }, 400);

    if (body.action === "grant_vip" || body.action === "revoke_vip") {
      const { data: target, error: targetError } = await admin.auth.admin.getUserById(body.userId);
      if (targetError || !target?.user) return json({ error: "Usuário não encontrado" }, 404);
      const { data: targetAdmin, error: roleError } = await admin.rpc("has_role", { _user_id: body.userId, _role: "admin" });
      if (roleError) throw roleError;
      if (targetAdmin) return json({ error: "Administradores já possuem isenção total" }, 400);
      if (body.action === "grant_vip") {
        const { error: profileError } = await admin.from("profiles").upsert({ id: body.userId }, { onConflict: "id", ignoreDuplicates: true });
        if (profileError) throw profileError;
        const { error } = await admin.from("vip_courtesies").upsert({ user_id: body.userId, granted_by: user.id });
        if (error) throw error;
      } else {
        const { error } = await admin.from("vip_courtesies").delete().eq("user_id", body.userId);
        if (error) throw error;
      }
      return json({ ok: true });
    }

    if (body.action === "suspend" || body.action === "reactivate") {
      const { error } = await admin.auth.admin.updateUserById(body.userId, {
        ban_duration: body.action === "suspend" ? "876000h" : "none",
      } as any);
      if (error) throw error;
      return json({ ok: true });
    }

    if (body.action === "delete") {
      for (const t of ["contratos", "clientes", "modulos_escopo", "configuracoes"]) {
        await admin.from(t).delete().eq("user_id", body.userId);
      }
      const { error } = await admin.auth.admin.deleteUser(body.userId);
      if (error) throw error;
      return json({ ok: true });
    }

    // transfer
    const { data: target } = await admin.auth.admin.getUserById(body.userId);
    if (!target?.user) return json({ error: "Usuário não encontrado" }, 404);
    if ((target.user.email || "").toLowerCase() !== body.confirmEmail.toLowerCase())
      return json({ error: "O e-mail digitado não confere com o do novo dono" }, 400);
    if (target.user.banned_until && new Date(target.user.banned_until).getTime() > Date.now())
      return json({ error: "Reative a conta antes de transferir" }, 400);
    const check = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
    const { error: pwErr } = await check.auth.signInWithPassword({ email: user.email!, password: body.password });
    if (pwErr) return json({ error: "Senha incorreta" }, 401);
    await check.auth.signOut();

    const { error: insErr } = await admin.from("user_roles").upsert(
      { user_id: body.userId, role: "admin" }, { onConflict: "user_id,role" });
    if (insErr) throw insErr;
    const { error: delErr } = await admin.from("user_roles").delete().eq("user_id", user.id).eq("role", "admin");
    if (delErr) throw delErr;
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: "Erro interno" }, 500);
  }
});
