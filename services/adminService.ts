import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  setDoc,
  doc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { BookingStatus, PaymentStatus } from "@/types/firebase";

export async function getPaymentForBooking(bookingId: string) {
  try {
    const paymentsRef = collection(db, "payments");
    const q = query(paymentsRef, where("bookingId", "==", bookingId));
    const snapshot = await getDocs(q);

    if (snapshot.empty) return null;

    const data = snapshot.docs[0].data();
    return {
      id: snapshot.docs[0].id,
      ...data,
    } as any;
  } catch (error) {
    console.error("Error fetching payment:", error);
    throw error;
  }
}

export async function approveBooking(bookingId: string, adminId: string) {
  try {
    const bookingRef = doc(db, "bookings", bookingId);
    await updateDoc(bookingRef, {
      status: "CONFIRMED" as BookingStatus,
      confirmedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Update payment record
    const payment = await getPaymentForBooking(bookingId);
    if (payment) {
      const paymentRef = doc(db, "payments", payment.id);
      await updateDoc(paymentRef, {
        status: "APPROVED" as PaymentStatus,
        reviewedBy: adminId,
        reviewedAt: serverTimestamp(),
      });
    }

    // Add to history
    const historyRef = doc(collection(db, "booking_history"));
    await setDoc(historyRef, {
      bookingId,
      action: "ADMIN_CONFIRMED",
      newStatus: "CONFIRMED",
      changedBy: "ADMIN",
      changedByUserId: adminId,
      timestamp: serverTimestamp(),
    });

    return { success: true };
  } catch (error: any) {
    console.error("Error approving booking:", error);
    return { success: false, error: error.message };
  }
}

export async function rejectBooking(
  bookingId: string,
  adminId: string,
  reason: string,
) {
  try {
    const bookingRef = doc(db, "bookings", bookingId);
    await updateDoc(bookingRef, {
      status: "CANCELLED" as BookingStatus,
      rejectionReason: reason,
      updatedAt: serverTimestamp(),
    });

    // Update payment record
    const payment = await getPaymentForBooking(bookingId);
    if (payment) {
      const paymentRef = doc(db, "payments", payment.id);
      await updateDoc(paymentRef, {
        status: "REJECTED" as PaymentStatus,
        reviewedBy: adminId,
        reviewedAt: serverTimestamp(),
        rejectionReason: reason,
      });
    }

    // Add to history
    const historyRef = doc(collection(db, "booking_history"));
    await setDoc(historyRef, {
      bookingId,
      action: "STATUS_CHANGED",
      newStatus: "CANCELLED",
      changedBy: "ADMIN",
      changedByUserId: adminId,
      metadata: { reason },
      timestamp: serverTimestamp(),
    });

    return { success: true };
  } catch (error: any) {
    console.error("Error rejecting booking:", error);
    return { success: false, error: error.message };
  }
}

export async function markRemainingPaymentCollected(
  bookingId: string,
  adminId: string,
) {
  try {
    const bookingRef = doc(db, "bookings", bookingId);
    await updateDoc(bookingRef, {
      isRemainingPaid: true,
      remainingPaidAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const historyRef = doc(collection(db, "booking_history"));
    await setDoc(historyRef, {
      bookingId,
      action: "REMAINING_PAID",
      changedBy: "ADMIN",
      changedByUserId: adminId,
      timestamp: serverTimestamp(),
    });

    return { success: true };
  } catch (error: any) {
    console.error("Error marking remaining payment collected:", error);
    return { success: false, error: error.message };
  }
}
