import Image from "next/image";
import Link from "next/link";
import HeroAddButton from "./HeroAddButton";
import HeroShop from "./HeroShop";
import { getCollectionProducts } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/categories";

const rands = (n: number) =>
  `R${n.toLocaleString("en-ZA", { maximumFractionDigits: 2 })}`;

export default async function ProductHero() {
  const products = await getCollectionProducts("top-sellers");
  const p = products.find((x) => x.image);
  if (!p?.image) return <HeroShop />;

  const onSale = !!p.compareAtPrice && p.compareAtPrice > p.price;

  return (
    <section
      aria-labelledby="hero-heading"
      className="bg-ivory"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-6 sm:px-6 sm:py-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <Link
          href={`/products/${p.slug}`}
          className="animate-tile-in group relative block aspect-square overflow-hidden rounded-[28px] bg-stone/30 lg:aspect-auto lg:h-[min(34rem,70svh)]"
        >
          <Image
            src={p.image}
            alt={p.name}
            fill
            priority
            sizes="(min-width: 1024px) 55vw, 100vw"
            className="object-cover transition-transform duration-700 group-hover:scale-105"
          />
        </Link>

        <div className="animate-fade-up">
          <h1
            id="hero-heading"
            className="text-xs uppercase tracking-[0.24em] text-gold-deep"
          >
            Essentials, beauty and gifts, delivered in South Africa
          </h1>
          <h2 className="mt-4 font-serif text-[clamp(2.25rem,5vw,4rem)] font-light leading-[1.02] text-ink">
            {p.name}
          </h2>
          <p className="mt-4 flex items-baseline gap-3 text-2xl text-ink">
            {rands(p.price)}
            {onSale && (
              <s className="text-base text-muted">{rands(p.compareAtPrice!)}</s>
            )}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <HeroAddButton
              item={{
                id: p.id,
                slug: p.slug,
                name: p.name,
                price: p.price,
                image: p.image,
              }}
            />
            <Link
              href={`/products/${p.slug}`}
              className="inline-flex h-14 items-center rounded-full border border-ink/30 px-7 text-[15px] text-ink transition-colors duration-300 hover:bg-ink hover:text-white"
            >
              View details
            </Link>
          </div>

          <p className="mt-5 text-sm text-muted">
            Free delivery on orders of R1000 or more
          </p>

          <ul className="mt-6 flex flex-wrap gap-2 border-t border-line pt-6">
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/collections/${c.slug}`}
                  className="inline-block rounded-full border border-line bg-white px-5 py-2.5 text-sm text-ink transition-colors hover:border-ink"
                >
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
