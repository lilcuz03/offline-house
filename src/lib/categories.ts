export type SubCategory = {
  label: string;
  slug: string;
  hint: string;
};

export type Category = {
  slug: string;
  label: string;
  tagline: string;
  accent: string;
  children: SubCategory[];
};

export const SITE = {
  name: "Offline House",
  tagline: "Disconnect to reconnect.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};

export const ACCENTS = {
  gold: "#d4af7c",
  sale: "#b3261e",
} as const;

export const CATEGORIES: Category[] = [
  {
    slug: "essentials",
    label: "Essentials",
    tagline: "Everyday things you always end up needing.",
    accent: "#b9a4e6",
    children: [
      {
        label: "Everyday carry",
        slug: "everyday-carry",
        hint: "Small things, big use",
      },
      { label: "Cleaning", slug: "cleaning", hint: "Keep it fresh" },
      {
        label: "Stationery",
        slug: "stationery",
        hint: "Write, plan, organise",
      },
      {
        label: "Batteries and bulbs",
        slug: "batteries-bulbs",
        hint: "Power and light",
      },
    ],
  },
  {
    slug: "beauty",
    label: "Beauty",
    tagline: "Personal care tools worth keeping.",
    accent: "#e59aa8",
    children: [
      {
        label: "Skincare tools",
        slug: "skincare-tools",
        hint: "Rollers and devices",
      },
      { label: "Hair tools", slug: "hair-tools", hint: "Dryers and stylers" },
      {
        label: "Makeup accessories",
        slug: "makeup-accessories",
        hint: "Brushes and organisers",
      },
      { label: "Grooming", slug: "grooming", hint: "Trimmers and shavers" },
    ],
  },
  {
    slug: "gifting",
    label: "Gifting",
    tagline: "Easy things to give, for any occasion.",
    accent: "#a7b49f",
    children: [
      { label: "Gift sets", slug: "gift-sets", hint: "Ready to give" },
      { label: "For her", slug: "gifts-for-her", hint: "Picked for her" },
      { label: "For him", slug: "gifts-for-him", hint: "Picked for him" },
    ],
  },
];

export const ANNOUNCEMENTS = [
  "Free delivery on orders of R1000 or more",
  "Only our top sellers, nothing filler",
  "Secure checkout and easy returns",
  "Disconnect to reconnect",
];

export const POPULAR_SEARCHES = [
  "Gift sets",
  "Sleep mask",
  "Hair tools",
  "Stationery",
];
