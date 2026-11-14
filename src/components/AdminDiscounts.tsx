"use client";

import { useEffect, useState } from "react";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

/*
 * Discount codes: create one, see how often it has been used, switch it on
 * or off. Everything goes through /api/admin/discounts, which checks on the
 * server that the caller is an admin.
 *
 * Uses and "taken off" count paid orders only, sandbox test orders excluded.
 */

type Code = {
  id: string;
  code: string;
  kind: "percent" | "fixed";
  value: number;
  min_subtotal_cents: number;
  max_uses: number | null;
  expires_at: string | null;
  is_active: boolean;
  uses: number;
  discounted_cents: number;
  /** Worked out when the list loads, not while rendering */
  expired: boolean;
};

const field =
  "h-12 w-full rounded-2xl border border-line bg-white/70 px-4 text-[15px] text-ink placeholder:text-muted/60 transition-colors duration-300 hover:border-ink/40 focus:border-ink focus:outline-none";

const money = (cents: number) => {
  const r = cents / 100;
  return `R${r.toLocaleString("en-GB", {
    minimumFractionDigits: Number.isInteger(r) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const EMPTY = {
  code: "",
  kind: "percent" as "percent" | "fixed",
  value: "",
  minSpend: "",
  maxUses: "",
  expiresAt: "",
};

export default function AdminDiscounts() {
  const [sb] = useState(() =>
    typeof window === "undefined" || !supabaseConfigured ? null : getSupabase(),
  );
  const [codes, setCodes] = useState<Code[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [tick, setTick] = useState(0);

  async function authHeader(): Promise<HeadersInit | null> {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : null;
  }

  useEffect(() => {
    if (!sb) return;
    let cancelled = false;
    (async () => {
      const headers = await authHeader();
      const res = headers
        ? await fetch("/api/admin/discounts", { headers })
        : null;
      const json = res ? await res.json().catch(() => ({})) : {};
      if (cancelled) return;
      if (!res || !res.ok) {
        setIsError(true);
        // Show the real reason, so a problem can be fixed rather than guessed at
        setMessage(
          json.error
            ? `Could not load discount codes. The server said: ${json.error}`
            : "Could not load discount codes.",
        );
      } else {
        const now = Date.now();
        setCodes(
          (json.codes as Omit<Code, "expired">[]).map((c) => ({
            ...c,
            expired: !!c.expires_at && new Date(c.expires_at).getTime() < now,
          })),
        );
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sb, tick]);

  const set =
    (key: keyof typeof EMPTY) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const headers = await authHeader();
    if (!headers) {
      setIsError(true);
      return setMessage("Sign in again.");
    }
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/discounts", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setIsError(true);
        setMessage(json.error ?? "That did not work.");
      } else {
        setIsError(false);
        setMessage(`${form.code.trim().toUpperCase()} is ready to use.`);
        setForm(EMPTY);
        setTick((t) => t + 1);
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggle(c: Code) {
    const headers = await authHeader();
    if (!headers) {
      setIsError(true);
      return setMessage("Sign in again.");
    }
    setBusyId(c.id);
    setMessage("");
    try {
      const res = await fetch("/api/admin/discounts", {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ id: c.id, isActive: !c.is_active }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setIsError(true);
        setMessage(json.error ?? "That did not work.");
      } else {
        setTick((t) => t + 1);
      }
    } finally {
      setBusyId(null);
    }
  }

  if (!sb) {
    return (
      <section className="px-5 py-16 text-muted md:px-0">
        Supabase is not configured. Set the project URL and anon key to use this
        page.
      </section>
    );
  }

  const label = "mb-2 block text-sm text-ink [&>span]:text-muted";

  return (
    <section className="px-5 py-10 sm:py-16 md:px-0">
      <h1 className="font-serif text-4xl font-light text-ink sm:text-5xl">
        Discounts
      </h1>
      <p className="mt-3 max-w-xl text-muted">
        Customers type a code at checkout. Each code can be used once per email
        address. Codes are switched off rather than deleted, so old orders keep
        their record.
      </p>

      {message && (
        <p
          role={isError ? "alert" : "status"}
          className={`mt-6 rounded-2xl px-5 py-3 text-[15px] ${
            isError ? "bg-sale/10 text-sale" : "bg-sage/30 text-ink"
          }`}
        >
          {message}
        </p>
      )}

      {/* New code */}
      <form
        onSubmit={create}
        className="mt-8 rounded-3xl border border-line bg-white/50 p-5 sm:p-6"
      >
        <h2 className="text-lg text-ink">New code</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="dc-code"
              className={label}
            >
              Code
            </label>
            <input
              id="dc-code"
              className={`${field} uppercase`}
              value={form.code}
              onChange={set("code")}
              placeholder="WELCOME10"
              autoComplete="off"
              maxLength={30}
              required
            />
          </div>
          <div>
            <label
              htmlFor="dc-kind"
              className={label}
            >
              Type
            </label>
            <select
              id="dc-kind"
              className={field}
              value={form.kind}
              onChange={set("kind")}
            >
              <option value="percent">Percentage off</option>
              <option value="fixed">Rand amount off</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="dc-value"
              className={label}
            >
              {form.kind === "percent" ? "Percentage (1 to 100)" : "Rands off"}
            </label>
            <input
              id="dc-value"
              className={field}
              type="number"
              inputMode="decimal"
              min={form.kind === "percent" ? 1 : 0.01}
              max={form.kind === "percent" ? 100 : undefined}
              step={form.kind === "percent" ? 1 : 0.01}
              value={form.value}
              onChange={set("value")}
              placeholder={form.kind === "percent" ? "10" : "100"}
              required
            />
          </div>
          <div>
            <label
              htmlFor="dc-min"
              className={label}
            >
              Minimum spend <span>(rands, optional)</span>
            </label>
            <input
              id="dc-min"
              className={field}
              type="number"
              inputMode="decimal"
              min={0}
              step={1}
              value={form.minSpend}
              onChange={set("minSpend")}
              placeholder="500"
            />
          </div>
          <div>
            <label
              htmlFor="dc-max"
              className={label}
            >
              Maximum uses <span>(optional)</span>
            </label>
            <input
              id="dc-max"
              className={field}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={form.maxUses}
              onChange={set("maxUses")}
              placeholder="No limit"
            />
          </div>
          <div>
            <label
              htmlFor="dc-exp"
              className={label}
            >
              Last day <span>(optional)</span>
            </label>
            <input
              id="dc-exp"
              className={field}
              type="date"
              value={form.expiresAt}
              onChange={set("expiresAt")}
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="mt-5 h-12 rounded-full bg-ink px-7 text-[15px] text-white transition-colors duration-300 hover:bg-gold hover:text-ink disabled:opacity-50"
        >
          {saving ? "Saving..." : "Create code"}
        </button>
      </form>

      {/* Existing codes */}
      <p
        className="mt-8 text-sm text-muted"
        role="status"
      >
        {loading
          ? "Loading..."
          : `${codes.length} code${codes.length === 1 ? "" : "s"}. Uses count paid orders only.`}
      </p>

      <ul className="mt-3 divide-y divide-line rounded-3xl border border-line bg-white/50">
        {!loading && codes.length === 0 && (
          <li className="p-6 text-muted">No codes yet.</li>
        )}
        {codes.map((c) => {
          const expired = c.expired;
          const live = c.is_active && !expired;
          return (
            <li
              key={c.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6 sm:px-6"
            >
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink">
                  <span className="font-medium tracking-wide">{c.code}</span>
                  <span className="text-muted">
                    {c.kind === "percent"
                      ? `${c.value}% off`
                      : `${money(c.value)} off`}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs ${
                      live
                        ? "bg-ink text-white"
                        : "border border-line text-muted"
                    }`}
                  >
                    {live ? "Active" : expired ? "Expired" : "Off"}
                  </span>
                </p>
                <p className="mt-1 flex flex-col gap-0.5 text-sm text-muted sm:mt-0 sm:block">
                  <span>
                    Used {c.uses}
                    {c.max_uses !== null ? ` of ${c.max_uses}` : ""} time
                    {c.uses === 1 && c.max_uses === null ? "" : "s"}
                  </span>
                  <span className="hidden sm:inline"> · </span>
                  <span>{money(c.discounted_cents)} taken off so far</span>
                  {c.min_subtotal_cents > 0 && (
                    <>
                      <span className="hidden sm:inline"> · </span>
                      <span>Spend {money(c.min_subtotal_cents)}+</span>
                    </>
                  )}
                  {c.expires_at && (
                    <>
                      <span className="hidden sm:inline"> · </span>
                      <span>Until {fmtDate(c.expires_at)}</span>
                    </>
                  )}
                </p>
              </div>
              <button
                onClick={() => toggle(c)}
                disabled={busyId === c.id}
                className="h-11 w-full rounded-full border border-line px-4 text-sm text-ink transition-colors duration-300 hover:border-ink disabled:opacity-50 sm:h-10 sm:w-auto"
              >
                {busyId === c.id
                  ? "Saving..."
                  : c.is_active
                    ? "Turn off"
                    : "Turn on"}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
