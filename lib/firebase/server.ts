import { cookies } from "next/headers";
import Stripe from "stripe";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import type { Product } from "@/lib/types";
import type { CustomerOrder, OrderStatus } from "@/lib/orders";

export type FirebaseUserSession = {
  uid: string | null;
  email: string | null;
  isAdmin: boolean;
  firstName: string | null;
};

function getConfiguredAdminEmails(): string[] {
  return (process.env.ADMIN_EMAIL ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

function decodeSessionCookie(rawValue: string | undefined) {
  if (!rawValue) return null;

  try {
    const parsed = JSON.parse(decodeURIComponent(rawValue));
    if (!parsed || typeof parsed !== "object") return null;
    return {
      uid: typeof parsed.uid === "string" ? parsed.uid : null,
      email: typeof parsed.email === "string" ? parsed.email : null,
    };
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<FirebaseUserSession> {
  const cookieStore = await cookies();
  const session = decodeSessionCookie(
    cookieStore.get("kansato_session")?.value,
  );
  const adminEmails = getConfiguredAdminEmails();

  if (!session?.uid) {
    return { uid: null, email: null, isAdmin: false, firstName: null };
  }

  const auth = getAdminAuth();
  const db = getAdminDb();
  const sessionEmail = session.email?.toLowerCase() ?? "";

  if (!auth || !db) {
    return {
      uid: session.uid,
      email: session.email,
      isAdmin: adminEmails.includes(sessionEmail),
      firstName: null,
    };
  }

  try {
    const user = await auth.getUser(session.uid);
    const snapshot = await db.collection("users").doc(session.uid).get();
    const profile = snapshot.exists ? snapshot.data() : {};
    const authDisplayName =
      typeof user.displayName === "string" ? user.displayName : null;
    const profileFullName =
      typeof profile?.fullName === "string" ? profile.fullName : null;
    const fullName = authDisplayName ?? profileFullName ?? null;
    const firstName = fullName?.trim().split(/\s+/)[0] ?? null;
    const isAdmin =
      Boolean(profile?.isAdmin) ||
      (user.email ? adminEmails.includes(user.email.toLowerCase()) : false);

    return {
      uid: user.uid,
      email: user.email ?? session.email ?? null,
      isAdmin,
      firstName,
    };
  } catch {
    return {
      uid: session.uid,
      email: session.email,
      isAdmin: adminEmails.includes(sessionEmail),
      firstName: null,
    };
  }
}

export async function requireAdminSession() {
  const session = await getCurrentSession();
  if (!session.uid || !session.isAdmin) {
    throw new Error("Unauthorized: Admin privileges required");
  }
  return session;
}

export async function getProductsFromStore(): Promise<Product[]> {
  const db = getAdminDb();
  if (!db) return [];

  const snapshot = await db.collection("products").orderBy("name", "asc").get();
  return snapshot.docs.map((doc) => {
    const data = doc.data() as Partial<Product> & { [key: string]: unknown };
    return {
      id: doc.id,
      name: String(data.name ?? "Untitled"),
      description:
        typeof data.description === "string" ? data.description : null,
      price: Number(data.price ?? 0),
      image_url: typeof data.image_url === "string" ? data.image_url : null,
      stripe_price_id:
        typeof data.stripe_price_id === "string" ? data.stripe_price_id : null,
      stock: Number(data.stock ?? 0),
      category: typeof data.category === "string" ? data.category : "Home",
      subcategory:
        typeof data.subcategory === "string" ? data.subcategory : null,
    };
  });
}

function normalizeOrder(
  id: string,
  data: Record<string, unknown>,
): CustomerOrder {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items = rawItems.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const entry = item as Record<string, unknown>;
    if (typeof entry.productId !== "string") return [];
    return [
      {
        productId: entry.productId,
        name: String(entry.name ?? "Product"),
        quantity: Math.max(0, Math.floor(Number(entry.quantity ?? 0))),
        unitPrice: Math.max(0, Math.floor(Number(entry.unitPrice ?? 0))),
      },
    ];
  });
  const status: OrderStatus =
    data.status === "ready" || data.status === "picked_up"
      ? data.status
      : "preparing";

  return {
    id,
    userId: String(data.user_id ?? ""),
    email: String(data.email ?? ""),
    items,
    total: Math.max(0, Number(data.total ?? 0)),
    status,
    createdAt: String(data.created_at ?? ""),
    readyAt: data.ready_at ? String(data.ready_at) : null,
    pickedUpAt: data.picked_up_at ? String(data.picked_up_at) : null,
  };
}

export async function getOrdersForUser(
  userId: string,
): Promise<CustomerOrder[]> {
  const db = getAdminDb();
  if (!db) return [];
  await syncPaidStripeOrders();
  const snapshot = await db
    .collection("orders")
    .where("user_id", "==", userId)
    .get();
  return snapshot.docs
    .map((doc) => normalizeOrder(doc.id, doc.data()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getAllOrders(): Promise<CustomerOrder[]> {
  const db = getAdminDb();
  if (!db) return [];
  await syncPaidStripeOrders();
  const snapshot = await db.collection("orders").get();
  return snapshot.docs
    .map((doc) => normalizeOrder(doc.id, doc.data()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function syncPaidStripeOrders() {
  const key = process.env.STRIPE_SECRET_KEY;
  const db = getAdminDb();
  if (!key || !db) return;

  try {
    const stripe = new Stripe(key);
    const stripeSessions = await stripe.checkout.sessions.list({
      limit: 100,
    });
    const paidSessions = stripeSessions.data.filter(
      (session) =>
        session.status === "complete" && session.payment_status === "paid",
    );
    if (paidSessions.length === 0) return;

    const batch = db.batch();
    let writes = 0;

    for (const stripeSession of paidSessions) {
      const orderRef = db.collection("orders").doc(stripeSession.id);
      const [orderSnapshot, checkoutSnapshot] = await Promise.all([
        orderRef.get(),
        db.collection("checkout_sessions").doc(stripeSession.id).get(),
      ]);
      if (orderSnapshot.exists || !checkoutSnapshot.exists) continue;

      const checkout = checkoutSnapshot.data();
      const fulfillmentItems = Array.isArray(checkout?.fulfillment_items)
        ? checkout.fulfillment_items.filter(
            (item) =>
              item &&
              typeof item.productId === "string" &&
              Number.isFinite(item.quantity) &&
              item.quantity >= 0.5,
          )
        : [];
      if (fulfillmentItems.length === 0) continue;

      const completedAt = new Date(stripeSession.created * 1000).toISOString();
      batch.set(orderRef, {
        user_id:
          stripeSession.metadata?.user_id ??
          stripeSession.client_reference_id ??
          checkout?.user_id ??
          "",
        email:
          stripeSession.customer_details?.email ??
          stripeSession.customer_email ??
          "",
        items: fulfillmentItems.map((item) => ({
          productId: item.productId,
          name: String(item.name ?? "Product"),
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice ?? 0),
        })),
        total: stripeSession.amount_total ?? 0,
        status: "preparing",
        created_at: completedAt,
        updated_at: completedAt,
        ready_at: null,
        picked_up_at: null,
        source: "stripe_reconciliation",
      });
      writes += 1;
    }

    if (writes > 0) await batch.commit();
  } catch (error) {
    console.error("Stripe order reconciliation failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
  }
}
