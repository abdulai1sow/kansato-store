import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getAdminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const USER_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

    const lineItems = await listAllLineItems(stripe, session.id);
    const items = toFulfillmentItems(lineItems);

    if (items.length === 0) {
      return NextResponse.json(
        { error: "Checkout session has no line items" },
        { status: 400 },
      );
    }

    const batch = db.batch();
    for (const item of items) {
      const productQuery = await db
        .collection("products")
        .where("stripe_price_id", "==", item.stripe_price_id)
        .limit(1)
        .get();

      if (productQuery.empty) continue;

      const productDoc = productQuery.docs[0];
      const data = productDoc.data() as { stock?: number };
      const currentStock = Number(data.stock ?? 0);
      const nextStock = Math.max(0, currentStock - item.quantity);

      batch.update(productDoc.ref, {
        stock: nextStock,
        updated_at: new Date().toISOString(),
      });
    }

    await batch.commit();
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
