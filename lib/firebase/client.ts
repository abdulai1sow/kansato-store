import { getApp, getApps, initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword as firebaseSignInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

const missingConfigKeys = Object.entries(firebaseConfig)
  .filter(([key, value]) => key !== "measurementId" && !value)
  .map(([key]) => key);

function assertFirebaseReady() {
  if (missingConfigKeys.length > 0) {
    throw new Error(
      `Missing Firebase config values: ${missingConfigKeys.join(", ")}. Configure them in Vercel Environment Variables before signing in.`,
    );
  }
}

function getFirebaseServices() {
  assertFirebaseReady();
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  setPersistence(auth, browserLocalPersistence).catch(() => undefined);
  return { auth, db };
}

function writeSessionCookie(uid: string, email: string | null) {
  const value = encodeURIComponent(
    JSON.stringify({ uid, email: email ?? null }),
  );
  document.cookie = `kansato_session=${value}; path=/; max-age=3600; SameSite=Lax`;
}

export function listenToAuthState(callback: (user: User | null) => void) {
  const { auth } = getFirebaseServices();
  return onAuthStateChanged(auth, callback);
}

async function createUserProfile(
  uid: string,
  input: {
    email: string;
    fullName: string;
    age: number;
    phone: string;
  },
) {
  try {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, "users", uid), {
      email: input.email,
      fullName: input.fullName,
      age: input.age,
      phone: input.phone,
      isAdmin: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn(
      "Profile creation failed; continuing with auth signup.",
      error,
    );
  }
}

export async function signUpWithEmailAndPassword(input: {
  email: string;
  password: string;
  fullName: string;
  age: number;
  phone: string;
}) {
  const { auth } = getFirebaseServices();
  const credential = await createUserWithEmailAndPassword(
    auth,
    input.email,
    input.password,
  );

  if (credential.user) {
    await updateProfile(credential.user, {
      displayName: input.fullName.trim(),
    });
  }

  await createUserProfile(credential.user.uid, input);

  // Firebase signs the new user in immediately, but this app wants a clear
  // sign-up confirmation before the user signs in manually.
  await firebaseSignOut(auth);
  document.cookie = "kansato_session=; path=/; max-age=0; SameSite=Lax";

  return credential.user;
}

export async function signInWithEmailAndPassword(
  email: string,
  password: string,
) {
  const { auth } = getFirebaseServices();
  const credential = await firebaseSignInWithEmailAndPassword(
    auth,
    email,
    password,
  );
  writeSessionCookie(credential.user.uid, credential.user.email ?? email);
  return credential.user;
}

export async function signOutUser() {
  const { auth } = getFirebaseServices();
  await firebaseSignOut(auth);
  document.cookie = "kansato_session=; path=/; max-age=0; SameSite=Lax";
}

export async function getUserProfile(uid: string) {
  const { db } = getFirebaseServices();
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function isUserAdmin(uid: string) {
  const profile = await getUserProfile(uid);
  return Boolean(profile?.isAdmin);
}

export function getProductsCollection() {
  const { db } = getFirebaseServices();
  return collection(db, "products");
}
