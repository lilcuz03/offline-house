import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { SHIPPING_OPTIONS, shippingPriceFor } from "@/lib/shipping";
import { buildPayment, getPayfastConfig } from "@/lib/payfast";
import { createStitchPayment, getStitchConfig } from "@/lib/stitch";
import { checkDiscount, normaliseCode } from "@/lib/discounts";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROVINCES = [
  "Eastern Cape",
  "Free State",
  "Gauteng",
  "KwaZulu-Natal",
  "Limpopo",
  "Mpumalanga",
  "Northern Cape",
  "North West",
  "Western Cape",
];

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });

type Line = { productId: string; quantity: number; variant: string | null };

type ProductRow = {
  id: string;
  name: string;
  price_cents: number;
  stock: number;
  images: string[] | null;
};

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") throw new Error("bad body");
    body = parsed as Record<string, unknown>;
  } catch {
    return fail("Invalid request.");
  }

  /* ---- 1. Validate what the customer typed ---- */
  const email = str(body.email).toLowerCase();
  const phone = str(body.phone).replace(/[\s()-]/g, "");
  const firstName = str(body.firstName);
  const lastName = str(body.lastName);
  const address1 = str(body.address1);
  const address2 = str(body.address2);
  const suburb = str(body.suburb);
  const city = str(body.city);
  const province = str(body.province);
  const postalCode = str(body.postalCode);
  const notes = str(body.notes);
  const shippingId = str(body.shippingId);
  const method: "payfast" | "stitch" =
    body.paymentMethod === "stitch" ? "stitch" : "payfast";
  // Only a real "true" counts as consent. Anything else is treated as no.
  const marketingOptIn = body.marketingOptIn === true;
  const discountCode = normaliseCode(body.discountCode);

  const detailsOk =
    EMAIL_RE.test(email) &&
    email.length <= 254 &&
    /^\+?\d{9,15}$/.test(phone) &&
    firstName &&
    firstName.length <= 80 &&
    lastName &&
    lastName.length <= 80 &&
    address1 &&
    address1.length <= 200 &&
    address2.length <= 200 &&
    suburb &&
    suburb.length <= 100 &&
    city &&
    city.length <= 100 &&
    PROVINCES.includes(province) &&
    /^\d{4}$/.test(postalCode) &&
    notes.length <= 500;
  if (!detailsOk) return fail("Please check your delivery details.");

  const shipping = SHIPPING_OPTIONS.find((s) => s.id === shippingId);
  if (!shipping) return fail("Choose a delivery method.");

  /* ---- 2. Validate the bag ---- */
  if (
    !Array.isArray(body.items) ||
    body.items.length === 0 ||
    body.items.length > 50
  ) {
    return fail("Your bag is empty.");
  }
  const lines: Line[] = [];
  for (const raw of body.items) {
    if (!raw || typeof raw !== "object") return fail("Invalid bag.");
    const it = raw as Record<string, unknown>;
    // Cart ids look like "<product uuid>" or "<product uuid>:<variant slug>"
    const productId = str(it.id).split(":")[0];
    const quantity = Number(it.quantity);
    if (
      !UUID_RE.test(productId) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 99
    ) {
      return fail("Invalid bag.");
    }
    const variant = str(it.variant).slice(0, 100) || null;
    lines.push({ productId, quantity, variant });
  }

  /* ---- 3. Servers, keys and money ---- */
  const db = getSupabaseAdmin();
  const pay = method === "payfast" ? getPayfastConfig() : null;
  const stitch = method === "stitch" ? getStitchConfig() : null;
  if (!db || (method === "payfast" ? !pay : !stitch)) {
    console.error(
      `Checkout: Supabase or ${method} environment variables are missing.`,
    );
    return fail("Checkout is not available right now.", 500);
  }

  // Prices and stock come from the database, never from the browser
  const ids = [...new Set(lines.map((l) => l.productId))];
  const { data, error: productsError } = await db
    .from("products")
    .select("id, name, price_cents, stock, images")
    .in("id", ids)
    .eq("is_active", true);

  if (productsError) {
    console.error("Checkout: product lookup failed:", productsError.message);
    return fail("Could not place your order.", 500);
  }
  const products = new Map((data as ProductRow[]).map((p) => [p.id, p]));
  if (products.size !== ids.length) {
    return fail("An item in your bag is no longer available.", 409);
  }

  const wanted = new Map<string, number>();
  for (const l of lines)
    wanted.set(l.productId, (wanted.get(l.productId) ?? 0) + l.quantity);
  for (const [id, qty] of wanted) {
    const p = products.get(id)!;
    if (qty > p.stock) {
      return fail(
        p.stock === 0
          ? `${p.name} is out of stock.`
          : `Only ${p.stock} of ${p.name} left in stock.`,
        409,
      );
    }
  }

  const subtotalCents = lines.reduce(
    (sum, l) => sum + products.get(l.productId)!.price_cents * l.quantity,
    0,
  );
  const shippingCents = Math.round(
    shippingPriceFor(shipping, subtotalCents / 100) * 100,
  );

  // Discount code: worked out here from the database, never trusted from the browser
  let discountCents = 0;
  if (discountCode) {
    const result = await checkDiscount(db, {
      code: discountCode,
      email,
      subtotalCents,
      isTest: method === "payfast" ? pay!.sandbox : stitch!.test,
    });
    if (!result.ok) return fail(result.error, 409);
    discountCents = result.discountCents;
  }
  const totalCents = subtotalCents - discountCents + shippingCents;
  // PayFast will not take tiny amounts, so keep discounted orders above R5
  if (discountCents > 0 && totalCents < 500) {
    return fail("Orders must be at least R5 after the discount.", 409);
  }

  /* ---- 4. Save the order (unpaid) ---- */
  const { data: order, error: orderError } = await db
    .from("orders")
    .insert({
      email,
      phone,
      first_name: firstName,
      last_name: lastName,
      address1,
      address2: address2 || null,
      suburb,
      city,
      province,
      postal_code: postalCode,
      notes: notes || null,
      shipping_method: shipping.id,
      shipping_cents: shippingCents,
      subtotal_cents: subtotalCents,
      total_cents: totalCents,
      payment_provider: method,
      // Did the customer tick "Email me offers"? The time is our proof of consent.
      marketing_opt_in: marketingOptIn,
      marketing_opt_in_at: marketingOptIn ? new Date().toISOString() : null,
      // Which discount code was used, and how much it took off (in cents)
      discount_code: discountCents > 0 ? discountCode : null,
      discount_cents: discountCents,
      // Sandbox payments are test orders and stay out of the sales reports
      is_test: method === "payfast" ? pay!.sandbox : stitch!.test,
    })
    .select("id, number, access_token")
    .single();

  if (orderError || !order) {
    console.error("Checkout: order insert failed:", orderError?.message);
    return fail("Could not place your order.", 500);
  }
  const saved = order as { id: string; number: string; access_token: string };

  const { data: insertedItems, error: itemsError } = await db
    .from("order_items")
    .insert(
      lines.map((l) => {
        const p = products.get(l.productId)!;
        return {
          order_id: saved.id,
          product_id: l.productId,
          name: p.name,
          variant: l.variant,
          image: p.images?.[0] ?? null,
          unit_price_cents: p.price_cents,
          quantity: l.quantity,
        };
      }),
    )
    .select("id, product_id");
  if (itemsError || !insertedItems) {
    console.error("Checkout: order items insert failed:", itemsError?.message);
    await db.from("orders").delete().eq("id", saved.id); // leave nothing half-made
    return fail("Could not place your order.", 500);
  }

  // Remember what each product cost us at the moment of sale, so profit
  // reports stay correct even if the cost price changes later. This is kept
  // in an admin-only table and never blocks the order if it fails.
  const { data: costRows } = await db
    .from("product_costs")
    .select("product_id, cost_cents")
    .in("product_id", ids);
  const costs = new Map(
    ((costRows ?? []) as { product_id: string; cost_cents: number }[]).map(
      (c) => [c.product_id, c.cost_cents],
    ),
  );
  const snapshots = (insertedItems as { id: string; product_id: string }[])
    .filter((i) => costs.has(i.product_id))
    .map((i) => ({
      order_item_id: i.id,
      unit_cost_cents: costs.get(i.product_id)!,
    }));
  if (snapshots.length > 0) {
    const { error: costError } = await db
      .from("order_item_costs")
      .insert(snapshots);
    if (costError)
      console.error("Checkout: cost snapshot failed:", costError.message);
  }

  /* ---- 5a. Hand over to Stitch ---- */
  if (method === "stitch") {
    try {
      const created = await createStitchPayment(stitch!, {
        orderNumber: saved.number,
        totalCents,
        orderToken: saved.access_token,
        firstName,
        lastName,
        email,
        phone,
      });
      // Remember Stitch's id for this payment, so we can check on it later
      await db
        .from("orders")
        .update({ payment_reference: created.id })
        .eq("id", saved.id);
      return NextResponse.json({
        orderNumber: saved.number,
        redirectUrl: created.url,
      });
    } catch (err) {
      console.error("Checkout: Stitch payment failed to start:", err);
      await db.from("orders").delete().eq("id", saved.id); // leave nothing half-made
      return fail(
        "We couldn't start that payment. Please try again or choose another way to pay.",
        502,
      );
    }
  }

  /* ---- 5b. Hand over to PayFast ---- */
  const payment = buildPayment(pay!, {
    number: saved.number,
    token: saved.access_token,
    totalCents,
    firstName,
    lastName,
    email,
  });

  return NextResponse.json({ orderNumber: saved.number, payment });
}
