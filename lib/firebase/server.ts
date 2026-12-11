import { cookies } from "next/headers";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import type { Product } from "@/lib/types";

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
    };
  });
}
