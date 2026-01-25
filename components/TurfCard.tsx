"use client";

import Image from "next/image";
import { Star } from "lucide-react";
import { Turf } from "@/app/types";

type TurfCardProps = {
  turf: Turf;
  onClick: () => void;
};

export default function TurfCard({ turf, onClick }: TurfCardProps) {
  return (
    <div
      onClick={onClick}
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
  );
}
