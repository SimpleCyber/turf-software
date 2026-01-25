"use client";

import Image from "next/image";
import { Flame } from "lucide-react";
import { Category } from "@/app/types";

type CategoryCardProps = {
  cat: Category;
  onClick: () => void;
};

export default function CategoryCard({ cat, onClick }: CategoryCardProps) {
  return (
    <div
      onClick={onClick}
      className="relative min-w-[140px] aspect-[4/5] rounded-3xl overflow-hidden shadow-md flex-shrink-0 group cursor-pointer transition-transform hover:scale-[1.02]"
    >
      <Image src={cat.image} alt={cat.name} fill className="object-cover" />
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
  );
}
