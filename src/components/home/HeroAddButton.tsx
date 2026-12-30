"use client";

import { useCart, type AddToCartInput } from "../CartProvider";

export default function HeroAddButton({ item }: { item: AddToCartInput }) {
  const { addItem } = useCart();
  return (
    <button
      type="button"
      onClick={() => addItem(item)}
      className="inline-flex h-14 items-center rounded-full bg-ink px-8 text-[15px] text-white transition-transform duration-500 hover:scale-[1.03] active:scale-[0.98]"
    >
      Add to bag
    </button>
  );
}
