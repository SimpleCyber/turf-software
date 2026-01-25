import {
  collection,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "@/lib/firebase";

// ============================================
// SUBMIT RESERVATION PAYMENT
// ============================================

export async function submitReservationPayment(
  bookingId: string,
  userId: string,
  amount: number,
  screenshotFile?: File,
): Promise<{ success: boolean; paymentId?: string; error?: string }> {
  try {
    let screenshotUrl: string | undefined;

    if (screenshotFile) {
      const storageRef = ref(
        storage,
        `payments/${bookingId}/${Date.now()}_${screenshotFile.name}`,
      );
      await uploadBytes(storageRef, screenshotFile);
      screenshotUrl = await getDownloadURL(storageRef);
    }

    const paymentRef = await addDoc(collection(db, "payments"), {
      bookingId,
      userId,
      amount,
      paymentType: "RESERVATION",
      screenshotUrl,
      status: "SUBMITTED",
      createdAt: serverTimestamp(),
    });

    const bookingRef = doc(db, "bookings", bookingId);
    await updateDoc(bookingRef, {
      status: "PAYMENT_SUBMITTED",
      updatedAt: serverTimestamp(),
    });

    return { success: true, paymentId: paymentRef.id };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ============================================
// CONFIRM REMAINING PAYMENT (Admin)
// ============================================

export async function confirmRemainingPayment(
  bookingId: string,
  adminId: string,
): Promise<void> {
  const bookingRef = doc(db, "bookings", bookingId);

  await updateDoc(bookingRef, {
    isRemainingPaid: true,
    remainingPaidAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await addDoc(collection(db, "booking_history"), {
    bookingId,
    action: "REMAINING_PAID",
    changedBy: "ADMIN",
    changedByUserId: adminId,
    timestamp: serverTimestamp(),
  });
}
