import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";

/*
 * Discount codes for the admin: list them, create one, switch one on or off.
 * Admins only (checked on the server). Codes are never deleted, only switched
 * off, so old orders always still point at a real code.
 */

const PAGE = 1000;
const CODE_RE = /^[A-Z0-9_-]{3,30}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });

type CodeRow = {
  id: string;
  code: string;
  kind: "percent" | "fixed";
  value: number;
  min_subtotal_cents: number;
  max_uses: number | null;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
};

export async function GET(req: Request) {
  const a = await requireAdmin(req);
  if ("error" in a) return fail(a.error, a.status);
  const db = a.db;

  const { data, error } = await db
    .from("discount_codes")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) return fail(error.message, 500);

  // How often each code has been used on paid, non-test orders
  const usage = new Map<string, { uses: number; discounted_cents: number }>();
  for (let from = 0; ; from += PAGE) {
    const { data: rows, error: usageError } = await db
      .from("orders")
      .select("discount_code, discount_cents")
      .not("discount_code", "is", null)
      .eq("payment_status", "paid")
      .eq("is_test", false)
      .range(from, from + PAGE - 1);
    if (usageError) return fail(usageError.message, 500);
    const batch = (rows ?? []) as {
      discount_code: string;
      discount_cents: number;
    }[];
    for (const r of batch) {
      const u = usage.get(r.discount_code) ?? { uses: 0, discounted_cents: 0 };
      u.uses += 1;
      u.discounted_cents += r.discount_cents ?? 0;
      usage.set(r.discount_code, u);
    }
    if (batch.length < PAGE) break;
  }

  return NextResponse.json({
    codes: (data as CodeRow[]).map((c) => ({
      ...c,
      uses: usage.get(c.code)?.uses ?? 0,
      discounted_cents: usage.get(c.code)?.discounted_cents ?? 0,
    })),
  });
}

export async function POST(req: Request) {
  const a = await requireAdmin(req);
  if ("error" in a) return fail(a.error, a.status);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return fail("Invalid request.");
  }

  const code = String(body.code ?? "")
    .replace(/\s+/g, "")
    .toUpperCase();
  if (!CODE_RE.test(code)) {
    return fail(
      "The code must be 3 to 30 letters, numbers, dashes or underscores.",
    );
  }

  const kind = body.kind === "fixed" ? "fixed" : "percent";
  const amount = Number(body.value);
  let value: number;
  if (kind === "percent") {
    if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
      return fail("Percentage must be a whole number from 1 to 100.");
    }
    value = amount;
  } else {
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
      return fail("Enter the rand amount to take off.");
    }
    value = Math.round(amount * 100); // rands to cents
  }

  const minSpend =
    body.minSpend === "" || body.minSpend == null ? 0 : Number(body.minSpend);
  if (!Number.isFinite(minSpend) || minSpend < 0) {
    return fail("Minimum spend must be a number of rands, or empty.");
  }

  let maxUses: number | null = null;
  if (body.maxUses !== "" && body.maxUses != null) {
    maxUses = Number(body.maxUses);
    if (!Number.isInteger(maxUses) || maxUses < 1) {
      return fail("Maximum uses must be a whole number, or empty.");
    }
  }

  let expiresAt: string | null = null;
  if (body.expiresAt) {
    const d = String(body.expiresAt);
    if (!DATE_RE.test(d)) return fail("Choose a valid expiry date.");
    // Valid until the end of that day, South African time
    const end = new Date(`${d}T23:59:59+02:00`);
    if (Number.isNaN(end.getTime())) return fail("Choose a valid expiry date.");
    expiresAt = end.toISOString();
  }

  const { error } = await a.db.from("discount_codes").insert({
    code,
    kind,
    value,
    min_subtotal_cents: Math.round(minSpend * 100),
    max_uses: maxUses,
    expires_at: expiresAt,
  });
  if (error) {
    return error.code === "23505"
      ? fail("That code already exists.", 409)
      : fail(error.message, 500);
  }
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request) {
  const a = await requireAdmin(req);
  if ("error" in a) return fail(a.error, a.status);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return fail("Invalid request.");
  }
  const id = String(body.id ?? "");
  if (!UUID_RE.test(id) || typeof body.isActive !== "boolean") {
    return fail("Invalid request.");
  }

  const { error } = await a.db
    .from("discount_codes")
    .update({ is_active: body.isActive })
    .eq("id", id);
  if (error) return fail(error.message, 500);
  return NextResponse.json({ ok: true });
}
