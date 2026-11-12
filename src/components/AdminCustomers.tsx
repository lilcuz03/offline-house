"use client";

import { useEffect, useMemo, useState } from "react";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

/*
 * Customers, grouped by the email they ordered with.
 *
 * The list comes from /api/admin/customers, which checks on the server that
 * the caller is an admin. It counts paid orders only and leaves out sandbox
 * test orders (is_test), the same as the dashboard.
 *
 * Segments (change the two numbers below to adjust them):
 *   - Repeat: 2 or more paid orders
 *   - Big spenders: total spent of BIG_SPENDER_CENTS or more
 *   - Lapsed: last paid order was more than LAPSED_DAYS days ago
 */

type Customer = {
  email: string;
  orders: number;
  total_cents: number;
  first_order_at: string;
  last_order_at: string;
  marketing_opt_in: boolean;
};

type Segment = "all" | "repeat" | "big" | "lapsed";
type SortId = "recent" | "spent" | "orders" | "email";

const BIG_SPENDER_CENTS = 200_000; // R2,000
const LAPSED_DAYS = 90;
const DAY = 24 * 60 * 60 * 1000;

const field =
  "h-12 w-full rounded-2xl border border-line bg-white/70 px-4 text-[15px] text-ink placeholder:text-muted/60 transition-colors duration-300 hover:border-ink/40 focus:border-ink focus:outline-none";

const money = (cents: number) => {
  const r = cents / 100;
  return `R${r.toLocaleString("en-GB", {
    minimumFractionDigits: Math.abs(r) < 1000 ? 2 : 0,
    maximumFractionDigits: Math.abs(r) < 1000 ? 2 : 0,
  })}`;
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const daysSince = (iso: string) =>
  Math.floor((Date.now() - new Date(iso).getTime()) / DAY);

const isRepeat = (c: Customer) => c.orders >= 2;
const isBig = (c: Customer) => c.total_cents >= BIG_SPENDER_CENTS;
const isLapsed = (c: Customer) => daysSince(c.last_order_at) > LAPSED_DAYS;

const SEGMENT_TEST: Record<Segment, (c: Customer) => boolean> = {
  all: () => true,
  repeat: isRepeat,
  big: isBig,
  lapsed: isLapsed,
};

const SORTS: { id: SortId; label: string }[] = [
  { id: "recent", label: "Last order" },
  { id: "spent", label: "Total spent" },
  { id: "orders", label: "Orders" },
  { id: "email", label: "Email A to Z" },
];

// Quote a CSV cell, and stop spreadsheets from running text like =CMD() as a formula
function csvCell(v: string | number) {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export default function AdminCustomers() {
  const [sb] = useState(() =>
    typeof window === "undefined" || !supabaseConfigured ? null : getSupabase(),
  );
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [segment, setSegment] = useState<Segment>("all");
  const [sort, setSort] = useState<SortId>("recent");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!sb) return;
    let cancelled = false;
    (async () => {
      const { data } = await sb.auth.getSession();
      const token = data.session?.access_token;
      const res = token
        ? await fetch("/api/admin/customers", {
            headers: { Authorization: `Bearer ${token}` },
          })
        : null;
      const json = res ? await res.json().catch(() => ({})) : {};
      if (cancelled) return;
      if (!res || !res.ok) {
        setIsError(true);
        setMessage(json.error ?? "Could not load customers.");
      } else {
        setCustomers(json.customers as Customer[]);
        if (json.skipped > 0) {
          setMessage(
            `${json.skipped} paid order${json.skipped === 1 ? " has" : "s have"} no email saved, so ${json.skipped === 1 ? "it is" : "they are"} not listed.`,
          );
        }
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [sb]);

  const counts = useMemo(
    () => ({
      all: customers.length,
      repeat: customers.filter(isRepeat).length,
      big: customers.filter(isBig).length,
      lapsed: customers.filter(isLapsed).length,
    }),
    [customers],
  );

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = customers.filter(
      (c) => SEGMENT_TEST[segment](c) && (!q || c.email.includes(q)),
    );
    list.sort((a, b) => {
      switch (sort) {
        case "spent":
          return b.total_cents - a.total_cents;
        case "orders":
          return b.orders - a.orders || b.total_cents - a.total_cents;
        case "email":
          return a.email.localeCompare(b.email);
        default:
          return b.last_order_at.localeCompare(a.last_order_at);
      }
    });
    return list;
  }, [customers, segment, sort, search]);

  // Only people who ticked "Email me offers" on their latest order
  const agreed = useMemo(
    () => shown.filter((c) => c.marketing_opt_in),
    [shown],
  );

  const repeatRate = counts.all
    ? Math.round((counts.repeat / counts.all) * 100)
    : 0;
  const avgSpend = counts.all
    ? Math.round(
        customers.reduce((sum, c) => sum + c.total_cents, 0) / counts.all,
      )
    : 0;

  async function copyEmails() {
    if (agreed.length === 0) return;
    try {
      await navigator.clipboard.writeText(
        agreed.map((c) => c.email).join(", "),
      );
      setIsError(false);
      setMessage(
        `Copied ${agreed.length} email${agreed.length === 1 ? "" : "s"}.`,
      );
    } catch {
      setIsError(true);
      setMessage("Could not copy. Your browser blocked it.");
    }
  }

  function exportCsv() {
    if (agreed.length === 0) return;
    const header = [
      "Email",
      "Orders",
      "Total spent (R)",
      "Average order (R)",
      "First order",
      "Last order",
      "Segments",
    ];
    const rows = agreed.map((c) => [
      c.email,
      c.orders,
      (c.total_cents / 100).toFixed(2),
      (c.total_cents / c.orders / 100).toFixed(2),
      c.first_order_at.slice(0, 10),
      c.last_order_at.slice(0, 10),
      [
        isRepeat(c) && "Repeat",
        isBig(c) && "Big spender",
        isLapsed(c) && "Lapsed",
      ]
        .filter(Boolean)
        .join(" / "),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map(csvCell).join(","))
      .join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  if (!sb) {
    return (
      <section className="px-5 py-16 text-muted md:px-0">
        Supabase is not configured. Set the project URL and anon key to use this
        page.
      </section>
    );
  }

  const tabs: { id: Segment; label: string }[] = [
    { id: "all", label: "All" },
    { id: "repeat", label: "Repeat" },
    { id: "big", label: "Big spenders" },
    { id: "lapsed", label: "Lapsed" },
  ];

  const hint: Record<Segment, string> = {
    all: "Everyone with at least one paid order.",
    repeat: "2 or more paid orders.",
    big: `Spent ${money(BIG_SPENDER_CENTS)} or more in total.`,
    lapsed: `Last paid order was more than ${LAPSED_DAYS} days ago.`,
  };

  return (
    <section className="px-5 py-10 sm:py-16 md:px-0">
      <h1 className="font-serif text-4xl font-light text-ink sm:text-5xl">
        Customers
      </h1>
      <p className="mt-3 max-w-xl text-muted">
        Grouped by the email used at checkout. Paid orders only, sandbox test
        orders are not counted.
      </p>

      {/* Quick numbers */}
      <ul
        className={`mt-8 flex flex-wrap gap-x-8 gap-y-2 text-[15px] text-ink ${loading ? "opacity-50" : ""}`}
      >
        <li>
          <span className="text-muted">{loading ? "-" : counts.all}</span>{" "}
          customers
        </li>
        <li>
          <span className="text-muted">{loading ? "-" : `${repeatRate}%`}</span>{" "}
          have ordered more than once
        </li>
        <li>
          <span className="text-muted">
            {loading || !counts.all ? "-" : money(avgSpend)}
          </span>{" "}
          average spend per customer
        </li>
      </ul>

      {/* Segment tabs */}
      <div
        role="tablist"
        aria-label="Customer segments"
        className="mt-8 flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-white/60 p-1 sm:inline-flex"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`seg-${t.id}`}
            aria-selected={segment === t.id}
            aria-controls="customer-panel"
            onClick={() => setSegment(t.id)}
            className={`h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-[15px] transition-colors duration-300 sm:px-5 ${
              segment === t.id
                ? "bg-ink text-white"
                : "text-ink hover:bg-stone/40"
            }`}
          >
            {t.label}
            <span
              className={`ml-2 text-sm ${
                segment === t.id ? "text-white/70" : "text-muted"
              }`}
            >
              {loading ? "" : counts[t.id]}
            </span>
          </button>
        ))}
      </div>

      {message && (
        <p
          role={isError ? "alert" : "status"}
          className={`mt-5 rounded-2xl px-5 py-3 text-[15px] ${
            isError ? "bg-sale/10 text-sale" : "bg-sage/30 text-ink"
          }`}
        >
          {message}
        </p>
      )}

      <div
        role="tabpanel"
        id="customer-panel"
        aria-labelledby={`seg-${segment}`}
        className="mt-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            className={`${field} sm:max-w-sm`}
            type="search"
            placeholder="Search by email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search customers by email"
          />
          <select
            className={`${field} sm:w-48`}
            value={sort}
            onChange={(e) => setSort(e.target.value as SortId)}
            aria-label="Sort customers"
          >
            {SORTS.map((s) => (
              <option
                key={s.id}
                value={s.id}
              >
                {s.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2 sm:ml-auto">
            <button
              onClick={copyEmails}
              disabled={agreed.length === 0}
              className="h-11 flex-1 rounded-full border border-line px-5 text-sm text-ink transition-colors duration-300 hover:border-ink disabled:opacity-50 sm:flex-none"
            >
              Copy emails ({agreed.length})
            </button>
            <button
              onClick={exportCsv}
              disabled={agreed.length === 0}
              className="h-11 flex-1 rounded-full bg-ink px-5 text-sm text-white transition-colors duration-300 hover:bg-gold hover:text-ink disabled:opacity-50 sm:flex-none"
            >
              Export CSV ({agreed.length})
            </button>
          </div>
        </div>

        <p
          className="mt-4 text-sm text-muted"
          role="status"
        >
          {loading
            ? "Loading..."
            : `${shown.length} of ${customers.length} customer${customers.length === 1 ? "" : "s"}. ${hint[segment]}`}
        </p>
        <p className="mt-1 text-xs text-muted">
          Copy emails and Export CSV only include customers who ticked
          &quot;Email me offers&quot; on their latest order (POPIA). Orders
          placed before the tick existed are not included, so use those emails
          for order service only.
        </p>

        <ul className="mt-3 divide-y divide-line rounded-3xl border border-line bg-white/50">
          {!loading && shown.length === 0 && (
            <li className="p-6 text-muted">
              {customers.length === 0
                ? "No paid orders yet."
                : "No customers match."}
            </li>
          )}
          {shown.map((c) => (
            <li
              key={c.email}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6 sm:px-6"
            >
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink">
                  <span className="min-w-0 break-all sm:truncate sm:break-normal">
                    {c.email}
                  </span>
                  {isRepeat(c) && (
                    <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs text-white">
                      Repeat
                    </span>
                  )}
                  {isBig(c) && (
                    <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs text-ink">
                      Big spender
                    </span>
                  )}
                  {isLapsed(c) && (
                    <span className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">
                      Lapsed
                    </span>
                  )}
                  {c.marketing_opt_in && (
                    <span className="rounded-full bg-sage/40 px-2.5 py-0.5 text-xs text-ink">
                      Accepts offers
                    </span>
                  )}
                </p>
                <p className="mt-1 flex flex-col gap-0.5 text-sm text-muted sm:mt-0 sm:block">
                  <span>
                    {c.orders} paid order{c.orders === 1 ? "" : "s"}
                  </span>
                  <span className="hidden sm:inline"> · </span>
                  <span>Last order {fmtDate(c.last_order_at)}</span>
                  <span className="hidden sm:inline"> · </span>
                  <span>First order {fmtDate(c.first_order_at)}</span>
                </p>
              </div>
              <p className="font-serif text-xl text-ink sm:text-right">
                {money(c.total_cents)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
