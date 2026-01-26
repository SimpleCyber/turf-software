"use client";

import { useState, useEffect, useRef } from "react";
import { Booking, SportType } from "./types";
import { CATEGORIES, TURFS } from "./constants";
import BottomNav from "@/components/BottomNav";
import HomeView from "@/components/HomeView";
import BookingView from "@/components/BookingView";
import HistoryView from "@/components/HistoryView";
import ProfileView from "@/components/ProfileView";
import BookingModal from "@/components/BookingModal";
import PhoneModal from "@/components/PhoneModal";
import { useAuth } from "@/contexts/AuthContext";
import { createBooking } from "@/services/bookingService";
import {
  collection,
  query,
  onSnapshot,
  orderBy,
  Timestamp,
  getDocs,
  where,
  documentId,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function Home() {
  const { user, userData } = useAuth();
  const [view, setView] = useState<"home" | "booking" | "history" | "profile">(
    "home",
  );
  const [selectedSport, setSelectedSport] = useState("Football");
  const [selectedCourt, setSelectedCourt] = useState<1 | 2>(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newBookingStart, setNewBookingStart] = useState("09:00");
  const [newBookingEnd, setNewBookingEnd] = useState("10:00");
  const [groundBookings, setGroundBookings] = useState<Record<string, any[]>>(
    {},
  );
  const [userCache, setUserCache] = useState<Record<string, string>>({}); // userId -> photoURL
  const userCacheRef = useRef<Record<string, string>>({}); // Ref to access latest cache in listener

  // Real-time listener for bookings
  useEffect(() => {
    const q = query(collection(db, "bookings"), orderBy("startTime", "desc"));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const bookings = snapshot.docs.map((doc) => {
        const data = doc.data() as any;
        return {
          id: doc.id,
          ...data,
          // Convert Firestore Timestamps to our simplified hour format for the UI to consume
          startTime:
            data.startTime.toDate().getHours() +
            data.startTime.toDate().getMinutes() / 60,
          endTime:
            data.endTime.toDate().getHours() +
            data.endTime.toDate().getMinutes() / 60,
          date: data.date,
          sport: data.sport,
          amount: data.totalAmount, // Map totalAmount to amount for display
          userPhotoURL: "", // Placeholder, will be populated from cache
          court:
            data.courtId === "badminton_2"
              ? 2
              : data.courtId === "badminton_1"
                ? 1
                : undefined,
        };
      });

      // Identify userIds that are not in cache (check REF)
      const userIdsToFetch = Array.from(
        new Set(
          bookings
            .map((b) => b.userId)
            .filter((uid) => uid && !userCacheRef.current[uid]),
        ),
      );

      let cacheUpdated = false;
      let newCache = { ...userCacheRef.current };

      if (userIdsToFetch.length > 0) {
        // Fetch users in batches of 10 (Firestore limit for 'in' queries)
        const chunks = [];
        for (let i = 0; i < userIdsToFetch.length; i += 10) {
          chunks.push(userIdsToFetch.slice(i, i + 10));
        }

        for (const chunk of chunks) {
          const userQuery = query(
            collection(db, "users"),
            where(documentId(), "in", chunk),
          );
          const userSnapshot = await getDocs(userQuery);
          userSnapshot.forEach((doc) => {
            const data = doc.data();
            if (data.photoURL) {
              newCache[doc.id] = data.photoURL;
              cacheUpdated = true;
            }
          });
        }
      }

      if (cacheUpdated) {
        userCacheRef.current = newCache;
        setUserCache(newCache);
      }

      // Populate userPhotoURL from latest cache
      const enrichedBookings = bookings.map((b) => ({
        ...b,
        userPhotoURL: newCache[b.userId] || "",
      }));

      // Group by ground key
      const grouped: Record<string, any[]> = {
        Football: [],
        Badminton: [],
      };

      enrichedBookings.forEach((b) => {
        const gk =
          b.sport === "Badminton" || b.sport === "BADMINTON"
            ? "Badminton"
            : "Football";
        grouped[gk].push(b);
      });

      setGroundBookings(grouped);
    });

    return () => unsubscribe();
  }, []); // Empty dependency array is now safe because we use ref for cache
  // Better approach: Separate effect for fetching users? Or manual trigger?
  // Current approach re-runs the whole snapshot listener which is inefficient.
  // Ideally: Listener updates bookings. Effect on bookings updates cache.
  // But snapshot listener inside useEffect is tricky with dependency array.
  // Let's stick to the current logic but optimize deps.
  // ACTUALLY: userCache in dependency array will cause infinite loop if snapshot updates userCache which triggers effect which creates new snapshot listener.
  // FIX: Remove userCache from dependency array and use functional state update or refs.
  // BUT: access to latest userCache is needed inside snapshot callback.
  // BETTER FIX: Split into two effects.

  // Implementation Plan for this tool call:
  // 1. Just fix the createBooking call first to resolve the lint error.
  // 2. Add the fetching logic in a cleaner way in a subsequent step if too complex for one edit.
  // Let's try to do it all but carefully. I will use a separate effect for fetching users.

  // Wait, I can't easily change the entire structure in one ReplaceChunk safely if it spans too much.
  // I will just fix the createBooking call error first.

  const getGroundKey = (s: string) =>
    s === "Cricket" || s === "Football" ? "Football" : "Badminton";

  const handleAddBooking = async () => {
    if (!user) {
      setView("profile");
      setIsModalOpen(false);
      return;
    }

    const startParts = newBookingStart.split(":");
    const endParts = newBookingEnd.split(":");

    const today = new Date();
    const startDate = new Date(today);
    startDate.setHours(parseInt(startParts[0]), parseInt(startParts[1]), 0, 0);

    const endDate = new Date(today);
    endDate.setHours(parseInt(endParts[0]), parseInt(endParts[1]), 0, 0);

    if (endDate <= startDate) {
      throw new Error("End time must be after start time");
    }

    const isBadminton = getGroundKey(selectedSport) === "Badminton";
    const specificCourtId = isBadminton
      ? selectedCourt === 1
        ? "badminton_1"
        : "badminton_2"
      : undefined;

    const { success, error } = await createBooking(
      user.uid,
      userData?.name || "User",
      userData?.phone || user.phoneNumber || "",
      selectedSport.toUpperCase() as SportType,
      startDate,
      endDate,
      // userData?.photoURL removed
      specificCourtId,
    );

    if (success) {
      setIsModalOpen(false);
      // Stay on current view instead of navigating to history
      // setView("history");
    } else {
      throw new Error(error);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 font-sans overflow-hidden">
      <div className="fixed top-0 left-0 w-full h-[300px] bg-gradient-to-b from-[#d9f99d] to-transparent opacity-40 dark:from-lime-900/30 -z-10" />
      {view === "home" && (
        <HomeView
          categories={CATEGORIES}
          turfs={TURFS}
          onOpenBooking={(s) => {
            setSelectedSport(s);
            setView("booking");
          }}
        />
      )}
      {view === "booking" && (
        <BookingView
          selectedSport={selectedSport}
          groundBookings={groundBookings}
          onBack={() => setView("home")}
          onOpenModal={() => {
            if (!user) {
              setView("profile");
            } else {
              setIsModalOpen(true);
            }
          }}
          getGroundKey={getGroundKey}
        />
      )}
      {view === "history" && (
        <HistoryView groundBookings={groundBookings} userId={user?.uid} />
      )}
      {view === "profile" && <ProfileView />}
      <BottomNav view={view} setView={setView} />
      {isModalOpen && (
        <BookingModal
          selectedSport={selectedSport}
          setSelectedSport={setSelectedSport}
          isBadminton={getGroundKey(selectedSport) === "Badminton"}
          selectedCourt={selectedCourt}
          setSelectedCourt={setSelectedCourt}
          newBookingStart={newBookingStart}
          setNewBookingStart={setNewBookingStart}
          newBookingEnd={newBookingEnd}
          setNewBookingEnd={setNewBookingEnd}
          onClose={() => setIsModalOpen(false)}
          onConfirm={handleAddBooking}
          calculateAmount={(s, e, sp) =>
            Math.max(
              0,
              (parseInt(e.split(":")[0]) +
                parseInt(e.split(":")[1]) / 60 -
                (parseInt(s.split(":")[0]) + parseInt(s.split(":")[1]) / 60)) *
                (sp === "Badminton" ? 300 : 400),
            )
          }
        />
      )}
      {/* Mandatory Phone Prompt */}
      {user && userData && !userData.phone && <PhoneModal />}
    </div>
  );
}
