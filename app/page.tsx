"use client";

import Image from "next/image";
import {
  Search,
  MapPin,
  Home as HomeIcon,
  Map as MapIcon,
  User,
  Star,
  Flame,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";

export default function Home() {
  const [activeTab, setActiveTab] = useState("home");

  const categories = [
    { name: "Football", image: "/football_header.png", trending: false },
    { name: "Cricket", image: "/cricket_header.png", trending: false },
    { name: "Badminton", image: "/badminton_header.png", trending: true },
  ];

  const turfs = [
    {
      id: 1,
      name: "Football Arena",
      location: "Plot 12, Road 5, Dhanmondi",
      price: "₹ 400",
      duration: "hour",
      rating: 4.8,
      image: "/football_turf.png",
    },
    {
      id: 2,
      name: "Badminton Court",
      location: "Plot 12, Road 5, Dhanmondi",
      price: "₹ 300",
      duration: "hour",
      rating: 4.5,
      image: "/badminton_turf.png",
    },
    {
      id: 3,
      name: "Cricket Ground",
      location: "Plot 12, Road 5, Dhanmondi",
      price: "₹ 400",
      duration: "hour",
      rating: 4.9,
      image: "/cricket_header.png",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 font-sans pb-24 overflow-hidden">
      {/* Background Gradient */}
      <div className="fixed top-0 left-0 w-full h-[300px] bg-gradient-to-b from-[#d9f99d] to-transparent opacity-40 dark:from-lime-900/30 -z-10" />

      <main className="max-w-md mx-auto px-5 pt-8 h-screen overflow-y-auto no-scrollbar">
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

        {/* Turf Categories */}
        <section className="mb-8">
          <h2 className="text-xl font-bold mb-4 text-zinc-900 dark:text-zinc-100">
            Turf Categories
          </h2>
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
            {categories.map((cat, idx) => (
              <div
                key={idx}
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

        {/* Turfs near you */}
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
                className="min-w-[280px] bg-white dark:bg-zinc-900 rounded-[32px] overflow-hidden shadow-sm flex-shrink-0"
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
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {turf.location}
                  </p>
                  <div className="mt-3 flex items-center gap-1">
                    <span className="font-bold text-base text-zinc-900 dark:text-zinc-100">
                      {turf.price}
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

        {/* Explore area removed */}
      </main>

      {/* Bottom Navigation */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-[90%] max-w-sm">
        <div className="bg-white dark:bg-zinc-900 rounded-full p-2 flex justify-between items-center shadow-2xl border border-zinc-100 dark:border-zinc-800">
          <button
            onClick={() => setActiveTab("home")}
            className={`flex-1 flex justify-center py-3 rounded-full transition-all ${
              activeTab === "home"
                ? "bg-[#1e293b] text-lime-100"
                : "text-zinc-400"
            }`}
          >
            <div className="relative">
              <HomeIcon className="w-6 h-6" />
              {activeTab === "home" && (
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-lime-400 rounded-full" />
              )}
            </div>
          </button>
          <button
            onClick={() => setActiveTab("map")}
            className={`flex-1 flex justify-center py-3 rounded-full transition-all ${
              activeTab === "map"
                ? "bg-[#1e293b] text-lime-100"
                : "text-zinc-400"
            }`}
          >
            <MapIcon className="w-6 h-6" />
          </button>
          <button
            onClick={() => setActiveTab("profile")}
            className={`flex-1 flex justify-center py-3 rounded-full transition-all ${
              activeTab === "profile"
                ? "bg-[#1e293b] text-lime-100"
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
