"use client";

import {
  Calendar,
  ChevronRight,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import { Booking } from "@/app/types";

type HistoryItemProps = {
  booking: Booking;
  onClick?: () => void;
};

const STATUS_COLORS: Record<string, string> = {
  HOLDING: "text-amber-500 bg-amber-50 dark:bg-amber-900/10",
  PAYMENT_SUBMITTED: "text-orange-500 bg-orange-50 dark:bg-orange-900/10",
  CONFIRMED: "text-lime-500 bg-lime-50 dark:bg-lime-900/10",
  IN_PROGRESS: "text-purple-500 bg-purple-50 dark:bg-purple-900/10",
  COMPLETED: "text-zinc-500 bg-zinc-50 dark:bg-zinc-800",
  CANCELLED: "text-red-500 bg-red-50 dark:bg-red-900/10",
  NO_SHOW: "text-red-500 bg-red-50 dark:bg-red-900/10",
};

export default function HistoryItem({ booking, onClick }: HistoryItemProps) {
  const statusColor =
    STATUS_COLORS[booking.status || "HOLDING"] || "text-zinc-500 bg-zinc-50";

  return (
    <div
      onClick={onClick}
      className="bg-white dark:bg-zinc-900 rounded-[32px] p-6 shadow-sm border border-zinc-100 dark:border-zinc-800 transition-all active:scale-[0.98] cursor-pointer hover:border-lime-400/30 dark:hover:border-lime-400/20"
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
              {booking.court ? `Court ${booking.court}` : "Main Ground"}
            </p>
          </div>
        </div>
        <div className={`${statusColor} px-3 py-1.5 rounded-full`}>
          <span className="text-[10px] font-black uppercase">
            {(booking.status || "HOLDING").replace("_", " ")}
          </span>
        </div>
      </div>

      <div className="flex justify-between items-end">
        <div className="grid grid-cols-2 sm:flex gap-x-8 gap-y-4">
          <div>
            <p className="text-[8px] font-bold text-zinc-400 uppercase mb-1">
              Time Slot
            </p>
            <p className="text-xs font-black text-zinc-800 dark:text-zinc-200">
              {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
            </p>
          </div>
          <div>
            <p className="text-[8px] font-bold text-zinc-400 uppercase mb-1">
              Payment
            </p>
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-black text-zinc-800 dark:text-zinc-200">
                ₹{booking.totalAmount || 0}
              </p>
              {booking.isRemainingPaid ? (
                <CheckCircle2 className="w-3 h-3 text-lime-500" />
              ) : (
                <div className="flex items-center gap-1 px-1.5 py-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-md">
                  <Clock className="w-2.5 h-2.5 text-zinc-400" />
                  <span className="text-[8px] font-black text-zinc-500 uppercase">
                    ₹{booking.remainingAmount || 0} Pending
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-zinc-300" />
      </div>
    </div>
  );
}

function formatTime(hour: number) {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}
