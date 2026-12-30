import { getSupabase, supabaseConfigured } from "@/lib/supabase";

const PROMISES = [
  {
    title: "Quality we stand behind",
    body: "Faulty, unsafe or not as described? Return it within 6 months for a repair, replacement or refund.",
  },
  {
    title: "Clear delivery",
    body: "7 to 14 working days. Free courier on orders of R1000 or more, otherwise R200. Ts & Cs apply.",
  },
  {
    title: "Help when you need it",
    body: "Question about an order or a product? Send us a message and we will help you sort it out.",
  },
];

async function getApprovedReviews() {
  if (!supabaseConfigured) return [];
  const { data, error } = await getSupabase()
    .from("product_reviews")
    .select("id, name, rating, body")
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(6);
  if (error) {
    console.error("Home reviews:", error.message);
    return [];
  }
  return data ?? [];
}

export default async function ServiceQuality() {
  const reviews = await getApprovedReviews();

  return (
    <section
      aria-labelledby="quality-heading"
      className="bg-stone/25 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6">
        <h2
          id="quality-heading"
          className="max-w-[18ch] font-serif text-[clamp(2.5rem,6vw,4.5rem)] font-light leading-[0.98] text-ink"
        >
          Our service and quality promise.
        </h2>

        <ul className="mt-10 grid gap-4 md:grid-cols-3 lg:gap-5">
          {PROMISES.map((p, i) => (
            <li
              key={p.title}
              className="animate-fade-up rounded-3xl border border-line bg-white p-6 transition-shadow duration-500 hover:shadow-[0_30px_60px_-40px_rgba(0,0,0,0.35)] sm:p-8"
              style={{ animationDelay: `${i * 120}ms` }}
            >
              <h3 className="font-serif text-2xl font-light text-ink">
                {p.title}
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">
                {p.body}
              </p>
            </li>
          ))}
        </ul>

        {reviews.length > 0 && (
          <>
            <h3 className="mt-14 font-serif text-3xl font-light text-ink">
              From our customers
            </h3>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {reviews.map((r) => (
                <li
                  key={r.id}
                  className="rounded-3xl border border-line bg-white p-6"
                >
                  <p
                    role="img"
                    aria-label={`${r.rating} out of 5 stars`}
                    className="text-gold"
                  >
                    {"★".repeat(r.rating)}
                  </p>
                  <blockquote className="mt-3 text-[15px] leading-relaxed text-ink">
                    {r.body}
                  </blockquote>
                  <p className="mt-4 text-sm text-muted">{r.name}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
