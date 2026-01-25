"use client";

import { Calendar, ChevronRight } from "lucide-react";
import { Booking } from "@/app/types";

type HistoryItemProps = {
  booking: Booking;
};

export default function HistoryItem({ booking }: HistoryItemProps) {
  return (
    <div className="bg-white dark:bg-zinc-900 rounded-[32px] p-6 shadow-sm border border-zinc-100 dark:border-zinc-800 transition-transform active:scale-98">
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
              {booking.court ? `Court ${booking.court}` : "Single Court"}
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
              {Math.floor(booking.startTime)}:00 - {Math.floor(booking.endTime)}
              :00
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
  );
}
