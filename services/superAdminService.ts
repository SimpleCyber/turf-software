import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  Timestamp,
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
    const adminsSnap = await getDocs(collection(db, "admins"));
    const usersSnap = await getDocs(collection(db, "users"));

    const usersByEmail = new Map<string, User>();
    usersSnap.docs.forEach((d) => {
      const data = d.data() as User;
      if (data.email) {
        usersByEmail.set(data.email.trim().toLowerCase(), {
          ...data,
          id: d.id,
        });
      }
    });

    const result: User[] = [];
    adminsSnap.docs.forEach((d) => {
      const data = d.data() as any;
      if (data.isActive === false) return;
      const email = (data.email || d.id || "").trim().toLowerCase();
      if (!email) return;

      const matchedUser = usersByEmail.get(email);
      if (matchedUser) {
        result.push(matchedUser);
      } else {
        result.push({
          id: email,
          name: "Pending Login",
          email,
          phone: "",
          isBlocked: false,
          role: "admin",
          createdAt: data.createdAt || Timestamp.now(),
          updatedAt: data.updatedAt || Timestamp.now(),
        });
      }
    });

    return result;
  } catch (error) {
    console.error("Error fetching admins:", error);
    return [];
  }
}

export async function addAdminByEmail(
  email: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      return { success: false, error: "Please enter a valid email address." };
    }

    // 1. Add email to the designated `admins` whitelist
    await setDoc(
      doc(db, "admins", cleanEmail),
      {
        email: cleanEmail,
        isActive: true,
        updatedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      },
      { merge: true },
    );

    // 2. If user already exists in `users`, promote their role too
    const usersSnap = await getDocs(
      query(
        collection(db, "users"),
        where("email", "in", [cleanEmail, email.trim()]),
      ),
    );
    for (const userDoc of usersSnap.docs) {
      await updateDoc(doc(db, "users", userDoc.id), {
        role: "admin",
        updatedAt: serverTimestamp(),
      });
    }

    return { success: true };
  } catch (error: any) {
    console.error("Error adding admin:", error);
    return { success: false, error: error.message };
  }
}

export async function removeAdminRole(userId: string): Promise<void> {
  try {
    if (userId.includes("@")) {
      await deleteDoc(doc(db, "admins", userId.trim().toLowerCase()));
      return;
    }

    const userRef = doc(db, "users", userId);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const email = (userSnap.data()?.email || "").trim().toLowerCase();
      if (email) {
        await deleteDoc(doc(db, "admins", email));
      }
      await updateDoc(userRef, {
        role: "user",
        updatedAt: serverTimestamp(),
      });
    }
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
