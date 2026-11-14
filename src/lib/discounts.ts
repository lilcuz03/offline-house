import type { getSupabaseAdmin } from "@/lib/supabase-admin";

/*
 * Works out whether a discount code can be used, and how much it takes off.
 * Used by the checkout route (the real check) and the "Apply" button's route
 * (a preview), so both always agree.
 *
 * A code is "used" once an order with it is paid. Orders that are not paid
 * (abandoned, failed) do not use up a code. Sandbox test orders only count
 * against other sandbox orders, so testing never uses up real codes.
 */

type Db = NonNullable<ReturnType<typeof getSupabaseAdmin>>;

export type DiscountResult =
  | { ok: true; code: string; discountCents: number }
  | { ok: false; error: string };

type CodeRow = {
  code: string;
  kind: "percent" | "fixed";
  value: number;
  min_subtotal_cents: number;
  max_uses: number | null;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
};

const NOT_VALID = "That discount code isn't valid.";

export const normaliseCode = (v: unknown) =>
  (typeof v === "string" ? v : "")
    .replace(/\s+/g, "")
    .toUpperCase()
    .slice(0, 40);

const rand = (cents: number) =>
  `R${(cents / 100).toLocaleString("en-ZA", { maximumFractionDigits: 2 })}`;

export async function checkDiscount(
  db: Db,
  opts: {
    code: string;
    email: string;
    subtotalCents: number;
    isTest: boolean;
  },
): Promise<DiscountResult> {
  const code = normaliseCode(opts.code);
  if (!code) return { ok: false, error: NOT_VALID };

  const { data, error } = await db
    .from("discount_codes")
    .select(
      "code, kind, value, min_subtotal_cents, max_uses, starts_at, expires_at, is_active",
    )
    .eq("code", code)
    .maybeSingle();

  if (error) {
    console.error("Discounts: lookup failed:", error.message);
    return {
      ok: false,
      error: "We couldn't check that code. Please try again.",
    };
  }
  const row = data as CodeRow | null;
  if (!row || !row.is_active) return { ok: false, error: NOT_VALID };

  const now = Date.now();
  if (row.starts_at && new Date(row.starts_at).getTime() > now) {
    return { ok: false, error: "That discount code isn't active yet." };
  }
  if (row.expires_at && new Date(row.expires_at).getTime() < now) {
    return { ok: false, error: "That discount code has expired." };
  }
  if (opts.subtotalCents < row.min_subtotal_cents) {
    return {
      ok: false,
      error: `Spend at least ${rand(row.min_subtotal_cents)} to use this code.`,
    };
  }

  // Paid orders that already used this code
  const paidWithCode = () =>
    db
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("discount_code", code)
      .eq("payment_status", "paid")
      .eq("is_test", opts.isTest);

  if (row.max_uses !== null) {
    const { count } = await paidWithCode();
    if ((count ?? 0) >= row.max_uses) {
      return { ok: false, error: "That discount code has been fully used." };
    }
  }

  // One use per email address
  const { count: byThisEmail } = await paidWithCode().eq("email", opts.email);
  if ((byThisEmail ?? 0) > 0) {
    return { ok: false, error: "You've already used that discount code." };
  }

  const raw =
    row.kind === "percent"
      ? Math.round((opts.subtotalCents * row.value) / 100)
      : row.value;
  const discountCents = Math.min(raw, opts.subtotalCents); // never below zero
  if (discountCents <= 0) return { ok: false, error: NOT_VALID };

  return { ok: true, code: row.code, discountCents };
}
