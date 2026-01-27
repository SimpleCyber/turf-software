"use client";

import { useState, useEffect, useRef } from "react";
import { Search, Save, Loader2, Check, TrendingUp } from "lucide-react";
import BookingGrid from "@/components/BookingGrid";
import {
  collection,
  query,
  onSnapshot,
  where,
  documentId,
  getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  getGlobalSettings,
  updateGlobalSettings,
} from "@/services/settingsService";
import ProfileView from "@/components/ProfileView";
import AdminBottomNav from "@/components/AdminBottomNav";
import ReviewModal from "@/components/ReviewModal";

export default function AdminDashboard() {
  const [view, setView] = useState<"home" | "calendar" | "profile">("home");
  const [selectedSport, setSelectedSport] = useState("Football");
  const [groundBookings, setGroundBookings] = useState<Record<string, any[]>>(
    {},
  );
  const [advancePayment, setAdvancePayment] = useState(70);
  const [upiId, setUpiId] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [priceCricket, setPriceCricket] = useState(400);
  const [priceFootball, setPriceFootball] = useState(400);
  const [priceBadminton, setPriceBadminton] = useState(300);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);
  const [userCache, setUserCache] = useState<Record<string, string>>({});
  const userCacheRef = useRef<Record<string, string>>({});
  const [reviewingBooking, setReviewingBooking] = useState<any | null>(null);

  useEffect(() => {
    getGlobalSettings().then((settings) => {
      setAdvancePayment(settings.advancePaymentAmount);
      setUpiId(settings.upiId || "upiid@5enter");
      setAdminPhone(settings.adminPhone || "9000000000");
      setPriceCricket(settings.priceCricket || 400);
      setPriceFootball(settings.priceFootball || 400);
      setPriceBadminton(settings.priceBadminton || 300);
    });
  }, []);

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
  }, []);

  const handleUpdateSettings = async () => {
    setIsUpdatingSettings(true);
    try {
      await updateGlobalSettings({
        advancePaymentAmount: advancePayment,
        upiId: upiId,
        adminPhone: adminPhone,
        priceCricket: priceCricket,
        priceFootball: priceFootball,
        priceBadminton: priceBadminton,
      });
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 3000);
    } catch (error) {
      console.error("Failed to update settings:", error);
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const getGroundKey = (s: string) =>
    s === "Cricket" || s === "Football" ? "Football" : "Badminton";

  // Calculate collection stats
  const todayStr = new Date().toISOString().split("T")[0];
  const allBookingsToday = Object.values(groundBookings)
    .flat()
    .filter((b) => b.date === todayStr);
  const stats = allBookingsToday.reduce(
    (acc, b) => {
      const sport = b.sport?.toUpperCase();
      const amount = Number(b.totalAmount || b.amount || 0);
      if (sport === "FOOTBALL") acc.football += amount;
      else if (sport === "CRICKET") acc.cricket += amount;
      else if (sport === "BADMINTON") acc.badminton += amount;
      acc.total += amount;
      return acc;
    },
    { football: 0, cricket: 0, badminton: 0, total: 0 },
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 font-sans pb-32">
      <div className="max-w-7xl mx-auto h-full flex flex-col px-4 sm:px-6 lg:px-8">
        {view === "home" && (
          <main className="px-5 pt-8 overflow-y-auto no-scrollbar">
            <div className="flex gap-3 mb-8 items-center">
              <div className="relative flex-1">
                <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                  <div className="w-8 h-8 bg-[#d9f99d] rounded-full flex items-center justify-center">
                    <Search className="w-4 h-4 text-black" />
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Search turf"
                  className="w-full bg-white dark:bg-zinc-900 rounded-full py-4 pl-14 sm:pl-16 pr-4 sm:pr-6 shadow-sm border-none focus:ring-2 focus:ring-[#d9f99d] outline-none text-xs sm:text-sm"
                />
              </div>
              <div className="flex gap-2 sm:gap-3 shrink-0">
                <button
                  onClick={() => {
                    setSelectedSport("Football");
                    setView("calendar");
                  }}
                  className={`w-12 h-12 sm:w-14 sm:h-14 bg-white dark:bg-zinc-900 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-sm text-lg sm:text-xl active:scale-95 transition-transform`}
                >
                  ⚽
                </button>
                <button
                  onClick={() => {
                    setSelectedSport("Badminton");
                    setView("calendar");
                  }}
                  className={`w-12 h-12 sm:w-14 sm:h-14 bg-white dark:bg-zinc-900 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-sm text-lg sm:text-xl active:scale-95 transition-transform`}
                >
                  🏸
                </button>
              </div>
            </div>

            {/* Collection Analytics Section */}
            <section className="mb-8">
              <div className="bg-white dark:bg-zinc-900 rounded-[40px] p-6 sm:p-8 shadow-sm border border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center gap-2 mb-8">
                  <div className="w-8 h-8 bg-[#d9f99d] rounded-xl flex items-center justify-center">
                    <TrendingUp className="w-4 h-4 text-black" />
                  </div>
                  <h2 className="text-xl font-black text-zinc-900 dark:text-white">
                    Today's Collection
                  </h2>
                </div>

                <div className="grid lg:grid-cols-2 gap-8 items-center">
                  {/* Pie Chart */}
                  <div className="relative w-48 h-48 sm:w-56 sm:h-56 mx-auto">
                    <svg
                      viewBox="0 0 100 100"
                      className="w-full h-full -rotate-90"
                    >
                      {/* Background Circle */}
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        fill="transparent"
                        stroke="currentColor"
                        strokeWidth="12"
                        className="text-zinc-50 dark:text-zinc-800"
                      />

                      {/* Segment Calculation Helpers */}
                      {(() => {
                        const total = stats.total || 1;
                        const fPerc = (stats.football / total) * 100;
                        const cPerc = (stats.cricket / total) * 100;
                        const bPerc = (stats.badminton / total) * 100;

                        return (
                          <>
                            {/* Football */}
                            <circle
                              cx="50"
                              cy="50"
                              r="40"
                              fill="transparent"
                              stroke="#d9f99d"
                              strokeWidth="12"
                              strokeDasharray={`${fPerc} ${Math.max(0, 100 - fPerc)}`}
                              strokeDashoffset="0"
                              pathLength="100"
                              strokeLinecap="round"
                            />
                            {/* Cricket */}
                            <circle
                              cx="50"
                              cy="50"
                              r="40"
                              fill="transparent"
                              stroke="#bef264"
                              strokeWidth="12"
                              strokeDasharray={`${cPerc} ${Math.max(0, 100 - cPerc)}`}
                              strokeDashoffset={`-${fPerc}`}
                              pathLength="100"
                              strokeLinecap="round"
                            />
                            {/* Badminton */}
                            <circle
                              cx="50"
                              cy="50"
                              r="40"
                              fill="transparent"
                              stroke="#84cc16"
                              strokeWidth="12"
                              strokeDasharray={`${bPerc} ${Math.max(0, 100 - bPerc)}`}
                              strokeDashoffset={`-${fPerc + cPerc}`}
                              pathLength="100"
                              strokeLinecap="round"
                            />
                          </>
                        );
                      })()}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">
                        Total REVENUE
                      </p>
                      <p className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white">
                        ₹{stats.total}
                      </p>
                    </div>
                  </div>

                  {/* Breakdown List */}
                  <div className="space-y-4">
                    <BreakdownItem
                      label="Football"
                      amount={stats.football}
                      color="bg-[#d9f99d]"
                    />
                    <BreakdownItem
                      label="Cricket"
                      amount={stats.cricket}
                      color="bg-[#bef264]"
                    />
                    <BreakdownItem
                      label="Badminton"
                      amount={stats.badminton}
                      color="bg-[#84cc16]"
                    />
                    <div className="pt-4 mt-4 border-t border-zinc-100 dark:border-zinc-800 flex justify-between items-center">
                      <p className="text-xs font-black text-zinc-900 dark:text-white uppercase tracking-widest">
                        Grand Total
                      </p>
                      <p className="text-xl font-black text-zinc-900 dark:text-white">
                        ₹{stats.total}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Settings Section */}
            <section className="mb-8">
              <h2 className="text-xl font-bold mb-4 text-zinc-900 dark:text-zinc-100">
                Settings
              </h2>
              <div className="bg-white dark:bg-zinc-900 rounded-[32px] p-6 sm:p-8 shadow-sm border border-zinc-100 dark:border-zinc-800">
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-4">
                  Payment Settings
                </p>
                <div className="space-y-6">
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-100 dark:border-zinc-800">
                      <label className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                        Advance Amount (₹)
                      </label>
                      <input
                        type="number"
                        value={advancePayment}
                        onChange={(e) =>
                          setAdvancePayment(Number(e.target.value))
                        }
                        className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-lg"
                      />
                    </div>
                    <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-100 dark:border-zinc-800">
                      <label className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                        UPI ID
                      </label>
                      <input
                        type="text"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="example@upi"
                        className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
                      />
                    </div>
                    <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-100 dark:border-zinc-800">
                      <label className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                        Admin WhatsApp Number
                      </label>
                      <input
                        type="text"
                        value={adminPhone}
                        onChange={(e) => setAdminPhone(e.target.value)}
                        placeholder="9XXXXXXXXX"
                        className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
                      />
                    </div>
                  </div>

                  {/* Pricing Section */}
                  <div className="pt-2">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-4">
                      Hourly Pricing (₹)
                    </p>
                    <div className="grid grid-cols-3 gap-2 sm:gap-3">
                      <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-3 sm:px-4 py-2 sm:py-3 border border-zinc-100 dark:border-zinc-800">
                        <label className="text-[7px] sm:text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                          Cricket
                        </label>
                        <input
                          type="number"
                          value={priceCricket}
                          onChange={(e) =>
                            setPriceCricket(Number(e.target.value))
                          }
                          className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-xs sm:text-sm"
                        />
                      </div>
                      <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-3 sm:px-4 py-2 sm:py-3 border border-zinc-100 dark:border-zinc-800">
                        <label className="text-[7px] sm:text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                          Football
                        </label>
                        <input
                          type="number"
                          value={priceFootball}
                          onChange={(e) =>
                            setPriceFootball(Number(e.target.value))
                          }
                          className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-xs sm:text-sm"
                        />
                      </div>
                      <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-3 sm:px-4 py-2 sm:py-3 border border-zinc-100 dark:border-zinc-800">
                        <label className="text-[7px] sm:text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                          Badminton
                        </label>
                        <input
                          type="number"
                          value={priceBadminton}
                          onChange={(e) =>
                            setPriceBadminton(Number(e.target.value))
                          }
                          className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleUpdateSettings}
                    disabled={isUpdatingSettings}
                    className="w-full md:w-auto md:px-12 h-14 bg-[#d9f99d] rounded-2xl flex items-center justify-center shadow-lg active:scale-95 transition-transform disabled:opacity-50 gap-3 ml-auto"
                  >
                    {isUpdatingSettings ? (
                      <Loader2 className="w-5 h-5 animate-spin text-black" />
                    ) : showSaveSuccess ? (
                      <Check className="w-5 h-5 text-black" />
                    ) : (
                      <Save className="w-5 h-5 text-black" />
                    )}
                    <span className="text-xs font-black uppercase text-black">
                      {showSaveSuccess
                        ? "Settings Updated!"
                        : "Update Settings"}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          </main>
        )}

        {view === "calendar" && (
          <main className="flex-1 flex flex-col h-screen overflow-hidden">
            <div className="px-5 pt-12 pb-4 flex justify-between items-center bg-white dark:bg-zinc-950">
              <div>
                <h2 className="text-3xl font-black text-zinc-900 dark:text-white leading-tight">
                  {new Date().toLocaleDateString("en-US", {
                    weekday: "short",
                    day: "numeric",
                    month: "long",
                  })}
                </h2>
                <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-widest">
                  Real-time Bookings
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedSport("Football")}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm text-lg ${selectedSport === "Football" ? "bg-[#d9f99d]" : "bg-zinc-100 dark:bg-zinc-900"}`}
                >
                  ⚽
                </button>
                <button
                  onClick={() => setSelectedSport("Badminton")}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm text-lg ${selectedSport === "Badminton" ? "bg-[#d9f99d]" : "bg-zinc-100 dark:bg-zinc-900"}`}
                >
                  🏸
                </button>
              </div>
            </div>
            <div className="flex-1">
              <BookingGrid
                hours={Array.from({ length: 24 }, (_, i) => i)}
                isBadminton={getGroundKey(selectedSport) === "Badminton"}
                currentBookings={(
                  groundBookings[getGroundKey(selectedSport)] || []
                ).filter(
                  (b) => b.date === new Date().toLocaleDateString("en-CA"),
                )}
                onBookingClick={(booking) => {
                  if (
                    booking.status === "PAYMENT_SUBMITTED" ||
                    booking.status === "CONFIRMED"
                  ) {
                    setReviewingBooking(booking);
                  }
                }}
              />
            </div>
          </main>
        )}

        {view === "profile" && <ProfileView />}

        {reviewingBooking && (
          <ReviewModal
            booking={reviewingBooking}
            onClose={() => setReviewingBooking(null)}
            onUpdate={() => {
              // The onSnapshot listener will handle the data refresh
              setReviewingBooking(null);
            }}
          />
        )}

        <AdminBottomNav view={view} setView={setView} />
      </div>
    </div>
  );
}

function BreakdownItem({
  label,
  amount,
  color,
}: {
  label: string;
  amount: number;
  color: string;
}) {
  return (
    <div className="flex justify-between items-center transition-all hover:translate-x-1">
      <div className="flex items-center gap-3">
        <div className={`w-3 h-3 rounded-full ${color} shadow-sm`} />
        <span className="text-sm font-bold text-zinc-500 dark:text-zinc-400">
          {label}
        </span>
      </div>
      <span className="text-sm font-black text-zinc-900 dark:text-white">
        ₹{amount}
      </span>
    </div>
  );
}
