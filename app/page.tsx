"use client";

import Image from "next/image";
import {
  Search,
  MapPin,
  Home as HomeIcon,
  Clock,
  User,
  Star,
  Flame,
  ChevronRight,
  Plus,
  X,
  Calendar,
  Mail,
  Phone,
  Camera,
} from "lucide-react";
import { useState } from "react";

type Booking = {
  id: number;
  sport: string;
  startTime: number; // hour (0-23)
  endTime: number;
  amount: number;
  court?: 1 | 2;
  date: string; // YYYY-MM-DD
};

export default function Home() {
  const [view, setView] = useState<"home" | "booking" | "history" | "profile">(
    "home",
  );
  const [selectedSport, setSelectedSport] = useState("Football");
  const [selectedCourt, setSelectedCourt] = useState<1 | 2>(1);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Modal state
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
      {
        id: 4,
        sport: "Football",
        startTime: 14,
        endTime: 15,
        amount: 400,
        date: "2026-01-25",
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
      {
        id: 3,
        sport: "Badminton",
        startTime: 19,
        endTime: 20.5,
        amount: 450,
        court: 2,
        date: "2026-01-26",
      },
      {
        id: 5,
        sport: "Badminton",
        startTime: 0,
        endTime: 1,
        amount: 300,
        court: 1,
        date: "2026-01-24",
      },
    ],
  });

  const categories = [
    { name: "Football", image: "/football_header.png", trending: false },
    { name: "Cricket", image: "/cricket_header.png", trending: false },
    { name: "Badminton", image: "/badminton_header.png", trending: true },
  ];

  const turfs = [
    {
      id: 1,
      name: "Football Arena",
      sport: "Football",
      location: "Plot 12, Road 5, Dhanmondi",
      price: 400,
      duration: "hour",
      rating: 4.8,
      image: "/football_turf.png",
    },
    {
      id: 2,
      name: "Badminton Court",
      sport: "Badminton",
      location: "Plot 12, Road 5, Dhanmondi",
      price: 300,
      duration: "hour",
      rating: 4.5,
      image: "/badminton_turf.png",
    },
    {
      id: 3,
      name: "Cricket Ground",
      sport: "Cricket",
      location: "Plot 12, Road 5, Dhanmondi",
      price: 400,
      duration: "hour",
      rating: 4.9,
      image: "/cricket_header.png",
    },
  ];

  const getGroundKey = (sport: string) => {
    return sport === "Cricket" || sport === "Football"
      ? "Football"
      : "Badminton";
  };

  const handleOpenBooking = (sport: string) => {
    setSelectedSport(sport);
    setView("booking");
  };

  const calculateAmount = (start: string, end: string, sport: string) => {
    const s =
      parseInt(start.split(":")[0]) + parseInt(start.split(":")[1]) / 60;
    const e = parseInt(end.split(":")[0]) + parseInt(end.split(":")[1]) / 60;
    const rate = sport === "Badminton" ? 300 : 400;
    return Math.max(0, (e - s) * rate);
  };

  const handleAddBooking = () => {
    const s =
      parseInt(newBookingStart.split(":")[0]) +
      parseInt(newBookingStart.split(":")[1]) / 60;
    const e =
      parseInt(newBookingEnd.split(":")[0]) +
      parseInt(newBookingEnd.split(":")[1]) / 60;

    if (e > s) {
      const amount = calculateAmount(
        newBookingStart,
        newBookingEnd,
        selectedSport,
      );
      const groundKey = getGroundKey(selectedSport);
      const today = new Date().toISOString().split("T")[0];

      const newB: Booking = {
        id: Date.now(),
        sport: selectedSport,
        startTime: s,
        endTime: e,
        amount: amount,
        court: groundKey === "Badminton" ? selectedCourt : undefined,
        date: today,
      };

      setGroundBookings((prev) => ({
        ...prev,
        [groundKey]: [...(prev[groundKey] || []), newB],
      }));
      setIsModalOpen(false);
    }
  };

  const renderHome = () => (
    <main className="max-w-md mx-auto px-5 pt-8 h-screen overflow-y-auto no-scrollbar pb-32">
      {/* Search Bar */}
      <div className="relative mb-8">
        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
          <div className="w-8 h-8 bg-[#d9f99d] rounded-full flex items-center justify-center">
            <Search className="w-4 h-4 text-black" />
          </div>
        </div>
        <input
          type="text"
          placeholder="Search your favorite turf"
          className="w-full bg-white dark:bg-zinc-900 rounded-full py-4 pl-16 pr-6 shadow-sm border-none focus:ring-2 focus:ring-[#d9f99d] outline-none text-sm"
        />
      </div>

      {/* Turf Categories Icons */}
      <section className="mb-8">
        <h2 className="text-xl font-bold mb-4 text-zinc-900 dark:text-zinc-100">
          Turf Categories
        </h2>
        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
          {categories.map((cat, idx) => (
            <div
              key={idx}
              onClick={() => handleOpenBooking(cat.name)}
              className="relative min-w-[140px] aspect-[4/5] rounded-3xl overflow-hidden shadow-md flex-shrink-0 group cursor-pointer transition-transform hover:scale-[1.02]"
            >
              <Image
                src={cat.image}
                alt={cat.name}
                fill
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              {cat.trending && (
                <div className="absolute top-3 left-3 bg-white/90 dark:bg-zinc-800/90 backdrop-blur-md px-2 py-1 rounded-full flex items-center gap-1">
                  <Flame className="w-3 h-3 text-orange-500 fill-orange-500" />
                  <span className="text-[10px] font-bold">Trending</span>
                </div>
              )}
              <div className="absolute bottom-4 left-0 w-full text-center">
                <span className="text-white font-bold text-sm tracking-wide">
                  {cat.name}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Book the slots now */}
      <section className="mb-8">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Book the slots now
          </h2>
          <button className="text-sm font-medium text-zinc-500 flex items-center gap-1">
            View All <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className="flex gap-5 overflow-x-auto no-scrollbar pb-4">
          {turfs.map((turf) => (
            <div
              key={turf.id}
              onClick={() => handleOpenBooking(turf.sport)}
              className="min-w-[280px] bg-white dark:bg-zinc-900 rounded-[32px] overflow-hidden shadow-sm flex-shrink-0 cursor-pointer transition-transform hover:scale-[1.01]"
            >
              <div className="relative h-48 m-2">
                <Image
                  src={turf.image}
                  alt={turf.name}
                  fill
                  className="object-cover rounded-[24px]"
                />
                <div className="absolute top-4 right-4 bg-white/90 dark:bg-zinc-800/90 backdrop-blur-md px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                  <Star className="w-3.5 h-3.5 text-orange-400 fill-orange-400" />
                  <span className="text-xs font-bold">{turf.rating}</span>
                </div>
              </div>
              <div className="px-5 pb-5">
                <h3 className="font-bold text-lg text-zinc-900 dark:text-zinc-100">
                  {turf.name}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">{turf.location}</p>
                <div className="mt-3 flex items-center gap-1">
                  <span className="font-bold text-base text-zinc-900 dark:text-zinc-100">
                    ₹ {turf.price}
                  </span>
                  <span className="text-xs text-zinc-400 font-medium">
                    / {turf.duration}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );

  const renderBooking = () => {
    const today = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const hours = Array.from({ length: 24 }, (_, i) => i);
    const groundKey = getGroundKey(selectedSport);
    const currentBookings = groundBookings[groundKey] || [];
    const isBadminton = groundKey === "Badminton";

    return (
      <main className="max-w-md mx-auto pt-8 h-screen flex flex-col no-scrollbar">
        {/* Header */}
        <div className="px-5 flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setView("home")}
              className="w-10 h-10 bg-white dark:bg-zinc-900 rounded-full flex items-center justify-center shadow-sm"
            >
              <ChevronRight className="w-5 h-5 rotate-180 text-black dark:text-white" />
            </button>
            <div>
              <h2 className="text-2xl font-black text-zinc-900 dark:text-white leading-tight">
                {today}
              </h2>
              <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-widest">
                {groundKey === "Football"
                  ? "Football & Cricket Ground"
                  : "Badminton Court"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="w-12 h-12 bg-[#d9f99d] rounded-2xl flex items-center justify-center shadow-lg active:scale-95 transition-transform"
          >
            <Plus className="w-6 h-6 text-black" />
          </button>
        </div>

        {/* Slot Grid */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-5 pb-24 relative">
          {isBadminton && (
            <div className="flex ml-12 mb-4 text-center">
              <div className="flex-1 text-[10px] font-black uppercase tracking-widest text-zinc-400">
                Court 1
              </div>
              <div className="flex-1 text-[10px] font-black uppercase tracking-widest text-zinc-400 border-l border-zinc-200 dark:border-zinc-800">
                Court 2
              </div>
            </div>
          )}
          <div className="relative border-l border-zinc-200 dark:border-zinc-800 ml-12 py-4">
            {hours.map((hour) => (
              <div
                key={hour}
                className="h-20 border-b border-zinc-100 dark:border-zinc-800/50 relative"
              >
                <span className="absolute -left-12 top-0 -translate-y-1/2 text-[10px] font-bold text-zinc-400 w-10 text-right">
                  {hour === 0 ? "00" : hour}:00 {hour < 12 ? "am" : "pm"}
                </span>
                {isBadminton && (
                  <div className="absolute inset-y-0 left-1/2 border-l border-zinc-100 dark:border-zinc-800/50" />
                )}
              </div>
            ))}

            {/* Render Bookings */}
            {currentBookings.map((booking) => (
              <div
                key={booking.id}
                className={`absolute mx-1 bg-gradient-to-br from-lime-300 to-lime-500 dark:from-lime-600 dark:to-lime-800 rounded-2xl px-3 py-2 border-l-4 border-lime-700 shadow-xl flex flex-col justify-center overflow-hidden transition-all`}
                style={{
                  top: `${booking.startTime * 80 + 16}px`,
                  height: `${(booking.endTime - booking.startTime) * 80}px`,
                  left: isBadminton
                    ? booking.court === 2
                      ? "50%"
                      : "0%"
                    : "0%",
                  right: isBadminton
                    ? booking.court === 1
                      ? "50%"
                      : "0%"
                    : "0%",
                }}
              >
                <div className="flex justify-between items-start">
                  <p className="text-[9px] font-black text-lime-900 dark:text-lime-50 uppercase tracking-tighter truncate">
                    {booking.sport}
                  </p>
                </div>
                <p className="text-[10px] font-black text-black dark:text-white mt-0.5">
                  ₹ {booking.amount}
                </p>
                <div className="mt-1 flex items-center gap-1">
                  <div className="w-1 h-1 bg-lime-900 dark:bg-lime-50 rounded-full animate-pulse" />
                  <p className="text-[8px] text-lime-900 dark:text-lime-50 font-bold uppercase">
                    Reserved
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-end sm:items-center justify-center p-4">
            <div className="bg-white dark:bg-zinc-950 w-full max-w-sm rounded-[40px] p-8 shadow-2xl transition-all animate-in slide-in-from-bottom duration-500">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h3 className="text-2xl font-black text-zinc-900 dark:text-white">
                    New Booking
                  </h3>
                  <p className="text-xs font-bold text-zinc-400">
                    Select your preferred slot
                  </p>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="bg-zinc-100 dark:bg-zinc-800 p-3 rounded-full"
                >
                  <X className="w-5 h-5 text-zinc-400" />
                </button>
              </div>

              <div className="space-y-6">
                {isBadminton && (
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-3 px-1">
                      Choose Court
                    </label>
                    <div className="flex gap-3 bg-zinc-50 dark:bg-zinc-900 p-1.5 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                      <button
                        onClick={() => setSelectedCourt(1)}
                        className={`flex-1 py-3 rounded-xl text-xs font-black transition-all ${selectedCourt === 1 ? "bg-white dark:bg-zinc-800 shadow-sm text-lime-500" : "text-zinc-400"}`}
                      >
                        COURT 1
                      </button>
                      <button
                        onClick={() => setSelectedCourt(2)}
                        className={`flex-1 py-3 rounded-xl text-xs font-black transition-all ${selectedCourt === 2 ? "bg-white dark:bg-zinc-800 shadow-sm text-lime-500" : "text-zinc-400"}`}
                      >
                        COURT 2
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2 px-1">
                      Start Time
                    </label>
                    <input
                      type="time"
                      value={newBookingStart}
                      onChange={(e) => setNewBookingStart(e.target.value)}
                      className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-2xl py-4 px-6 text-lg font-black outline-none focus:ring-2 focus:ring-lime-400 shadow-inner"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2 px-1">
                      End Time
                    </label>
                    <input
                      type="time"
                      value={newBookingEnd}
                      onChange={(e) => setNewBookingEnd(e.target.value)}
                      className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-2xl py-4 px-6 text-lg font-black outline-none focus:ring-2 focus:ring-lime-400 shadow-inner"
                    />
                  </div>
                </div>

                <div className="bg-lime-50 dark:bg-lime-900/10 p-6 rounded-[32px] flex justify-between items-center border border-lime-100 dark:border-lime-900/30">
                  <div>
                    <p className="text-[10px] font-bold text-lime-600 dark:text-lime-400 uppercase tracking-widest">
                      Calculated Price
                    </p>
                    <p className="text-4xl font-black text-zinc-900 dark:text-white">
                      ₹{" "}
                      {calculateAmount(
                        newBookingStart,
                        newBookingEnd,
                        selectedSport,
                      )}
                    </p>
                  </div>
                  <div className="w-14 h-14 bg-white dark:bg-zinc-900 rounded-2xl flex items-center justify-center shadow-sm">
                    <Calendar className="w-7 h-7 text-lime-500" />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    onClick={handleAddBooking}
                    className="w-full bg-[#d9f99d] hover:bg-lime-300 text-black font-black py-5 rounded-[24px] shadow-xl shadow-lime-400/20 active:scale-95 transition-all text-lg"
                  >
                    Hold this Slot
                  </button>
                  <p className="text-center text-[10px] font-bold text-zinc-400 mt-4 uppercase tracking-tighter">
                    Instant confirmation guaranteed
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    );
  };

  const renderHistory = () => {
    const allBookings = Object.values(groundBookings)
      .flat()
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.id - a.id;
      });

    const groupedBookings = allBookings.reduce(
      (acc, booking) => {
        if (!acc[booking.date]) acc[booking.date] = [];
        acc[booking.date].push(booking);
        return acc;
      },
      {} as Record<string, Booking[]>,
    );

    const formatDateHeader = (dateStr: string) => {
      const date = new Date(dateStr);
      const day = date.getDate();
      const monthNames = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      const month = monthNames[date.getMonth()];
      const year = date.getFullYear();
      const weekDays = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
      const weekDay = weekDays[date.getDay()];
      return `${day} ${month} ${year} (${weekDay})`;
    };

    return (
      <main className="max-w-md mx-auto px-5 pt-12 h-screen overflow-y-auto no-scrollbar pb-32">
        <h2 className="text-3xl font-black text-zinc-900 dark:text-white mb-8 tracking-tight">
          Booking History
        </h2>

        {allBookings.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 opacity-40">
            <Clock className="w-16 h-16 mb-4 text-black dark:text-white" />
            <p className="font-bold text-sm uppercase tracking-widest">
              No bookings yet
            </p>
          </div>
        ) : (
          <div className="space-y-10">
            {Object.entries(groupedBookings).map(([date, bookings]) => (
              <div key={date}>
                <div className="flex items-center gap-4 mb-6">
                  <h3 className="text-[11px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-[0.2em] whitespace-nowrap">
                    {formatDateHeader(date)}
                  </h3>
                  <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
                </div>
                <div className="space-y-5">
                  {bookings.map((booking) => (
                    <div
                      key={booking.id}
                      className="bg-white dark:bg-zinc-900 rounded-[32px] p-6 shadow-sm border border-zinc-100 dark:border-zinc-800 transition-transform active:scale-98"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-lime-50 dark:bg-lime-900/10 rounded-2xl flex items-center justify-center">
                            <Calendar className="w-6 h-6 text-lime-500" />
                          </div>
                          <div>
                            <h3 className="font-black text-lg text-zinc-900 dark:text-white">
                              {booking.sport} Ground
                            </h3>
                            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                              {booking.court
                                ? `Court ${booking.court}`
                                : "Single Court"}
                            </p>
                          </div>
                        </div>
                        <div className="bg-zinc-50 dark:bg-zinc-800 px-3 py-1.5 rounded-full">
                          <span className="text-[10px] font-black text-zinc-500 uppercase">
                            Confirmed
                          </span>
                        </div>
                      </div>

                      <div className="flex justify-between items-end">
                        <div className="flex gap-4">
                          <div>
                            <p className="text-[8px] font-bold text-zinc-400 uppercase mb-1">
                              Duration
                            </p>
                            <p className="text-xs font-black text-zinc-800 dark:text-zinc-200">
                              {Math.floor(booking.startTime)}:00 -{" "}
                              {Math.floor(booking.endTime)}:00
                            </p>
                          </div>
                          <div>
                            <p className="text-[8px] font-bold text-zinc-400 uppercase mb-1">
                              Price
                            </p>
                            <p className="text-xs font-black text-zinc-800 dark:text-zinc-200">
                              ₹{booking.amount}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-zinc-300" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    );
  };

  const renderProfile = () => (
    <main className="max-w-md mx-auto px-5 pt-12 h-screen overflow-y-auto no-scrollbar pb-32">
      <div className="flex flex-col items-center">
        {/* Profile Picture */}
        <div className="relative mb-8">
          <div className="w-40 h-40 rounded-[56px] bg-gradient-to-tr from-[#d9f99d] to-lime-500 p-1.5 shadow-2xl rotate-3">
            <div className="w-full h-full rounded-[48px] bg-white dark:bg-zinc-900 flex items-center justify-center overflow-hidden">
              <User className="w-20 h-20 text-zinc-200" />
            </div>
          </div>
          <button className="absolute bottom-2 -right-2 w-12 h-12 bg-white dark:bg-zinc-800 rounded-2xl shadow-xl flex items-center justify-center border-4 border-[#f8fafc] dark:border-zinc-950 transition-transform active:scale-90">
            <Camera className="w-5 h-5 text-zinc-900 dark:text-white" />
          </button>
        </div>

        <h2 className="text-3xl font-black text-zinc-900 dark:text-white mb-1">
          Satyam Yadav
        </h2>
        <p className="text-xs font-bold text-zinc-400 uppercase tracking-[0.2em] mb-12">
          Premium Member
        </p>

        {/* Info Cards */}
        <div className="w-full space-y-4">
          <div className="bg-white dark:bg-zinc-900 p-6 rounded-[32px] flex items-center gap-5 shadow-sm border border-zinc-100 dark:border-zinc-800">
            <div className="w-12 h-12 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl flex items-center justify-center">
              <Mail className="w-5 h-5 text-zinc-400" />
            </div>
            <div>
              <p className="text-[8px] font-bold text-zinc-400 uppercase tracking-widest mb-0.5">
                Email Address
              </p>
              <p className="font-black text-zinc-900 dark:text-white">
                satyamyadav9uv@gmail.com
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 p-6 rounded-[32px] flex items-center gap-5 shadow-sm border border-zinc-100 dark:border-zinc-800">
            <div className="w-12 h-12 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl flex items-center justify-center">
              <Phone className="w-5 h-5 text-zinc-400" />
            </div>
            <div>
              <p className="text-[8px] font-bold text-zinc-400 uppercase tracking-widest mb-0.5">
                Phone Number
              </p>
              <p className="font-black text-zinc-900 dark:text-white">
                +91 999 999 9999
              </p>
            </div>
          </div>
        </div>

        <button className="mt-12 w-full py-6 rounded-[32px] text-xs font-black uppercase tracking-widest text-red-500 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 active:scale-95 transition-all">
          Logout
        </button>
      </div>
    </main>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 font-sans overflow-hidden">
      {/* Background Gradient */}
      <div className="fixed top-0 left-0 w-full h-[300px] bg-gradient-to-b from-[#d9f99d] to-transparent opacity-40 dark:from-lime-900/30 -z-10" />

      {view === "home" && renderHome()}
      {view === "booking" && renderBooking()}
      {view === "history" && renderHistory()}
      {view === "profile" && renderProfile()}

      {/* Bottom Navigation */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-[90%] max-w-sm z-40">
        <div className="bg-white dark:bg-zinc-900 rounded-[32px] p-2 flex justify-between items-center shadow-2xl border border-zinc-100 dark:border-zinc-800">
          <button
            onClick={() => setView("home")}
            className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
              view === "home" || view === "booking"
                ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
                : "text-zinc-400"
            }`}
          >
            <HomeIcon className="w-6 h-6" />
          </button>
          <button
            onClick={() => setView("history")}
            className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
              view === "history"
                ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
                : "text-zinc-400"
            }`}
          >
            <Clock className="w-6 h-6" />
          </button>
          <button
            onClick={() => setView("profile")}
            className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
              view === "profile"
                ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
                : "text-zinc-400"
            }`}
          >
            <User className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
