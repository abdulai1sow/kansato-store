import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export function getFirebaseAdmin() {
  try {
    if (getApps().length === 0) {
      const projectId = process.env.FIREBASE_PROJECT_ID;
      const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
      const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(
        /\\n/g,
        "\n",
      );

      if (projectId && clientEmail && privateKey) {
        initializeApp({
          credential: cert({ projectId, clientEmail, privateKey }),
          projectId,
        });
      } else {
        initializeApp({ projectId: projectId ?? "demo-kansato-store" });
      }
    }

    return getApps()[0];
  } catch {
    return null;
  }
}

export function getAdminAuth() {
  const app = getFirebaseAdmin();
  return app ? getAuth(app) : null;
}

export function getAdminDb() {
  const app = getFirebaseAdmin();
  return app ? getFirestore(app) : null;
}
