import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getAdminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const USER_ID = /^[A-Za-z0-9_-]{1,128}$/;

type FulfillmentItem = {
  stripe_price_id: string;
  quantity: number;
  unit_price: number;
};

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing STRIPE_SECRET_KEY");
  return new Stripe(key);
}

async function listAllLineItems(stripe: Stripe, sessionId: string) {
  const items: Stripe.LineItem[] = [];
  let startingAfter: string | undefined;

  do {
    const page = await stripe.checkout.sessions.listLineItems(sessionId, {
      limit: 100,
      starting_after: startingAfter,
      expand: ["data.price"],
    });

    items.push(...page.data);
    startingAfter = page.has_more ? page.data.at(-1)?.id : undefined;
  } while (startingAfter);

  return items;
}

function toFulfillmentItems(lineItems: Stripe.LineItem[]): FulfillmentItem[] {
  return lineItems.map((item) => {
    const price = item.price;
    const priceId = typeof price === "string" ? price : price?.id;
    const unitAmount = typeof price === "string" ? null : price?.unit_amount;

    if (!priceId || unitAmount == null || item.quantity == null) {
      throw new Error("Incomplete Stripe line item");
    }

    return {
      stripe_price_id: priceId,
      quantity: item.quantity,
      unit_price: unitAmount,
    };
  });
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return NextResponse.json(
      { error: "Missing Stripe signature" },
      { status: 400 },
    );
  }

  const payload = await request.text();
  const stripe = getStripe();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch {
    return NextResponse.json(
      { error: "Invalid Stripe signature" },
      { status: 400 },
    );
  }

  if (event.type !== "checkout.session.completed") {
    return NextResponse.json({ received: true });
  }

  const session = event.data.object;
  const userId = session.metadata?.user_id;

  if (
    !userId ||
    !USER_ID.test(userId) ||
    (session.client_reference_id && session.client_reference_id !== userId)
  ) {
    return NextResponse.json(
      { error: "Missing or mismatched user" },
      { status: 400 },
    );
  }

  if (session.payment_status !== "paid" || session.amount_total == null) {
    return NextResponse.json({ received: true });
  }

  try {
    const db = getAdminDb();
    if (!db) {
      return NextResponse.json(
        { error: "Firebase admin is not configured" },
        { status: 500 },
      );
    }

    let fulfillmentItems: Array<{
      productId: string;
      name?: string;
      quantity: number;
      unitPrice?: number;
    }> = [];
    const checkoutSnapshot = await db
      .collection("checkout_sessions")
      .doc(session.id)
      .get();

    if (checkoutSnapshot.exists) {
      const checkoutData = checkoutSnapshot.data();
      const savedItems = checkoutData?.fulfillment_items;
      if (
        Array.isArray(savedItems) &&
        savedItems.every(
          (item) =>
            typeof item?.productId === "string" &&
            Number.isFinite(item?.quantity) &&
            item.quantity >= 0.5 &&
            item.quantity <= 99,
        )
      ) {
        fulfillmentItems = savedItems;
      }
    }

    if (fulfillmentItems.length === 0) {
      try {
        const parsed = JSON.parse(session.metadata?.fulfillment_items ?? "[]");
        if (
          Array.isArray(parsed) &&
          parsed.every(
            (item) =>
              typeof item?.productId === "string" &&
              Number.isFinite(item?.quantity) &&
              item.quantity >= 0.5 &&
              item.quantity <= 99,
          )
        ) {
          fulfillmentItems = parsed;
        }
      } catch {
        return NextResponse.json(
          { error: "Invalid fulfillment data" },
          { status: 400 },
        );
      }
    }

    if (fulfillmentItems.length === 0) {
      const lineItems = await listAllLineItems(stripe, session.id);
      const legacyItems = toFulfillmentItems(lineItems);

      const legacyDocs = await Promise.all(
        legacyItems.map(async (item) => {
          const query = await db
            .collection("products")
            .where("stripe_price_id", "==", item.stripe_price_id)
            .limit(1)
            .get();
          return query.empty
            ? null
            : { productId: query.docs[0].id, quantity: item.quantity };
        }),
      );
      fulfillmentItems = legacyDocs.filter(
        (item): item is { productId: string; quantity: number } =>
          item !== null,
      );
    }

    if (fulfillmentItems.length === 0) {
      return NextResponse.json(
        { error: "Checkout session has no valid products" },
        { status: 400 },
      );
    }

    await db.runTransaction(async (transaction) => {
      const checkoutRef = db.collection("checkout_sessions").doc(session.id);
      const checkoutRecord = await transaction.get(checkoutRef);
      if (checkoutRecord.data()?.status === "completed") return;

      const productReads = [];
      for (const item of fulfillmentItems) {
        const ref = db.collection("products").doc(item.productId);
        productReads.push({ item, ref, snapshot: await transaction.get(ref) });
      }

      const orderItems = [];
      for (const { item, ref, snapshot } of productReads) {
        if (!snapshot.exists) continue;
        const data = snapshot.data() as {
          name?: string;
          price?: number;
          stock?: number;
        };
        const currentStock = Number(data.stock ?? 0);
        orderItems.push({
          productId: item.productId,
          name: item.name || String(data.name ?? "Product"),
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice ?? data.price ?? 0),
        });
        transaction.update(ref, {
          stock: Math.max(0, currentStock - item.quantity),
          updated_at: new Date().toISOString(),
        });
      }

      const completedAt = new Date().toISOString();
      transaction.set(
        checkoutRef,
        {
          user_id: userId,
          fulfillment_items: fulfillmentItems,
          status: "completed",
          completed_at: completedAt,
        },
        { merge: true },
      );
      transaction.set(db.collection("orders").doc(session.id), {
        user_id: userId,
        email: session.customer_details?.email ?? session.customer_email ?? "",
        items: orderItems,
        total: session.amount_total,
        status: "preparing",
        created_at: completedAt,
        updated_at: completedAt,
        ready_at: null,
        picked_up_at: null,
      });
    });
  } catch (error) {
    console.error("Webhook processing failed", {
      sessionId: session.id,
      message: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 },
    );
  }

  return NextResponse.json({ received: true });
}
