"use server";

import { revalidatePath } from "next/cache";
import Stripe from "stripe";
import { getAdminDb } from "@/lib/firebase/admin";
import { getCurrentSession } from "@/lib/firebase/server";

export type AdminProductInput = {
  name: string;
  description?: string | null;
  category: string;
  subcategory?: string | null;
  priceInDollars: number;
  stock: number;
  image_url?: string | null;
  stripe_price_id?: string | null;
};

async function verifyAdmin() {
  const session = await getCurrentSession();

  if (!session.uid) {
    throw new Error("Authentication required");
  }

  if (!session.isAdmin) {
    throw new Error("Unauthorized: Admin privileges required");
  }

  return session;
}

export async function createProductAction(input: AdminProductInput) {
  await verifyAdmin();

  const name = input.name.trim();
  if (!name) return { error: "Product name is required" };

  const priceCents = Math.round(Number(input.priceInDollars) * 100);
  if (Number.isNaN(priceCents) || priceCents < 0) {
    return { error: "Please enter a valid price" };
  }

  const stock = Math.max(0, Math.floor(Number(input.stock) || 0));
  const category = input.category.trim() || "Home";
  const subcategory =
    category === "Meats" ? input.subcategory?.trim() || null : null;
  let stripePriceId = input.stripe_price_id?.trim() || null;

  // Auto-generate Stripe product & price if not provided and Stripe is configured
  if (!stripePriceId && process.env.STRIPE_SECRET_KEY) {
    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      const stripeProduct = await stripe.products.create({
        name,
        description: input.description?.trim() || undefined,
        images: input.image_url?.trim() ? [input.image_url.trim()] : undefined,
        metadata: { category, subcategory: subcategory ?? "" },
      });
      const price = await stripe.prices.create({
        product: stripeProduct.id,
        unit_amount: priceCents,
        currency: "usd",
      });
      stripePriceId = price.id;
    } catch (err) {
      console.error("Auto Stripe price creation failed:", err);
      // continue without stripe price id if Stripe fails
    }
  }

  const db = getAdminDb();
  if (!db) {
    return { error: "Firebase admin is not configured" };
  }

  const payload = {
    name,
    description: input.description?.trim() || null,
    category,
    subcategory,
    price: priceCents,
    stock,
    image_url: input.image_url?.trim() || null,
    stripe_price_id: stripePriceId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const ref = await db.collection("products").add(payload);
  const product = { id: ref.id, ...payload };

  revalidatePath("/");
  revalidatePath("/admin");
  return { success: true, product };
}

export async function updateProductAction(
  id: string,
  input: Partial<AdminProductInput>,
) {
  await verifyAdmin();

  const updates: Record<string, unknown> = {};

  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.description !== undefined)
    updates.description = input.description?.trim() || null;
  if (input.category !== undefined) updates.category = input.category.trim();
  if (input.subcategory !== undefined)
    updates.subcategory = input.subcategory?.trim() || null;
  if (input.image_url !== undefined)
    updates.image_url = input.image_url?.trim() || null;
  if (input.stripe_price_id !== undefined)
    updates.stripe_price_id = input.stripe_price_id?.trim() || null;
  if (input.stock !== undefined) {
    updates.stock = Math.max(0, Math.floor(Number(input.stock) || 0));
  }
  if (input.priceInDollars !== undefined) {
    const cents = Math.round(Number(input.priceInDollars) * 100);
    if (!Number.isNaN(cents) && cents >= 0) {
      updates.price = cents;
    }
  }

  updates.updated_at = new Date().toISOString();

  const db = getAdminDb();
  if (!db) {
    return { error: "Firebase admin is not configured" };
  }

  await db.collection("products").doc(id).update(updates);

  revalidatePath("/");
  revalidatePath("/admin");
  return { success: true };
}

export async function deleteProductAction(id: string) {
  await verifyAdmin();

  const db = getAdminDb();
  if (!db) {
    return { error: "Firebase admin is not configured" };
  }

  await db.collection("products").doc(id).delete();

  revalidatePath("/");
  revalidatePath("/admin");
  return { success: true };
}

export async function updateOrderStatusAction(
  id: string,
  status: "preparing" | "ready" | "picked_up",
) {
  await verifyAdmin();

  if (!["preparing", "ready", "picked_up"].includes(status)) {
    return { error: "Invalid order status" };
  }

  const db = getAdminDb();
  if (!db) return { error: "Firebase admin is not configured" };

  const now = new Date().toISOString();
  const updates: Record<string, unknown> = {
    status,
    updated_at: now,
  };
  if (status === "ready") updates.ready_at = now;
  if (status === "picked_up") updates.picked_up_at = now;

  await db.collection("orders").doc(id).set(updates, { merge: true });

  revalidatePath("/admin/orders");
  revalidatePath("/account/orders");
  return { success: true };
}
