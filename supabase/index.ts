import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const secret = Deno.env.get("BOOTSTRAP_SECRET");
  if (!secret || req.headers.get("x-bootstrap-secret") !== secret) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return Response.json({ error: "Secrets não configurados" }, { status: 500 });

  const body = await req.json().catch(() => ({}));
  if (typeof body.email !== "string" || !/^[^@]+@[^@]+\.[^@]+$/.test(body.email)) {
    return Response.json({ error: "Email inválido" }, { status: 400 });
  }

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: users, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) return Response.json({ error: listError.message }, { status: 500 });
  const user = users.users.find(u => u.email?.toLowerCase() === body.email.toLowerCase());
  if (!user) return Response.json({ error: "Crie primeiro a conta normal e confirme o email." }, { status: 404 });

  const { error } = await admin.from("profiles").update({ role: "admin" }).eq("id", user.id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true, message: "Administrador configurado. Desactive imediatamente a função e remova BOOTSTRAP_SECRET." });
});
