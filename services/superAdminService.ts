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
    const usersRef = collection(db, "users");
    const q = query(usersRef, where("role", "==", "admin"));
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

export async function addAdminByEmail(
  email: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const usersRef = collection(db, "users");
    const q = query(usersRef, where("email", "==", email));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      return {
        success: false,
        error: "User not found with this email. They must log in once first.",
      };
    }

    const userDoc = querySnapshot.docs[0];
    const userRef = doc(db, "users", userDoc.id);

    await updateDoc(userRef, {
      role: "admin",
      updatedAt: serverTimestamp(),
    });

    return { success: true };
  } catch (error: any) {
    console.error("Error adding admin:", error);
    return { success: false, error: error.message };
  }
}

export async function removeAdminRole(userId: string): Promise<void> {
  try {
    const userRef = doc(db, "users", userId);
    await updateDoc(userRef, {
      role: "user", // Or remove the field entirely if preferred
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error removing admin role:", error);
    throw error;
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
