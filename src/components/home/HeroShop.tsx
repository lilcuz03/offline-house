import Image from "next/image";
import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";

/* Add photos to /public/hero/ and put their paths here, e.g. "/hero/beauty.jpg".
   A card without a photo shows its category colour instead. */
const PHOTOS: Record<string, string> = {
  essentials: "",
  beauty: "",
  gifting: "",
};

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";

export default function HeroShop() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden bg-ivory"
    >
      <div className="mx-auto max-w-7xl px-5 pb-12 pt-10 sm:px-6 sm:pb-16 sm:pt-10">
        <div className="animate-fade-up flex flex-col items-center text-center">
          {/* 3D store name */}
          <p className="font-serif text-[clamp(2rem,8vw,3.5rem)] font-semibold uppercase leading-none tracking-[0.08em] text-ink [text-shadow:0_1px_0_var(--gold),0_2px_0_var(--gold),0_3px_0_var(--gold),0_4px_0_var(--gold-deep),0_5px_0_var(--gold-deep),0_12px_18px_rgb(0_0_0/0.22)]">
            Offline House
          </p>
          <p className="mt-4 text-xs uppercase tracking-[0.3em] text-gold-deep">
            Disconnect to reconnect
          </p>

          <h1
            id="hero-heading"
            className="mt-6 max-w-[30ch] font-serif text-[clamp(1.75rem,3.6vw,2.5rem)] font-light leading-[1.08] text-ink"
          >
            Essentials, beauty and gifts, delivered across South Africa.
          </h1>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              href="/collections/top-sellers"
              className={`inline-flex h-14 items-center gap-3 rounded-full bg-ink px-8 text-[15px] text-white transition-transform duration-500 ${EASE} hover:scale-[1.03]`}
            >
              Shop now <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/collections/deals"
              className="inline-flex h-14 items-center rounded-full border border-ink/30 px-7 text-[15px] text-ink transition-colors duration-300 hover:bg-ink hover:text-white"
            >
              See deals
            </Link>
          </div>
        </div>

        <ul className="mt-10 grid gap-4 sm:grid-cols-3 lg:gap-5">
          {CATEGORIES.map((c, i) => (
            <li
              key={c.slug}
              className="animate-tile-in"
              style={{ animationDelay: `${200 + i * 140}ms` }}
            >
              <Link
                href={`/collections/${c.slug}`}
                style={{ "--accent": c.accent } as React.CSSProperties}
                className={`group relative isolate flex h-48 flex-col justify-end overflow-hidden rounded-[28px] bg-[color-mix(in_srgb,var(--accent)_55%,white)] p-6 transition-transform duration-500 ${EASE} hover:-translate-y-1 sm:h-64`}
              >
                {PHOTOS[c.slug] ? (
                  <>
                    <Image
                      src={PHOTOS[c.slug]}
                      alt=""
                      fill
                      sizes="(min-width: 640px) 33vw, 100vw"
                      className={`-z-20 object-cover transition-transform duration-700 ${EASE} group-hover:scale-105`}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 bg-gradient-to-t from-white/95 via-white/40 to-transparent"
                    />
                  </>
                ) : (
                  <span
                    aria-hidden="true"
                    className={`absolute -right-12 -top-12 -z-10 h-40 w-40 rounded-full bg-(--accent) opacity-70 transition-transform duration-700 ${EASE} group-hover:scale-150 sm:h-52 sm:w-52`}
                  />
                )}
                <span className="font-serif text-4xl font-light text-ink">
                  {c.label}
                </span>
                <span className="mt-1 text-sm text-ink/70">{c.tagline}</span>
                <span className="mt-3 text-sm font-medium text-ink">
                  Shop {c.label.toLowerCase()} <span aria-hidden="true">→</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-8 text-center text-sm text-muted">
          Free delivery on orders of R1000 or more · Easy returns
        </p>
      </div>
    </section>
  );
}
