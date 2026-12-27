import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function getPrivateKey() {
  let key = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (!key) return null;

  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }

  return key.replace(/\\n/g, "\n");
}

export function getFirebaseAdmin() {
  try {
    if (getApps().length === 0) {
      const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
      const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
      const privateKey = getPrivateKey();

      if (!projectId || !clientEmail || !privateKey) {
        console.error(
          "Firebase Admin requires FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY environment variables.",
        );
        return null;
      }

      initializeApp({
        credential: cert({ projectId, clientEmail, privateKey }),
        projectId,
      });
    }

    return getApps()[0];
  } catch (error) {
    console.error("Firebase Admin initialization failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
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
