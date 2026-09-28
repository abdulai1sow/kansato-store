"use client";

import { useMemo, useState } from "react";
import { AuthStatus } from "@/components/auth-status";
import { CartPanel } from "@/components/cart-panel";
import { CartProvider, useCart } from "@/components/cart-provider";
import { ProductCard } from "@/components/product-card";
import { CATEGORIES } from "@/lib/categories";
import type { Product } from "@/lib/types";

export function Storefront({
  products,
  userEmail,
  firstName,
}: {
  products: Product[];
  userEmail: string | null;
  firstName: string | null;
}) {
  return (
    <CartProvider>
      <StorefrontView
        products={products}
        userEmail={userEmail}
        firstName={firstName}
      />
    </CartProvider>
  );
}

function StorefrontView({
  products,
  userEmail,
  firstName,
}: {
  products: Product[];
  userEmail: string | null;
  firstName: string | null;
}) {
  const { itemCount, openCart } = useCart();
  const [category, setCategory] = useState<string>("All");

  const categories = useMemo(() => {
    const present = new Set(products.map((product) => product.category));
    return CATEGORIES.filter((name) => present.has(name));
  }, [products]);

  const visible = products.filter(
    (product) => category === "All" || product.category === category,
  );

  const sections =
    category === "All"
      ? categories
          .map((name) => ({
            name,
            products: visible.filter((product) => product.category === name),
          }))
          .filter((section) => section.products.length > 0)
      : [{ name: category, products: visible }];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-mist/70 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <p className="font-display text-2xl tracking-tight text-forest-dark">
            Kansato
          </p>
          <div className="flex items-center gap-3">
            <AuthStatus email={userEmail} />
            <button
              type="button"
              onClick={openCart}
              className="relative inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-paper transition hover:bg-forest-dark"
            >
              Bag
              {itemCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-coral px-1.5 text-[10px] tabular-nums text-paper">
                  {itemCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-forest">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(224,165,60,0.35),transparent_55%),radial-gradient(circle_at_85%_0%,rgba(239,106,76,0.3),transparent_45%)]"
        />
        <div className="relative mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
            {firstName ? `Welcome back, ${firstName}` : "New season"}
          </p>
          <h1 className="mt-3 max-w-xl font-display text-4xl leading-tight tracking-tight text-paper sm:text-6xl">
            Everyday goods, made to last.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-paper/75 sm:text-base">
            Small-batch pieces for the home, the table, and the pantry. Checkout
            is secure and handled by Stripe.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-5 pb-20 pt-10">
        <div className="mb-8 flex flex-wrap items-center gap-2">
          {["All", ...categories].map((name) => {
            const selected = category === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => setCategory(name)}
                aria-pressed={selected}
                className={`h-10 rounded-full px-5 text-[11px] font-semibold uppercase tracking-[0.16em] transition ${
                  selected
                    ? "bg-coral text-paper shadow-sm shadow-coral/30"
                    : "bg-white/70 text-ink/60 ring-1 ring-ink/10 hover:text-ink hover:ring-ink/20"
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>

        {products.length === 0 ? (
          <p className="text-sm text-ink/55">Nothing is listed yet.</p>
        ) : (
          <div className="space-y-16">
            {sections.map((section) => (
              <section
                key={section.name}
                aria-labelledby={`category-${section.name}`}
              >
                <div className="mb-6 flex items-baseline justify-between">
                  <h2
                    id={`category-${section.name}`}
                    className="font-display text-3xl tracking-tight text-forest-dark"
                  >
                    {section.name}
                  </h2>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/40">
                    {section.products.length}{" "}
                    {section.products.length === 1 ? "item" : "items"}
                  </p>
                </div>
                <ul className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                  {section.products.map((product) => (
                    <li key={product.id}>
                      <ProductCard product={product} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>

      <p className="sr-only" aria-live="polite">
        {itemCount} {itemCount === 1 ? "item" : "items"} in bag
      </p>
      <CartPanel />
    </>
  );
}
