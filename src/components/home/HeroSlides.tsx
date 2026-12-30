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

/* The box around the picture has the same shape as the picture itself,
   so nothing is ever cropped: 3:2 on desktop, 2:3 on phones and tablets. */
function Picture({ slug, first }: { slug: string; first: boolean }) {
  const common = { alt: "", fill: true } as const;
  const wide = getImageProps({
    ...common,
    sizes: "60rem",
    src: `/slides/${slug}-wide.png`,
  }).props;
  const tall = getImageProps({
    ...common,
    sizes: "(min-width: 640px) 30rem, 100vw",
    src: `/slides/${slug}-tall.png`,
  }).props;

  return (
    <picture>
      <source
        media="(min-width: 1024px)"
        srcSet={wide.srcSet}
        sizes="60rem"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        {...tall}
        alt=""
        loading={first ? "eager" : "lazy"}
        fetchPriority={first ? "high" : "auto"}
        className="object-contain"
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
        onFocusCapture={(e) =>
          e.target.matches(":focus-visible") && setHover(true)
        }
        onBlurCapture={() => setHover(false)}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
      >
        {CATEGORIES.map((c, i) => (
          <Link
            key={c.slug}
            href={`/collections/${c.slug}`}
            className="group relative isolate block w-full shrink-0 snap-start overflow-hidden bg-[#f9eee4] lg:h-[min(40rem,70svh)]"
          >
            <span className="relative mx-auto block aspect-[2/3] w-full max-w-[30rem] sm:max-lg:[mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)] lg:absolute lg:inset-y-0 lg:right-0 lg:-z-10 lg:mx-0 lg:aspect-[3/2] lg:h-full lg:w-auto lg:max-w-none lg:[mask-image:linear-gradient(to_right,transparent,black_18%)]">
              <Picture
                slug={c.slug}
                first={i === 0}
              />
            </span>
            <span
              className={`absolute inset-x-0 bottom-0 mx-auto flex max-w-7xl flex-col items-center px-5 pb-4 text-center transition-all duration-1000 sm:px-6 lg:inset-y-0 lg:items-start lg:justify-center lg:pb-0 lg:text-left ${
                active === i
                  ? "translate-y-0 opacity-100"
                  : "translate-y-4 opacity-0"
              }`}
            >
              <span className="text-xs uppercase tracking-[0.3em] text-gold-deep">
                {c.label}
              </span>
              <span className="mt-2 font-serif text-[clamp(1.75rem,8vw,2.5rem)] font-light leading-[1] text-ink lg:mt-3 lg:max-w-[12ch] lg:text-[clamp(3rem,5vw,5rem)]">
                {HEADLINES[c.slug] ?? c.label}
              </span>
              <span className="mt-4 inline-flex h-11 items-center rounded-full bg-ink px-7 text-sm text-white transition-transform duration-500 group-hover:scale-105 lg:mt-6 lg:h-12">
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
