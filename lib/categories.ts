import type { Product } from "@/lib/types";

export const CATEGORIES = [
  "Home",
  "Table",
  "Pantry",
  "Produce",
  "Bakery",
  "Grocery",
  "Meats",
  "Cook ideas",
] as const;

export const MEAT_SUBCATEGORIES = ["Beef", "Goat", "Chicken", "Other"] as const;

const CATEGORY_BY_NAME: Record<string, (typeof CATEGORIES)[number]> = {
  "Cedar incense": "Home",
  "Brass candle holder": "Home",
  "Wool throw": "Home",
  "Stoneware cup": "Table",
  "Linen napkin set": "Table",
  "Olive oil, 500ml": "Pantry",
  Bananas: "Produce",
  Apples: "Produce",
  Spinach: "Produce",
  "Sourdough loaf": "Bakery",
  Croissants: "Bakery",
  "Whole grain bread": "Bakery",
  Milk: "Grocery",
  Eggs: "Grocery",
  Rice: "Grocery",
  "Meal prep bundle": "Cook ideas",
  "Dinner starter kit": "Cook ideas",
};

type ProductRow = Omit<Product, "category"> & { category?: string | null };

export function withCategory(product: ProductRow): Product {
  const fromDatabase = product.category?.trim();
  return {
    ...product,
    category: fromDatabase || CATEGORY_BY_NAME[product.name] || "Grocery",
  };
}

export function isWeightedMeat(
  product: Pick<Product, "category" | "subcategory">,
) {
  return (
    product.category === "Meats" &&
    (product.subcategory === "Beef" || product.subcategory === "Goat")
  );
}
