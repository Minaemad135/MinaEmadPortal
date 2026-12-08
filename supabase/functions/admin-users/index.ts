// Supabase Edge Function: admin-users
//
// Creates, updates and deletes accounts on behalf of a signed-in admin.
// The client cannot do this itself: creating auth users requires the
// service role key, and changing another user's password or email does
// too.
//
// Deploy (from the project root, with the Supabase CLI linked):
//   supabase functions deploy admin-users
//
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are
// provided automatically by hosted Supabase projects.
//
// Request body: { action, ...fields }
//   { action: "create", username, password, firstName, lastName, phone, roleId }
//   { action: "update", userId, username, firstName, lastName, phone }
//   { action: "password", userId, password }
//   { action: "delete", userId }

import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const EMAIL_DOMAIN = "mina.local";
const emailFor = (username: string) =>
  `${username.trim().toLowerCase()}@${EMAIL_DOMAIN}`;

const USERNAME_RE = /^[A-Za-z0-9._-]{3,11}$/;

const isAdminPerms = (perms: Record<string, unknown> | null) =>
  !!perms &&
  Object.keys(perms).length > 0 &&
  Object.values(perms).every((value) => value === true);

async function handle(req: Request): Promise<Response> {
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false },
  });
  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userError } = await caller.auth.getUser();
  if (userError || !userData.user)
    return json({ error: "Not signed in." }, 401);

  const { data: profile } = await admin
    .from("profiles")
    .select("role_id")
    .eq("id", userData.user.id)
    .maybeSingle();
  const { data: role } = profile?.role_id
    ? await admin
        .from("roles")
        .select("perms")
        .eq("id", profile.role_id)
        .maybeSingle()
    : { data: null };

  if (!isAdminPerms(role?.perms ?? null)) {
    return json({ error: "Admin permission required." }, 403);
  }

  const body = await req.json().catch(() => ({}));
  const action = body.action;

  if (action === "create") {
    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");
    if (!USERNAME_RE.test(username)) {
      return json(
        { error: "Username must be 3-11 letters, numbers, . _ or -." },
        400,
      );
    }
    if (password.length < 4) {
      return json({ error: "Password must be at least 4 characters." }, 400);
    }

    const { data, error } = await admin.auth.admin.createUser({
      email: emailFor(username),
      password,
      email_confirm: true,
      user_metadata: {
        username,
        first_name: body.firstName ?? null,
        last_name: body.lastName ?? null,
        phone: body.phone ?? null,
      },
    });
    if (error) return json({ error: error.message }, 400);

    if (body.roleId) {
      const { error: roleError } = await admin
        .from("profiles")
        .update({ role_id: body.roleId })
        .eq("id", data.user.id);
      if (roleError) return json({ error: roleError.message }, 400);
    }
    return json({ id: data.user.id });
  }

  if (action === "update") {
    const userId = String(body.userId ?? "");
    const username = String(body.username ?? "").trim();
    if (!userId) return json({ error: "Missing userId." }, 400);
    if (!USERNAME_RE.test(username)) {
      return json(
        { error: "Username must be 3-11 letters, numbers, . _ or -." },
        400,
      );
    }

    const { error } = await admin.auth.admin.updateUserById(userId, {
      email: emailFor(username),
      email_confirm: true,
      user_metadata: {
        username,
        first_name: body.firstName ?? null,
        last_name: body.lastName ?? null,
        phone: body.phone ?? null,
      },
    });
    if (error) return json({ error: error.message }, 400);

    const { error: profileError } = await admin
      .from("profiles")
      .update({
        username,
        first_name: body.firstName ?? null,
        last_name: body.lastName ?? null,
        phone: body.phone ?? null,
      })
      .eq("id", userId);
    if (profileError) return json({ error: profileError.message }, 400);
    return json({ ok: true });
  }

  if (action === "password") {
    const userId = String(body.userId ?? "");
    const password = String(body.password ?? "");
    if (!userId) return json({ error: "Missing userId." }, 400);
    if (password.length < 4) {
      return json({ error: "Password must be at least 4 characters." }, 400);
    }
    const { error } = await admin.auth.admin.updateUserById(userId, {
      password,
    });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  if (action === "delete") {
    const userId = String(body.userId ?? "");
    if (!userId) return json({ error: "Missing userId." }, 400);
    if (userId === userData.user.id) {
      return json({ error: "You cannot delete your own account." }, 400);
    }
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  return json({ error: "Unknown action." }, 400);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    return await handle(req);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : String(err) },
      500,
    );
  }
});
