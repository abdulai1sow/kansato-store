"use server";

import { headers } from "next/headers";
import Stripe from "stripe";
import { getCurrentSession } from "@/lib/firebase/server";
import { getAdminDb } from "@/lib/firebase/admin";

const MAX_LINE_ITEMS = 100;
const MAX_QUANTITY = 99;
const PRICE_ID = /^price_[A-Za-z0-9]+$/;

export type CheckoutLineItem = {
  stripe_price_id: string;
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
      typeof item.stripe_price_id !== "string" ||
      !PRICE_ID.test(item.stripe_price_id) ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > MAX_QUANTITY
    ) {
      return null;
    }

    merged.set(
      item.stripe_price_id,
      (merged.get(item.stripe_price_id) ?? 0) + item.quantity,
    );
  }

  for (const quantity of merged.values()) {
    if (quantity > MAX_QUANTITY) return null;
  }

  return [...merged.entries()].map(([stripe_price_id, quantity]) => ({
    stripe_price_id,
    quantity,
  }));
}

type CatalogPrice = {
  stripe_price_id: string | null;
  stock: number;
};

export async function createCheckoutSession(
  lineItems: CheckoutLineItem[],
  options: CheckoutOptions = {},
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

  const priceIds = items.map((item) => item.stripe_price_id);
  const productsSnapshot = await db
    .collection("products")
    .where("stripe_price_id", "in", priceIds)
    .get();

  const products = productsSnapshot.docs.map((doc) => ({
    ...(doc.data() as CatalogPrice),
  })) as CatalogPrice[];

  if (products.length !== priceIds.length) {
    return { error: "One or more items are unavailable." };
  }

  const stockByPrice = new Map(
    products.map((product) => [product.stripe_price_id, product.stock]),
  );

  for (const item of items) {
    const stock = stockByPrice.get(item.stripe_price_id) ?? 0;
    if (item.quantity > stock) {
      return { error: "One or more items are out of stock." };
    }
  }

  const headerStore = await headers();
  const origin = headerStore.get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL;
  if (!origin) return { error: "Missing site URL." };

  const stripe = getStripe();
  const paymentSession = await stripe.checkout.sessions.create({
    mode: "payment",
    client_reference_id: session.uid,
    customer_email: session.email ?? undefined,
    line_items: items.map((item) => ({
      price: item.stripe_price_id,
      quantity: item.quantity,
    })),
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
  return { url: paymentSession.url };
}
