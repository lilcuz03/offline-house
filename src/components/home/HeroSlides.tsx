"use client";

import Link from "next/link";
import { getImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/categories";

const HEADLINES: Record<string, string> = {
  essentials: "The everyday, done well.",
  beauty: "Time for yourself.",
  gifting: "Easy to give. Lovely to get.",
};

const DELAY = 6000;

function Picture({ slug, first }: { slug: string; first: boolean }) {
  const common = { alt: "", fill: true, sizes: "100vw" } as const;
  const wide = getImageProps({
    ...common,
    src: `/slides/${slug}-wide.png`,
  }).props;
  const tall = getImageProps({
    ...common,
    src: `/slides/${slug}-tall.png`,
  }).props;

  return (
    <picture>
      <source
        media="(min-width: 768px)"
        srcSet={wide.srcSet}
        sizes="100vw"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        {...tall}
        alt=""
        loading={first ? "eager" : "lazy"}
        fetchPriority={first ? "high" : "auto"}
        className="object-cover"
      />
    </picture>
  );
}

export default function HeroSlides() {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState(false);
  const [paused, setPaused] = useState(false);

  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    if (hover || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => goTo((active + 1) % CATEGORIES.length), DELAY);
    return () => clearTimeout(t);
  }, [active, hover, paused]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Shop by category"
      className="bg-ivory"
    >
      <h1 className="sr-only">
        Offline House: essentials, beauty and gifts, delivered across South
        Africa
      </h1>

      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setActive(Math.round(el.scrollLeft / el.clientWidth));
        }}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
        onPointerLeave={() => setHover(false)}
        onTouchStart={() => setPaused(true)}
        onFocusCapture={() => setPaused(true)}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
      >
        {CATEGORIES.map((c, i) => (
          <Link
            key={c.slug}
            href={`/collections/${c.slug}`}
            style={{ "--accent": c.accent } as React.CSSProperties}
            className="group relative isolate block h-[72svh] min-h-[28rem] w-full shrink-0 snap-start overflow-hidden bg-[color-mix(in_srgb,var(--accent)_30%,var(--ivory))] md:h-[min(40rem,70svh)]"
          >
            <span className="absolute inset-0 -z-20 transition-transform duration-[1400ms] ease-out group-hover:scale-[1.03]">
              <Picture
                slug={c.slug}
                first={i === 0}
              />
            </span>
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-gradient-to-t from-ivory/95 via-ivory/20 to-transparent md:bg-gradient-to-r md:from-ivory/85 md:via-ivory/30"
            />
            <span
              className={`mx-auto flex h-full max-w-7xl flex-col items-center justify-end px-5 pb-10 text-center transition-all duration-1000 sm:px-6 md:items-start md:justify-center md:pb-0 md:text-left ${
                active === i
                  ? "translate-y-0 opacity-100"
                  : "translate-y-4 opacity-0"
              }`}
            >
              <span className="text-xs uppercase tracking-[0.3em] text-gold-deep">
                {c.label}
              </span>
              <span className="mt-3 max-w-[12ch] font-serif text-[clamp(2.75rem,6vw,5rem)] font-light leading-[1] text-ink">
                {HEADLINES[c.slug] ?? c.label}
              </span>
              <span className="mt-6 inline-flex h-12 items-center rounded-full bg-ink px-7 text-sm text-white">
                Shop {c.label.toLowerCase()} →
              </span>
            </span>
          </Link>
        ))}
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-center gap-5 px-5 py-4 sm:gap-10">
        {CATEGORIES.map((c, i) => (
          <button
            key={c.slug}
            type="button"
            aria-current={active === i}
            onClick={() => {
              setPaused(true);
              goTo(i);
            }}
            className={`border-b py-2 text-xs uppercase tracking-[0.2em] transition-colors ${
              active === i
                ? "border-ink text-ink"
                : "border-transparent text-muted"
            }`}
          >
            {c.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play slideshow" : "Pause slideshow"}
          className="grid h-9 w-9 place-items-center rounded-full border border-line text-xs text-ink"
        >
          {paused ? "▶" : "❚❚"}
        </button>
      </div>
    </section>
  );
}
