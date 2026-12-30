import Link from "next/link";
import { BUSINESS } from "@/lib/business";

const ITEMS = ["T-shirts", "Hoodies", "Caps", "Tote bags", "Mugs", "Bottles"];

const BUTTON =
  "mt-8 inline-flex items-center gap-3 rounded-full bg-ink px-7 py-4 text-sm text-white transition-transform duration-500 hover:-translate-y-0.5";

export default function BrandedPrinting() {
  const mailto = `mailto:${BUSINESS.email}?subject=${encodeURIComponent("Branded printing enquiry")}`;

  return (
    <section
      id="printing"
      aria-labelledby="printing-heading"
      className="py-16 sm:py-24"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 sm:px-6 lg:grid-cols-2">
        <div>
          <h2
            id="printing-heading"
            className="max-w-[14ch] font-serif text-[clamp(2.5rem,6vw,4.5rem)] font-light leading-[0.98] text-ink"
          >
            Your brand, printed.
          </h2>
          <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-ink/70 sm:text-lg">
            Branded printing on clothing and items, for businesses, events and
            gifts. For enquiries, contact us by email.
          </p>

          {BUSINESS.email ? (
            <a
              href={mailto}
              className={BUTTON}
            >
              Email us <span aria-hidden="true">→</span>
            </a>
          ) : (
            <Link
              href="/contact"
              className={BUTTON}
            >
              Contact us <span aria-hidden="true">→</span>
            </Link>
          )}
          {BUSINESS.email && (
            <p className="mt-3 text-sm text-muted">{BUSINESS.email}</p>
          )}
        </div>

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {ITEMS.map((item, i) => (
            <li
              key={item}
              className="animate-fade-up grid aspect-square place-items-center rounded-3xl border border-line bg-white p-4 text-center font-serif text-2xl font-light text-ink transition-colors duration-500 hover:bg-stone/40"
              style={{ animationDelay: `${i * 90}ms` }}
            >
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
