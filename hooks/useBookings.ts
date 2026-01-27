"use client";

import { useState, useEffect, useRef } from "react";
import {
  collection,
  query,
  onSnapshot,
  where,
  documentId,
  getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export function useBookings(user: any) {
  const [groundBookings, setGroundBookings] = useState<Record<string, any[]>>(
    {},
  );
  const [userCache, setUserCache] = useState<Record<string, string>>({});
  const userCacheRef = useRef<Record<string, string>>({});

  useEffect(() => {
    const q = query(collection(db, "bookings"));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const bookingsByGround: Record<string, any[]> = {};
      const missingUserIds = new Set<string>();
      const currentCache = { ...userCacheRef.current };
      const tempBookings: any[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data() as any;
        let startHour = 0;
        let endHour = 0;

        if (data.startTime?.toDate) {
          const start = data.startTime.toDate();
          startHour = start.getHours() + start.getMinutes() / 60;
        } else if (typeof data.startTime === "number") {
          startHour = data.startTime;
        }

        if (data.endTime?.toDate) {
          const end = data.endTime.toDate();
          endHour = end.getHours() + end.getMinutes() / 60;
        } else if (typeof data.endTime === "number") {
          endHour = data.endTime;
        }

        let courtNumber: 1 | 2 | undefined = undefined;
        if (data.courtId === "badminton_1" || data.courtId === "Court 1")
          courtNumber = 1;
        else if (data.courtId === "badminton_2" || data.courtId === "Court 2")
          courtNumber = 2;
        else if (data.court === 1 || data.court === 2) courtNumber = data.court;

        const booking = {
          id: doc.id,
          ...data,
          startTime: startHour,
          endTime: endHour,
          amount: data.totalAmount || data.amount,
          court: courtNumber,
        };

        if (
          !booking.userPhotoURL &&
          booking.userId &&
          !currentCache[booking.userId]
        ) {
          missingUserIds.add(booking.userId);
        }
        tempBookings.push(booking);
      });

      if (missingUserIds.size > 0) {
        const ids = Array.from(missingUserIds);
        for (let i = 0; i < ids.length; i += 10) {
          const chunk = ids.slice(i, i + 10);
          const usersQ = query(
            collection(db, "users"),
            where(documentId(), "in", chunk),
          );
          const usersSnap = await getDocs(usersQ);
          usersSnap.forEach((uDoc) => {
            if (uDoc.data().photoURL)
              currentCache[uDoc.id] = uDoc.data().photoURL;
          });
        }
        userCacheRef.current = currentCache;
        setUserCache(currentCache);
      }

      tempBookings.forEach((booking) => {
        if (
          !booking.userPhotoURL &&
          booking.userId &&
          currentCache[booking.userId]
        ) {
          booking.userPhotoURL = currentCache[booking.userId];
        }
        const sportUpper = booking.sport?.toUpperCase() || "";
        let groundKey = "";
        if (sportUpper === "FOOTBALL" || sportUpper === "CRICKET")
          groundKey = "Football";
        else if (sportUpper === "BADMINTON") groundKey = "Badminton";
        else groundKey = "Football";

        if (groundKey) {
          if (!bookingsByGround[groundKey]) bookingsByGround[groundKey] = [];
          bookingsByGround[groundKey].push(booking);
        }
      });
      setGroundBookings(bookingsByGround);
    });
    return () => unsubscribe();
  }, [user]);

  return { groundBookings, userCache };
}
