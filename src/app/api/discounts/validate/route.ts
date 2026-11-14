import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getPayfastConfig } from "@/lib/payfast";
import { getStitchConfig } from "@/lib/stitch";
import { checkDiscount, normaliseCode } from "@/lib/discounts";

/*
 * Preview endpoint for the checkout "Apply" button: says whether a code works and
 * how much it takes off. Nothing is saved. The checkout route checks the code
 * again when the order is placed, so this can never be used to cheat.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const fail = (error: string, status = 422) =>
  NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") throw new Error("bad body");
    body = parsed as Record<string, unknown>;
  } catch {
    return fail("Invalid request.", 400);
  }

  const code = normaliseCode(body.code);
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!code) return fail("Enter a discount code.");
  if (!EMAIL_RE.test(email)) return fail("Enter your email address first.");

  if (
    !Array.isArray(body.items) ||
    body.items.length === 0 ||
    body.items.length > 50
  ) {
    return fail("Your bag is empty.");
  }
  const quantities = new Map<string, number>();
  for (const raw of body.items) {
    if (!raw || typeof raw !== "object") return fail("Invalid bag.", 400);
    const it = raw as Record<string, unknown>;
    const productId = String(it.id ?? "").split(":")[0];
    const quantity = Number(it.quantity);
    if (
      !UUID_RE.test(productId) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 99
    ) {
      return fail("Invalid bag.", 400);
    }
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }

  const db = getSupabaseAdmin();
  if (!db) return fail("Discounts aren't available right now.", 500);

  // Work out the bag total from our own prices, never from the browser
  const ids = [...quantities.keys()];
  const { data, error } = await db
    .from("products")
    .select("id, price_cents")
    .in("id", ids)
    .eq("is_active", true);
  if (error) return fail("We couldn't check that code. Please try again.", 500);
  const prices = new Map(
    (data as { id: string; price_cents: number }[]).map((p) => [
      p.id,
      p.price_cents,
    ]),
  );
  if (prices.size !== ids.length) {
    return fail("An item in your bag is no longer available.", 409);
  }
  let subtotalCents = 0;
  for (const [id, qty] of quantities) {
    subtotalCents += prices.get(id)! * qty;
  }

  // Sandbox orders are test orders, same rule as the checkout route
  const method = body.paymentMethod === "stitch" ? "stitch" : "payfast";
  const isTest =
    method === "payfast"
      ? (getPayfastConfig()?.sandbox ?? false)
      : (getStitchConfig()?.test ?? false);

  const result = await checkDiscount(db, {
    code,
    email,
    subtotalCents,
    isTest,
  });
  if (!result.ok) return fail(result.error);

  return NextResponse.json({
    code: result.code,
    discountCents: result.discountCents,
  });
}
