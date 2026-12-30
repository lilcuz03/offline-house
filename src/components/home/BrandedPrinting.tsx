"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BUSINESS } from "@/lib/business";

/* Pictures live in /public/printing/. */
const ITEMS = [
  { label: "T-shirts", image: "/printing/tshirts.png" },
  { label: "Hoodies", image: "/printing/hoodies.png" },
  { label: "Caps", image: "/printing/caps.png" },
  { label: "Tote bags", image: "/printing/totes.png" },
  { label: "Mugs", image: "/printing/mugs.png" },
  { label: "Bottles", image: "/printing/bottles.png" },
];

const BUTTON =
  "inline-flex h-14 items-center gap-3 rounded-full bg-ink px-8 text-sm text-white transition-transform duration-500 hover:-translate-y-0.5";

export default function BrandedPrinting() {
  const grid = useRef<HTMLUListElement>(null);
  const [seen, setSeen] = useState(false);
  const mailto = `mailto:${BUSINESS.email}?subject=${encodeURIComponent("Branded printing enquiry")}`;

  // Reveal the tiles the first time they scroll into view
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section
      id="printing"
      aria-labelledby="printing-heading"
      className="scroll-mt-48 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-gold-deep">
              Branded printing
            </p>
            <h2
              id="printing-heading"
              className="mt-3 font-serif text-[clamp(2.5rem,6vw,4.5rem)] font-light leading-[0.98] text-ink"
            >
              Your brand, printed.
            </h2>
            <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-ink/70 sm:text-lg">
              Printing on clothing and items, for businesses, events and gifts.
            </p>
          </div>

          <div className="lg:text-right">
            {BUSINESS.email ? (
              <a
                href={mailto}
                className={BUTTON}
              >
                Email us your idea <span aria-hidden="true">→</span>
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
        </div>

        <ul
          ref={grid}
          className="mt-10 grid grid-cols-2 gap-3 sm:mt-14 sm:gap-5 lg:grid-cols-3"
        >
          {ITEMS.map((item, i) => (
            <li
              key={item.label}
              data-in={seen}
              className="reveal-tile"
              style={{ transitionDelay: `${i * 110}ms` }}
            >
              <figure className="group">
                <div className="relative aspect-square overflow-hidden rounded-[28px] bg-[#f9eee4]">
                  <Image
                    src={item.image}
                    alt={`${item.label} with your logo printed on it`}
                    fill
                    sizes="(min-width: 1280px) 26rem, (min-width: 1024px) 33vw, 50vw"
                    className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.06]"
                  />
                </div>
                <figcaption className="mt-3 text-center font-serif text-xl text-ink sm:text-2xl">
                  {item.label}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
