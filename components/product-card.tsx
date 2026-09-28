"use client";

import { useState } from "react";
import { useCart } from "@/components/cart-provider";
import { formatPrice } from "@/lib/format-price";
import type { Product } from "@/lib/types";

export function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);
  const soldOut = product.stock < 1;
  const purchasable = Boolean(product.stripe_price_id) && !soldOut;

  function onAdd() {
    if (!purchasable) return;
    addItem(product);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl bg-white/60 p-3 shadow-sm shadow-ink/5 ring-1 ring-ink/5 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-ink/10">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-mist">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center font-display text-5xl text-ink/15">
            {product.name.slice(0, 1)}
          </div>
        )}

        <span className="absolute left-3 top-3 rounded-full bg-forest px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-paper shadow-sm">
          {product.category}
        </span>

        {soldOut && (
          <span className="absolute right-3 top-3 rounded-full bg-ink/85 px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-paper">
            Sold out
          </span>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-4 px-1 pt-4">
        <h2 className="font-display text-[1.3rem] leading-none tracking-tight text-ink">
          {product.name}
        </h2>
        <p className="shrink-0 text-base font-semibold tabular-nums text-coral-dark">
          {formatPrice(product.price)}
        </p>
      </div>

      {product.description && (
        <p className="mt-2 line-clamp-2 px-1 text-sm leading-5 text-ink/55">
          {product.description}
        </p>
      )}

      <button
        type="button"
        onClick={onAdd}
        disabled={!purchasable}
        className="mx-1 mb-1 mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-forest px-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-paper transition hover:bg-forest-dark active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-ink/30"
      >
        {soldOut ? "Sold out" : added ? "✓ Added" : "Add to cart"}
      </button>
    </article>
  );
}
