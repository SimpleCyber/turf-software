import {
  initializeApp,
  getApps,
  cert,
  App,
  ServiceAccount,
} from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";
import { getAuth, Auth } from "firebase-admin/auth";

const serviceAccount: ServiceAccount = {
  projectId: process.env.FIREBASE_PROJECT_ID,
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
};

const adminApp: App =
  getApps().length === 0 && serviceAccount.clientEmail
    ? initializeApp({ credential: cert(serviceAccount) })
    : getApps()[0];

export const adminDb: Firestore | null = adminApp
  ? getFirestore(adminApp)
  : null;
export const adminAuth: Auth | null = adminApp ? getAuth(adminApp) : null;
export default adminApp;
