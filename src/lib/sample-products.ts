/*
 * SAMPLE DATA. This stands in for Supabase so every page has something to
 * show. Replace the three functions at the bottom with real queries once the
 * products table is wired up; the pages call only those functions.
 */

export type SampleProduct = {
  id: string;
  slug: string;
  name: string;
  category?: string | null;
  /** Rands (not cents). */
  price: number;
  compareAtPrice?: number | null;
  image?: string | null;
  hoverImage?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  badge?: string | null;
  description?: string;
  /** Collection slugs this product appears in. */
  collections: string[];
};

const PRODUCTS: SampleProduct[] = [
{
    id: "1",
    slug: "silk-sleep-mask",
    name: "Silk Sleep Mask",
    category: "Beauty",
    price: 219,
    rating: 4.8,
    reviewCount: 87,
    description: "Sample product. Replace with your real description.",
    collections: ["beauty", "top-sellers"],
  },
  {
    id: "7",
    slug: "desk-organiser",
    name: "Oak Desk Organiser",
    category: "Living",
    price: 499,
    rating: 4.7,
    reviewCount: 42,
    description: "Sample product. Replace with your real description.",
    collections: ["living"],
  },
  {
    id: "2",
    slug: "travel-organiser",
    name: "Travel Organiser",
    category: "Essentials",
    price: 159,
    rating: 4.6,
    reviewCount: 119,
    description: "Sample product. Replace with your real description.",
    collections: ["essentials", "top-sellers"],
  },
];

/** Products in a collection, by collection slug. Pass extra slugs (such as a parent category) to widen it. */
export function getCollectionProducts(...slugs: string[]): SampleProduct[] {
  return PRODUCTS.filter((p) => p.collections.some((c) => slugs.includes(c)));
}

export function searchProducts(query: string): SampleProduct[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return PRODUCTS.filter((p) =>
    [p.name, p.category ?? "", p.description ?? ""].some((t) =>
      t.toLowerCase().includes(q),
    ),
  );
}

export function getProduct(slug: string): SampleProduct | null {
  return PRODUCTS.find((p) => p.slug === slug) ?? null;
}

export function getProductSlugs(): string[] {
  return PRODUCTS.map((p) => p.slug);
}
