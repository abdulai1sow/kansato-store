import { withCategory } from "@/lib/categories";
import { Storefront } from "@/components/storefront";
import { getCurrentSession } from "@/lib/firebase/server";

export const dynamic = "force-dynamic";

const FALLBACK_PRODUCTS: Array<{
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  stripe_price_id: string | null;
  stock: number;
  category: string;
  subcategory?: string | null;
}> = [
  {
    id: "fallback-1",
    name: "Bananas",
    description: "Sweet, ripe bananas from local farms.",
    price: 199,
    image_url:
      "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=900&q=80",
    stripe_price_id: null,
    stock: 20,
    category: "Produce",
  },
  {
    id: "fallback-2",
    name: "Apples",
    description: "Crisp and juicy apples, perfect for snacking.",
    price: 299,
    image_url:
      "https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?auto=format&fit=crop&w=900&q=80",
    stripe_price_id: null,
    stock: 18,
    category: "Produce",
  },
  {
    id: "fallback-3",
    name: "Spinach",
    description: "Fresh spinach leaves for smoothies and salads.",
    price: 249,
    image_url:
      "https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=900&q=80",
    stripe_price_id: null,
    stock: 12,
    category: "Produce",
  },
  {
    id: "fallback-4",
    name: "Sourdough loaf",
    description: "Slow-fermented sourdough with a crisp crust.",
    price: 599,
    image_url:
      "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80",
    stripe_price_id: null,
    stock: 10,
    category: "Bakery",
  },
  {
    id: "fallback-5",
    name: "Croissants",
    description: "Buttery, flaky pastries baked fresh daily.",
    price: 449,
    image_url:
      "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=900&q=80",
    stripe_price_id: null,
    stock: 14,
    category: "Bakery",
  },
  {
    id: "fallback-6",
    name: "Milk",
    description: "Whole milk from local dairy farms.",
    price: 329,
    image_url:
      "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=900&q=80",
    stripe_price_id: null,
    stock: 16,
    category: "Grocery",
  },
  {
    id: "fallback-7",
    name: "Eggs",
    description: "Free-range eggs packed for breakfast and baking.",
    price: 399,
    image_url:
      "https://images.unsplash.com/photo-1518569656558-1f25e69d93d7?auto=format&fit=crop&w=900&q=80",
    stripe_price_id: null,
    stock: 22,
    category: "Grocery",
  },
  {
    id: "fallback-8",
    name: "Rice",
    description: "Premium long-grain rice for every meal.",
    price: 279,
    image_url:
      "https://images.unsplash.com/photo-1586201375761-83865001b9a6?auto=format&fit=crop&w=900&q=80",
    stripe_price_id: null,
    stock: 25,
    category: "Grocery",
  },
  {
    id: "fallback-9",
    name: "Meal prep bundle",
    description: "A ready-to-cook set with pantry essentials for quick meals.",
    price: 1299,
    image_url:
      "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80",
    stripe_price_id: null,
    stock: 8,
    category: "Cook ideas",
  },
  {
    id: "fallback-10",
    name: "Dinner starter kit",
    description: "A simple starter bundle for easy weeknight cooking.",
    price: 1499,
    image_url:
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80",
    stripe_price_id: null,
    stock: 6,
    category: "Cook ideas",
  },
  {
    id: "fallback-11",
    name: "Sweet Potato Stew",
    description:
      "Ingredients: sweet potato leaves, red palm oil, onions, habanero garlic, beef, goat, chicken, cow skins, smoked fish, okra, seasoning cubes, bouillon, salt.",
    price: 1899,
    image_url: "/images/sweet-potato-stew.jpg",
    stripe_price_id: null,
    stock: 5,
    category: "Cook ideas",
  },
];

function mergeProductsWithFallback(
  serverProducts: Array<{
    id: string;
    name: string;
    description?: string | null;
    price?: number;
    image_url?: string | null;
    stripe_price_id?: string | null;
    stock?: number;
    category?: string;
    subcategory?: string | null;
  }>,
) {
  const byName = new Map<string, (typeof FALLBACK_PRODUCTS)[number]>();

  for (const product of FALLBACK_PRODUCTS) {
    byName.set(product.name.toLowerCase(), product);
  }

  for (const product of serverProducts) {
    if (!product?.name) continue;
    const key = product.name.toLowerCase();
    byName.set(key, {
      id: product.id || `server-${key}`,
      name: product.name,
      description: product.description ?? null,
      price: Number(product.price ?? 0),
      image_url: product.image_url ?? null,
      stripe_price_id: product.stripe_price_id ?? null,
      stock: Number(product.stock ?? 0),
      category: product.category ?? "Grocery",
      subcategory: product.subcategory ?? null,
    });
  }

  return [...byName.values()];
}

export default async function HomePage() {
  const session = await getCurrentSession();

  let products = FALLBACK_PRODUCTS;
  try {
    const { getProductsFromStore } = await import("@/lib/firebase/server");
    const serverProducts = await getProductsFromStore();
    if (serverProducts.length > 0) {
      products = mergeProductsWithFallback(serverProducts);
    }
  } catch {
    // ignore if Firestore isn't configured yet
  }

  return (
    <Storefront
      products={products.map(withCategory)}
      userEmail={session.email}
      firstName={session.firstName}
      isAdmin={session.isAdmin}
    />
  );
}
