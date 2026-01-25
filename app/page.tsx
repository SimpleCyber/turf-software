"use client";

import { useState } from "react";
import { Booking } from "./types";
import { CATEGORIES, TURFS } from "./constants";
import BottomNav from "@/components/BottomNav";
import HomeView from "@/components/HomeView";
import BookingView from "@/components/BookingView";
import HistoryView from "@/components/HistoryView";
import ProfileView from "@/components/ProfileView";
import BookingModal from "@/components/BookingModal";

export default function Home() {
  const [view, setView] = useState<"home" | "booking" | "history" | "profile">(
    "home",
  );
  const [selectedSport, setSelectedSport] = useState("Football");
  const [selectedCourt, setSelectedCourt] = useState<1 | 2>(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newBookingStart, setNewBookingStart] = useState("09:00");
  const [newBookingEnd, setNewBookingEnd] = useState("10:00");
  const [groundBookings, setGroundBookings] = useState<
    Record<string, Booking[]>
  >({
    Football: [
      {
        id: 1,
        sport: "Football",
        startTime: 10,
        endTime: 11,
        amount: 400,
        date: "2026-01-26",
      },
    ],
    Badminton: [
      {
        id: 2,
        sport: "Badminton",
        startTime: 17,
        endTime: 18,
        amount: 300,
        court: 1,
        date: "2026-01-26",
      },
    ],
  });

  const getGroundKey = (s: string) =>
    s === "Cricket" || s === "Football" ? "Football" : "Badminton";

  const handleAddBooking = () => {
    const s =
      parseInt(newBookingStart.split(":")[0]) +
      parseInt(newBookingStart.split(":")[1]) / 60;
    const e =
      parseInt(newBookingEnd.split(":")[0]) +
      parseInt(newBookingEnd.split(":")[1]) / 60;
    if (e > s) {
      const gK = getGroundKey(selectedSport);
      const newB: Booking = {
        id: Date.now(),
        sport: selectedSport,
        startTime: s,
        endTime: e,
        amount: Math.max(
          0,
          (e - s) * (selectedSport === "Badminton" ? 300 : 400),
        ),
        court: gK === "Badminton" ? selectedCourt : undefined,
        date: new Date().toISOString().split("T")[0],
      };
      setGroundBookings((prev) => ({
        ...prev,
        [gK]: [...(prev[gK] || []), newB],
      }));
      setIsModalOpen(false);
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
          onOpenModal={() => setIsModalOpen(true)}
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
    </div>
  );
}
