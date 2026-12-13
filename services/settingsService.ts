import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface GlobalSettings {
  advancePaymentAmount: number;
  upiId: string;
  adminPhone: string;
  priceCricket: number;
  priceFootball: number;
  priceBadminton: number;
  openHour?: number;
  closeHour?: number;
  qrImageUrl?: string;
}

const SETTINGS_DOC_ID = "global";

export async function getGlobalSettings(): Promise<GlobalSettings> {
  try {
    const docRef = doc(db, "settings", SETTINGS_DOC_ID);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return docSnap.data() as GlobalSettings;
    } else {
      // Default settings
      const defaultSettings: GlobalSettings = {
        advancePaymentAmount: 70,
        upiId: "upiid@5enter",
        adminPhone: "9000000000",
        priceCricket: 400,
        priceFootball: 400,
        priceBadminton: 300,
        openHour: 0,
        closeHour: 24,
      };
      await setDoc(docRef, defaultSettings);
      return defaultSettings;
    }
  } catch (error) {
    console.error("Error fetching global settings:", error);
    return {
      advancePaymentAmount: 70,
      upiId: "upiid@5enter",
      adminPhone: "9000000000",
      priceCricket: 400,
      priceFootball: 400,
      priceBadminton: 300,
      openHour: 0,
      closeHour: 24,
    };
  }
}

export async function updateGlobalSettings(
  settings: Partial<GlobalSettings>,
): Promise<void> {
  try {
    const docRef = doc(db, "settings", SETTINGS_DOC_ID);
    await updateDoc(docRef, {
      ...settings,
      updatedAt: new Date(),
    });
  } catch (error) {
    console.error("Error updating global settings:", error);
    throw error;
  }
}
