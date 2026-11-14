import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/*
 * Checks that a request comes from a signed-in admin. The caller sends their
 * sign-in token; we confirm it is real and that profiles.is_admin is true,
 * then hand back a client that uses the secret key.
 *
 * Usage in a route:
 *   const a = await requireAdmin(req);
 *   if ("error" in a) return NextResponse.json({ error: a.error }, { status: a.status });
 *   const db = a.db;
 */
export async function requireAdmin(
  req: Request,
): Promise<{ db: SupabaseClient } | { error: string; status: number }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return { error: "The server is missing its Supabase keys.", status: 500 };
  }

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return { error: "Sign in again.", status: 401 };

  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: auth, error } = await db.auth.getUser(token);
  if (error || !auth.user) return { error: "Sign in again.", status: 401 };

  const { data: profile } = await db
    .from("profiles")
    .select("is_admin")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (!profile?.is_admin) return { error: "Admins only.", status: 403 };

  return { db };
}
