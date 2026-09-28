import type { Product } from "@/lib/types";

export const CATEGORIES = ["Home", "Table", "Pantry"] as const;

const CATEGORY_BY_NAME: Record<string, (typeof CATEGORIES)[number]> = {
  "Cedar incense": "Home",
  "Brass candle holder": "Home",
  "Wool throw": "Home",
  "Stoneware cup": "Table",
  "Linen napkin set": "Table",
  "Olive oil, 500ml": "Pantry",
};

type ProductRow = Omit<Product, "category"> & { category?: string | null };

export function withCategory(product: ProductRow): Product {
  const fromDatabase = product.category?.trim();
  return {
    ...product,
    category: fromDatabase || CATEGORY_BY_NAME[product.name] || "Home",
  };
}
