import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { User } from "@/types/firebase";

export interface SuperSettings {
  upiId: string;
  subscriptionFee: number;
  gracePeriodDays: number;
}

const SUPER_SETTINGS_DOC_ID = "config";

export async function getSuperSettings(): Promise<SuperSettings> {
  try {
    const docRef = doc(db, "super_settings", SUPER_SETTINGS_DOC_ID);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return docSnap.data() as SuperSettings;
    } else {
      const defaultSettings: SuperSettings = {
        upiId: "superadmin@upi",
        subscriptionFee: 500,
        gracePeriodDays: 3,
      };
      await setDoc(docRef, defaultSettings);
      return defaultSettings;
    }
  } catch (error) {
    console.error("Error fetching super settings:", error);
    return {
      upiId: "superadmin@upi",
      subscriptionFee: 500,
      gracePeriodDays: 3,
    };
  }
}

export async function updateSuperSettings(
  settings: Partial<SuperSettings>,
): Promise<void> {
  try {
    const docRef = doc(db, "super_settings", SUPER_SETTINGS_DOC_ID);
    await updateDoc(docRef, {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error updating super settings:", error);
    throw error;
  }
}

export async function getAllAdmins(): Promise<User[]> {
  try {
    // In this app, admins are identified by their emails in .env
    // But we need to fetch their User documents from Firestore to block them
    const adminEmails = process.env.NEXT_PUBLIC_ADMIN_EMAILS?.split(",") || [];
    const superAdminEmails =
      process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAILS?.split(",") || [];

    // Only fetch regular admins, exclude super admins from the list
    const regularAdminEmails = adminEmails.filter(
      (email) => !superAdminEmails.includes(email),
    );

    if (regularAdminEmails.length === 0) return [];

    const usersRef = collection(db, "users");
    const q = query(usersRef, where("email", "in", regularAdminEmails));
    const querySnapshot = await getDocs(q);

    return querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as User[];
  } catch (error) {
    console.error("Error fetching admins:", error);
    return [];
  }
}

export async function toggleAdminBlock(
  userId: string,
  isBlocked: boolean,
): Promise<void> {
  try {
    const userRef = doc(db, "users", userId);
    await updateDoc(userRef, {
      isBlocked,
      blockedAt: isBlocked ? serverTimestamp() : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error toggling admin block:", error);
    throw error;
  }
}

export async function updateAdminPaymentStatus(
  userId: string,
  lastPaidMonth: string,
): Promise<void> {
  try {
    const userRef = doc(db, "users", userId);
    await updateDoc(userRef, {
      lastPaidMonth,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error updating admin payment status:", error);
    throw error;
  }
}

export async function submitUnblockRequest(
  userId: string,
  screenshotUrl: string,
): Promise<void> {
  try {
    const userRef = doc(db, "users", userId);
    await updateDoc(userRef, {
      unblockRequest: {
        screenshotUrl,
        status: "PENDING",
        requestedAt: serverTimestamp(),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error submitting unblock request:", error);
    throw error;
  }
}

export async function approveUnblockRequest(userId: string): Promise<void> {
  try {
    const userRef = doc(db, "users", userId);
    await updateDoc(userRef, {
      isBlocked: false,
      "unblockRequest.status": "APPROVED",
      lastPaidMonth: new Date().toISOString().slice(0, 7),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error approving unblock request:", error);
    throw error;
  }
}
