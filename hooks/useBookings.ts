"use client";

import { useState, useEffect, useRef } from "react";
import {
  collection,
  query,
  onSnapshot,
  where,
  documentId,
  getDocs,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export function useBookings(user: any) {
  const [groundBookings, setGroundBookings] = useState<Record<string, any[]>>(
    {},
  );
  const [allBookings, setAllBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userCache, setUserCache] = useState<Record<string, string>>({});
  const userCacheRef = useRef<Record<string, string>>({});

  useEffect(() => {
    // Optimization: Filter by date to only fetch recent/future bookings
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Start of today

    const q = query(
      collection(db, "bookings"),
      where("startTime", ">=", Timestamp.fromDate(today)),
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      console.log(
        `[useBookings] Received snapshot with ${snapshot.size} bookings`,
      );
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
          if (endHour === 0 && data.startTime?.toDate) {
            const start = data.startTime.toDate();
            if (end.getTime() > start.getTime()) {
              endHour = 24;
            }
          }
        } else if (typeof data.endTime === "number") {
          endHour = data.endTime;
        }

        let courtNumber: 1 | 2 | undefined = undefined;
        if (data.courtId === "badminton_1" || data.courtId === "Court 1")
          courtNumber = 1;
        else if (data.courtId === "badminton_2" || data.courtId === "Court 2")
          courtNumber = 2;
        else if (data.court === 1 || data.court === 2) courtNumber = data.court;

        const startTs = data.startTime?.toDate
          ? data.startTime.toDate().getTime()
          : undefined;
        const endTs = data.endTime?.toDate
          ? data.endTime.toDate().getTime()
          : undefined;

        const booking = {
          id: doc.id,
          ...data,
          startTime: startHour,
          endTime: endHour,
          startTimestamp: startTs,
          endTimestamp: endTs,
          amount: data.totalAmount || data.amount,
          court: courtNumber,
        };

        if (booking.userId && !currentCache[booking.userId]) {
          missingUserIds.add(booking.userId);
        }
        tempBookings.push(booking);
      });

      // Fetch missing metadata in parallel chunks
      if (missingUserIds.size > 0) {
        const ids = Array.from(missingUserIds);
        const fetchPromises = [];

        for (let i = 0; i < ids.length; i += 30) {
          const chunk = ids.slice(i, i + 30);
          const usersQ = query(
            collection(db, "users"),
            where(documentId(), "in", chunk),
          );

          fetchPromises.push(getDocs(usersQ));
        }

        const snapshots = await Promise.all(fetchPromises);
        snapshots.forEach((snap) => {
          snap.forEach((uDoc) => {
            const uData = uDoc.data();
            if (uData.photoURL) {
              currentCache[uDoc.id] = uData.photoURL;
            }
          });
        });

        userCacheRef.current = currentCache;
        setUserCache(currentCache);
      }

      const allList: any[] = [];
      tempBookings.forEach((booking) => {
        if (booking.userId && currentCache[booking.userId]) {
          booking.userPhotoURL = currentCache[booking.userId];
        }
        allList.push(booking);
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
      setAllBookings(allList);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  return { groundBookings, allBookings, loading, userCache };
}
