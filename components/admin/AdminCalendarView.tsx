import BookingGrid from "@/components/BookingGrid";
import { Court } from "@/types/firebase";

interface AdminCalendarViewProps {
  selectedSport: string;
  setSelectedSport: (sport: string) => void;
  pendingCounts: { football: number; badminton: number };
  courts: Court[];
  allBookings: any[];
  todayStr: string;
  openHour?: number;
  closeHour?: number;
  setReviewingBooking: (booking: any) => void;
  handleSlotClick: (hour: number, courtId: string) => void;
}

export default function AdminCalendarView({
  selectedSport,
  setSelectedSport,
  pendingCounts,
  courts,
  allBookings,
  todayStr,
  openHour = 0,
  closeHour = 24,
  setReviewingBooking,
  handleSlotClick,
}: AdminCalendarViewProps) {
  const hours = Array.from(
    { length: Math.max(1, closeHour - openHour) },
    (_, i) => openHour + i,
  );
  return (
    <main className="flex-1 flex flex-col h-screen overflow-hidden">
      <div className="px-5 pt-12 pb-4 flex justify-between items-center bg-white dark:bg-zinc-950">
        <div>
          <h2 className="text-3xl font-black text-zinc-900 dark:text-white leading-tight">
            {new Date().toLocaleDateString("en-US", {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}
          </h2>
          <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-widest">
            Real-time Bookings
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setSelectedSport("Football")}
            title="Football & Cricket"
            className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm text-lg relative ${selectedSport === "Football" || selectedSport === "Cricket" ? "bg-[#d9f99d]" : "bg-zinc-100 dark:bg-zinc-900"}`}
          >
            ⚽
            {pendingCounts.football > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white dark:border-zinc-950 animate-pulse">
                {pendingCounts.football}
              </span>
            )}
          </button>
          <button
            onClick={() => setSelectedSport("Badminton")}
            title="Badminton"
            className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm text-lg relative ${selectedSport === "Badminton" ? "bg-[#d9f99d]" : "bg-zinc-100 dark:bg-zinc-900"}`}
          >
            🏸
            {pendingCounts.badminton > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white dark:border-zinc-950 animate-pulse">
                {pendingCounts.badminton}
              </span>
            )}
          </button>
        </div>
      </div>
      <div className="flex-1 flex flex-col overflow-hidden">
        <BookingGrid
          hours={hours}
          courts={courts}
          currentBookings={allBookings.filter((b: any) => {
            if (b.startTimestamp && b.endTimestamp) {
              const gStart = new Date();
              gStart.setHours(openHour, 0, 0, 0);
              const gEnd = new Date();
              gEnd.setHours(closeHour, 0, 0, 0);
              return (
                b.endTimestamp > gStart.getTime() &&
                b.startTimestamp < gEnd.getTime()
              );
            }
            return b.date === todayStr;
          })}
          onBookingClick={(booking: any) => {
            if (
              booking.status === "PAYMENT_SUBMITTED" ||
              booking.status === "CONFIRMED"
            ) {
              setReviewingBooking(booking);
            }
          }}
          onSlotClick={handleSlotClick}
        />
      </div>
    </main>
  );
}
