"use client";

import { useState, useEffect } from "react";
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

  // Real-time listener for bookings
  useEffect(() => {
    const q = query(collection(db, "bookings"), orderBy("startTime", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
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
          userPhotoURL: data.userPhotoURL,
        };
      });

      // Group by ground key
      const grouped: Record<string, any[]> = {
        Football: [],
        Badminton: [],
      };

      bookings.forEach((b) => {
        const gk = b.sport === "Badminton" ? "Badminton" : "Football";
        grouped[gk].push(b);
      });

      setGroundBookings(grouped);
    });

    return () => unsubscribe();
  }, []);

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

    const { success, error } = await createBooking(
      user.uid,
      userData?.name || "User",
      userData?.phone || user.phoneNumber || "",
      selectedSport.toUpperCase() as SportType,
      startDate,
      endDate,
      userData?.photoURL,
    );

    if (success) {
      setIsModalOpen(false);
      setView("history");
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
      {view === "history" && <HistoryView groundBookings={groundBookings} />}
      {view === "profile" && <ProfileView />}
      <BottomNav view={view} setView={setView} />
      {isModalOpen && (
        <BookingModal
          selectedSport={selectedSport}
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
