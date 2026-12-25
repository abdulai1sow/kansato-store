"use client";

import { useState } from "react";
import { useCart } from "@/components/cart-provider";
import { formatPrice } from "@/lib/format-price";
import { isWeightedMeat } from "@/lib/categories";
import type { Product } from "@/lib/types";

const INGREDIENT_IMAGES: Record<string, string> = {
  "sweet potato leaves":
    "https://images.unsplash.com/photo-1518843875459-f738682238a6?auto=format&fit=crop&w=800&q=80",
  "red palm oil":
    "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=800&q=80",
  onions:
    "https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=800&q=80",
  "habanero garlic":
    "https://images.unsplash.com/photo-1582515073490-39981397c445?auto=format&fit=crop&w=800&q=80",
  beef: "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=800&q=80",
  goat: "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80",
  chicken:
    "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80",
  "cow skins":
    "https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=800&q=80",
  "smoked fish":
    "https://images.unsplash.com/photo-1544943910-4c1dc44aab44?auto=format&fit=crop&w=800&q=80",
  okra: "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=800&q=80",
  "seasoning cubes":
    "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
  bouillon:
    "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80",
  salt: "https://images.unsplash.com/photo-1582515073490-39981397c445?auto=format&fit=crop&w=800&q=80",
};

export function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);
  const [ingredientModalOpen, setIngredientModalOpen] = useState(false);
  const [pounds, setPounds] = useState(1);
  const soldOut = product.stock < 1;
  const weightedMeat = isWeightedMeat(product);
  const purchasable = !product.id.startsWith("fallback-") && !soldOut;

  const ingredients =
    product.category === "Cook ideas" && typeof product.description === "string"
      ? product.description
          .replace(/^\s*Ingredients\s*:\s*/i, "")
          .split(",")
          .map((entry) => entry.trim())
          .filter(Boolean)
      : [];

  function buildIngredientProduct(ingredient: string): Product {
    return {
      ...product,
      id: `${product.id}-${ingredient.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name: ingredient,
      description: `Ingredient for ${product.name}`,
      price: Math.max(
        1,
        Math.round(product.price / Math.max(ingredients.length, 1)),
      ),
      image_url:
        INGREDIENT_IMAGES[ingredient.toLowerCase()] ??
        product.image_url ??
        "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=80",
      stock: product.stock,
    };
  }

  function onAdd() {
    if (!purchasable) return;

    if (product.category === "Cook ideas") {
      ingredients.forEach((ingredient) =>
        addItem(buildIngredientProduct(ingredient)),
      );
    } else {
      addItem(product, weightedMeat ? pounds : 1);
    }

    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  }

  function onAddIngredient(ingredient: string) {
    if (!purchasable) return;

    addItem(buildIngredientProduct(ingredient));
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  }

  return (
    <>
      <article className="group flex h-full min-h-[420px] flex-col overflow-hidden rounded-3xl bg-white/60 p-3 shadow-sm shadow-ink/5 ring-1 ring-ink/5 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-ink/10">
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
            {product.category === "Meats" && product.subcategory
              ? `Meats · ${product.subcategory}`
              : product.category}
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

        {product.category === "Cook ideas" ? (
          <div className="mt-3 min-h-[56px] px-1">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink/45">
              Recipe bundle
            </p>
            <button
              type="button"
              onClick={() => setIngredientModalOpen(true)}
              className="inline-flex h-9 items-center rounded-full border border-forest/20 bg-forest/5 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-forest transition hover:bg-forest/10"
            >
              View ingredients
            </button>
          </div>
        ) : product.description ? (
          <div className="mt-2 min-h-[48px] px-1">
            <p className="line-clamp-2 text-sm leading-5 text-ink/55">
              {product.description}
            </p>
          </div>
        ) : (
          <div className="mt-2 min-h-[48px] px-1" />
        )}

        {weightedMeat && (
          <label className="mx-1 mt-3 block text-xs font-semibold uppercase tracking-wider text-ink/55">
            How many pounds?
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPounds((value) => Math.max(0.5, value - 0.5))}
                disabled={pounds <= 0.5}
                className="h-10 w-10 rounded-full bg-white text-lg text-ink/70 ring-1 ring-ink/10 disabled:opacity-35"
              >
                −
              </button>
              <span className="flex h-10 min-w-20 items-center justify-center rounded-full bg-white text-sm tabular-nums text-ink ring-1 ring-ink/10">
                {pounds} lb{pounds === 1 ? "" : "s"}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPounds((value) => Math.min(product.stock, value + 0.5))
                }
                disabled={pounds >= product.stock}
                className="h-10 w-10 rounded-full bg-white text-lg text-ink/70 ring-1 ring-ink/10 disabled:opacity-35"
              >
                +
              </button>
            </div>
          </label>
        )}

        <button
          type="button"
          onClick={onAdd}
          disabled={!purchasable}
          className="mx-1 mb-1 mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-full bg-forest px-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-paper transition hover:bg-forest-dark active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-ink/30"
        >
          {soldOut ? "Sold out" : added ? "✓ Added" : "Add to cart"}
        </button>
      </article>

      {product.category === "Cook ideas" && ingredientModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
          onClick={() => setIngredientModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg rounded-3xl bg-paper p-5 shadow-2xl ring-1 ring-ink/10"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-forest">
                  Cook ideas
                </p>
                <h3 className="mt-2 font-display text-3xl leading-none text-ink">
                  {product.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIngredientModalOpen(false)}
                className="rounded-full bg-mist px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink/60 hover:text-ink"
              >
                Close
              </button>
            </div>

            <div className="mt-5">
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink/45">
                Ingredients
              </p>
              <div className="max-h-[52vh] overflow-y-auto pr-1">
                <ul className="space-y-2">
                  {ingredients.map((ingredient) => (
                    <li
                      key={ingredient}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-mist bg-white px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={
                            INGREDIENT_IMAGES[ingredient.toLowerCase()] ??
                            "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=80"
                          }
                          alt={ingredient}
                          className="h-12 w-12 rounded-xl object-cover"
                        />
                        <span className="text-sm text-ink/75">
                          {ingredient}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onAddIngredient(ingredient);
                        }}
                        disabled={!purchasable}
                        className="rounded-full bg-forest px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-paper transition hover:bg-forest-dark disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-ink/30"
                      >
                        Add
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onAdd();
                setIngredientModalOpen(false);
              }}
              disabled={!purchasable}
              className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-full bg-forest px-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-paper transition hover:bg-forest-dark disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-ink/30"
            >
              {soldOut ? "Sold out" : added ? "✓ Added" : "Add bundle to cart"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
