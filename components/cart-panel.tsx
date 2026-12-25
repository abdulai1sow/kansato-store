"use client";

import { useEffect, useState } from "react";
import { createCheckoutSession } from "@/app/checkout/actions";
import { useCart } from "@/components/cart-provider";
import { formatPrice } from "@/lib/format-price";
import { isWeightedMeat } from "@/lib/categories";

export function CartPanel() {
  const {
    lines,
    isOpen,
    closeCart,
    removeItem,
    setQuantity,
    itemCount,
    subtotal,
  } = useCart();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeCart();
    }

    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, closeCart]);

  async function onCheckout() {
    setError(null);

    if (lines.some((line) => line.product.id.startsWith("fallback-"))) {
      setError("Remove demo items that are not available for checkout.");
      return;
    }

    setPending(true);

    try {
      const result = await createCheckoutSession(
        lines.map((line) => ({
          productId: line.product.id,
          quantity: line.quantity,
        })),
        { pickupAtStore: true },
      );

      if ("error" in result) {
        setError(result.error);
        setPending(false);
        return;
      }

      window.location.assign(result.url);
    } catch {
      setError("Checkout could not be started.");
      setPending(false);
    }
  }

  return (
    <div
      className={`fixed inset-0 z-50 ${isOpen ? "" : "pointer-events-none"}`}
      aria-hidden={!isOpen}
    >
      <button
        type="button"
        aria-label="Close cart"
        onClick={closeCart}
        className={`absolute inset-0 bg-ink/40 transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "opacity-0"
        }`}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className={`absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-paper shadow-2xl transition-transform duration-300 ease-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <header className="flex items-center justify-between border-b border-mist bg-forest px-5 py-5">
          <div>
            <h2
              id="cart-title"
              className="font-display text-2xl leading-none text-paper"
            >
              Your bag
            </h2>
            <p className="mt-1 text-xs uppercase tracking-[0.14em] text-paper/60">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </p>
          </div>
          <button
            type="button"
            onClick={closeCart}
            className="rounded-full bg-paper/10 px-3 py-1.5 text-xs uppercase tracking-[0.16em] text-paper transition hover:bg-paper/20"
          >
            Close
          </button>
        </header>

        <div className="border-b border-mist bg-forest px-5 py-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-paper/60">
            Pickup location
          </p>
          <p className="mt-2 font-display text-xl leading-tight text-paper">
            5157 Old National Hwy
          </p>
          <p className="text-sm text-paper/75">College Park, GA 30349</p>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {lines.length === 0 ? (
            <p className="pt-10 text-sm text-ink/55">Your bag is empty.</p>
          ) : (
            <ul className="divide-y divide-mist">
              {lines.map((line) => (
                <li key={line.product.id} className="flex gap-4 py-4">
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-mist">
                    {line.product.image_url && (
                      <img
                        src={line.product.image_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="truncate font-display text-lg leading-none">
                        {line.product.name}
                      </p>
                      <p className="shrink-0 text-sm font-semibold tabular-nums text-coral-dark">
                        {formatPrice(line.product.price * line.quantity)}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center overflow-hidden rounded-full ring-1 ring-ink/10">
                        <button
                          type="button"
                          aria-label={`Decrease ${line.product.name} quantity`}
                          onClick={() =>
                            setQuantity(
                              line.product.id,
                              line.quantity -
                                (isWeightedMeat(line.product) ? 0.5 : 1),
                            )
                          }
                          className="h-8 w-8 text-ink/70 hover:bg-mist hover:text-ink"
                        >
                          −
                        </button>
                        <span className="w-12 text-center text-sm tabular-nums">
                          {line.quantity}
                          {isWeightedMeat(line.product) ? " lb" : ""}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase ${line.product.name} quantity`}
                          onClick={() =>
                            setQuantity(
                              line.product.id,
                              line.quantity +
                                (isWeightedMeat(line.product) ? 0.5 : 1),
                            )
                          }
                          disabled={line.quantity >= line.product.stock}
                          className="h-8 w-8 text-ink/70 hover:bg-mist hover:text-ink disabled:text-ink/25 disabled:hover:bg-transparent"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(line.product.id)}
                        className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/40 hover:text-coral-dark"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="border-t border-mist bg-white/60 px-5 py-5">
          <div className="mb-4 flex items-baseline justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-ink/50">
              Total
            </span>
            <span className="font-display text-3xl tabular-nums text-forest-dark">
              {formatPrice(subtotal)}
            </span>
          </div>

          <div className="mb-4 rounded-2xl border border-forest/20 bg-forest/5 px-3 py-3 text-sm text-ink/75">
            <p className="font-medium text-ink">Pickup at store only</p>
            <p className="mt-1 text-xs uppercase tracking-[0.12em] text-ink/45">
              All orders are collected in person
            </p>
            <p className="mt-2 text-sm text-ink/70">
              5157 Old National Hwy, College Park, GA 30349
            </p>
          </div>

          {error && (
            <p className="mb-3 rounded-xl bg-coral/10 px-3 py-2 text-sm text-coral-dark">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={onCheckout}
            disabled={pending || lines.length === 0}
            className="h-14 w-full rounded-full bg-coral text-sm font-semibold uppercase tracking-[0.18em] text-paper shadow-sm shadow-coral/30 transition hover:bg-coral-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-ink/15 disabled:text-ink/40 disabled:shadow-none"
          >
            {pending ? "Redirecting…" : "Proceed to pickup checkout"}
          </button>
          <p className="mt-3 text-center text-[11px] uppercase tracking-[0.12em] text-ink/40">
            Secure payment via Stripe
          </p>
        </footer>
      </aside>
    </div>
  );
}
