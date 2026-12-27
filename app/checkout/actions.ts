"use server";

import { headers } from "next/headers";
import Stripe from "stripe";
import { getCurrentSession } from "@/lib/firebase/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { isWeightedMeat } from "@/lib/categories";

const MAX_LINE_ITEMS = 100;
const MAX_QUANTITY = 99;

export type CheckoutLineItem = {
  productId: string;
  quantity: number;
};

export type CheckoutResult = { url: string } | { error: string };

export type CheckoutOptions = {
  pickupAtStore?: boolean;
};

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing STRIPE_SECRET_KEY");
  return new Stripe(key);
}

function normalizeLineItems(input: CheckoutLineItem[]) {
  if (
    !Array.isArray(input) ||
    input.length === 0 ||
    input.length > MAX_LINE_ITEMS
  ) {
    return null;
  }

  const merged = new Map<string, number>();

  for (const item of input) {
    if (
      !item ||
      typeof item.productId !== "string" ||
      !item.productId.trim() ||
      !Number.isFinite(item.quantity) ||
      item.quantity < 0.5 ||
      item.quantity > MAX_QUANTITY
    ) {
      return null;
    }

    const productId = item.productId.trim();
    merged.set(productId, (merged.get(productId) ?? 0) + item.quantity);
  }

  for (const quantity of merged.values()) {
    if (quantity > MAX_QUANTITY) return null;
  }

  return [...merged.entries()].map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

type CatalogProduct = {
  name: string;
  price: number;
  stock: number;
  category: string;
  subcategory: string | null;
};

export async function createCheckoutSession(
  lineItems: CheckoutLineItem[],
  options: CheckoutOptions = {},
): Promise<CheckoutResult> {
  try {
    return await createCheckoutSessionInternal(lineItems, options);
  } catch (error) {
    console.error("Checkout session creation failed", {
      message: error instanceof Error ? error.message : "unknown",
      code:
        error && typeof error === "object" && "code" in error
          ? String(error.code)
          : undefined,
    });
    return {
      error:
        "Checkout is temporarily unavailable. Please verify Firebase Admin and Stripe configuration, then try again.",
    };
  }
}

async function createCheckoutSessionInternal(
  lineItems: CheckoutLineItem[],
  options: CheckoutOptions,
): Promise<CheckoutResult> {
  const items = normalizeLineItems(lineItems);
  if (!items) return { error: "Invalid line items." };

  const session = await getCurrentSession();
  if (!session.uid || !session.email) {
    return { error: "You must be signed in to check out." };
  }

  const db = getAdminDb();
  if (!db) {
    return { error: "Firebase admin is not configured." };
  }

  const productRefs = items.map((item) =>
    db.collection("products").doc(item.productId),
  );
  const productSnapshots = await db.getAll(...productRefs);
  const productsById = new Map<string, CatalogProduct>();

  productSnapshots.forEach((snapshot) => {
    if (!snapshot.exists) return;
    const data = snapshot.data() as Partial<CatalogProduct>;
    const name = typeof data.name === "string" ? data.name.trim() : "";
    const price = Number(data.price);
    const stock = Number(data.stock);
    if (!name || !Number.isInteger(price) || price < 1 || stock < 0) return;
    productsById.set(snapshot.id, {
      name,
      price,
      stock,
      category: typeof data.category === "string" ? data.category : "Grocery",
      subcategory:
        typeof data.subcategory === "string" ? data.subcategory : null,
    });
  });

  if (productsById.size !== items.length) {
    return { error: "One or more items are unavailable." };
  }

  const stripeLineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  const fulfillmentItems: Array<{
    productId: string;
    name: string;
    quantity: number;
    unitPrice: number;
  }> = [];

  for (const item of items) {
    const product = productsById.get(item.productId)!;
    const weighted = isWeightedMeat(product);
    const quantity = weighted
      ? Math.round(item.quantity * 2) / 2
      : Math.floor(item.quantity);
    if (
      quantity !== item.quantity ||
      quantity < 0.5 ||
      item.quantity > product.stock
    ) {
      return { error: "One or more items have an invalid quantity." };
    }

    stripeLineItems.push({
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: Math.round(product.price * quantity),
        product_data: {
          name: weighted ? `${product.name} (${quantity} lb)` : product.name,
          metadata: { product_id: item.productId },
        },
      },
    });
    fulfillmentItems.push({
      productId: item.productId,
      name: product.name,
      quantity,
      unitPrice: product.price,
    });
  }

  const headerStore = await headers();
  const origin = headerStore.get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL;
  if (!origin) return { error: "Missing site URL." };

  const stripe = getStripe();
  const paymentSession = await stripe.checkout.sessions.create({
    mode: "payment",
    client_reference_id: session.uid,
    customer_email: session.email ?? undefined,
    line_items: stripeLineItems,
    metadata: {
      user_id: session.uid,
      pickup_at_store: options.pickupAtStore ? "true" : "false",
    },
    payment_intent_data: {
      metadata: {
        user_id: session.uid,
        pickup_at_store: options.pickupAtStore ? "true" : "false",
      },
    },
    success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/`,
  });

  if (!paymentSession.url) return { error: "Could not start checkout." };

  await db.collection("checkout_sessions").doc(paymentSession.id).set({
    user_id: session.uid,
    fulfillment_items: fulfillmentItems,
    status: "pending",
    created_at: new Date().toISOString(),
  });

  return { url: paymentSession.url };
}
