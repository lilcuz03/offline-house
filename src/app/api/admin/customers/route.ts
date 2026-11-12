import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/*
 * Customers, grouped by email. Admins only.
 *
 * The caller sends their sign-in token. We check on the server that it is a
 * real session and that the profile has is_admin, then read orders with the
 * secret key. Only paid, non-test orders are counted.
 *
 * If your orders table keeps the buyer's email in a differently named column,
 * change EMAIL_COLUMN below.
 */

const EMAIL_COLUMN = "email";
const PAGE = 1000; // Supabase returns at most 1000 rows per request

type Row = Record<string, unknown>;

type Customer = {
  email: string;
  orders: number;
  total_cents: number;
  first_order_at: string;
  last_order_at: string;
  /** Did their most recent paid order tick "Email me offers"? */
  marketing_opt_in: boolean;
};

export async function GET(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return NextResponse.json(
      { error: "The server is missing its Supabase keys." },
      { status: 500 },
    );
  }

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  }

  const admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Who is asking, and are they an admin?
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) {
    return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  }
  const { data: profile } = await admin
    .from("profiles")
    .select("is_admin")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (!profile?.is_admin) {
    return NextResponse.json({ error: "Admins only." }, { status: 403 });
  }

  // Read every paid, non-test order, a page at a time
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from("orders")
      .select(`id, total_cents, created_at, marketing_opt_in, ${EMAIL_COLUMN}`)
      .eq("payment_status", "paid")
      .eq("is_test", false)
      .order("created_at", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    const batch = (data ?? []) as unknown as Row[];
    rows.push(...batch);
    if (batch.length < PAGE) break;
  }

  const byEmail = new Map<string, Customer>();
  let skipped = 0;

  for (const r of rows) {
    const raw = r[EMAIL_COLUMN];
    const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
    if (!email) {
      skipped += 1;
      continue;
    }
    const total = Number(r.total_cents) || 0;
    const at = String(r.created_at);
    const optIn = r.marketing_opt_in === true;
    const c = byEmail.get(email);
    if (!c) {
      byEmail.set(email, {
        email,
        orders: 1,
        total_cents: total,
        first_order_at: at,
        last_order_at: at,
        marketing_opt_in: optIn,
      });
    } else {
      c.orders += 1;
      c.total_cents += total;
      if (at < c.first_order_at) c.first_order_at = at;
      // Their latest order decides whether they currently accept offers
      if (at >= c.last_order_at) {
        c.last_order_at = at;
        c.marketing_opt_in = optIn;
      }
    }
  }

  return NextResponse.json({
    customers: [...byEmail.values()].sort((a, b) =>
      b.last_order_at.localeCompare(a.last_order_at),
    ),
    skipped,
  });
}
