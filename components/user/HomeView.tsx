"use client";

import { Search, ChevronRight } from "lucide-react";
import CategoryCard from "./CategoryCard";
import TurfCard from "./TurfCard";
import { Category, Turf } from "@/app/types";

type HomeViewProps = {
  categories: Category[];
  turfs: Turf[];
  onOpenBooking: (sport: string) => void;
};

export default function HomeView({
  categories,
  turfs,
  onOpenBooking,
}: HomeViewProps) {
  return (
    <main className="max-w-md mx-auto px-5 pt-8 h-screen overflow-y-auto no-scrollbar pb-32">
      <h1 className="sr-only">
        Satav Turf & Mahi Turf - Best Football, Cricket, and Badminton Turf
        Booking in Wagholi, Pune
      </h1>

      <div className="flex gap-3 mb-8">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <div className="w-8 h-8 bg-[#d9f99d] rounded-full flex items-center justify-center">
              <Search className="w-4 h-4 text-black" />
            </div>
          </div>
          <input
            type="text"
            placeholder="Search turf"
            className="w-full bg-white dark:bg-zinc-900 rounded-full py-4 pl-16 pr-6 shadow-sm border-none focus:ring-2 focus:ring-[#d9f99d] outline-none text-sm"
          />
        </div>
        <button
          onClick={() => onOpenBooking("Football")}
          className="w-14 h-14 bg-white dark:bg-zinc-900 rounded-2xl flex items-center justify-center shadow-sm text-xl active:scale-95 transition-transform"
        >
          ⚽
        </button>
        <button
          onClick={() => onOpenBooking("Badminton")}
          className="w-14 h-14 bg-white dark:bg-zinc-900 rounded-2xl flex items-center justify-center shadow-sm text-xl active:scale-95 transition-transform"
        >
          🏸
        </button>
      </div>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-4 text-zinc-900 dark:text-zinc-100">
          Turf Categories
        </h2>
        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
          {categories.map((cat, idx) => (
            <CategoryCard
              key={idx}
              cat={cat}
              onClick={() => onOpenBooking(cat.name)}
            />
          ))}
        </div>
      </section>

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
            <TurfCard
              key={turf.id}
              turf={turf}
              onClick={() => onOpenBooking(turf.sport)}
            />
          ))}
        </div>
      </section>
      <section className="mb-12">
        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-6 shadow-sm border border-zinc-100 dark:border-zinc-800">
          <h2 className="text-xl font-bold mb-4 text-zinc-900 dark:text-zinc-100">
            Why Choose Satav Turf & Mahi Turf?
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4 leading-relaxed">
            Looking for the best{" "}
            <span className="font-semibold">Satav Turf Pune</span> experience?
            Or searching for <span className="font-semibold">Mahi Turf</span>?
            Satav Turf (also popular as Mahi Turf) offers the premier sports
            facility in <span className="font-semibold">Wagholi, Pune</span>.
            Whether you are looking for a{" "}
            <span className="font-semibold">
              football turf near you in Wagholi
            </span>
            , a <span className="font-semibold">cricket ground in Pune</span>{" "}
            for your weekend match, or a premium{" "}
            <span className="font-semibold">badminton court</span>, we have you
            covered.
          </p>

          <h3 className="text-lg font-semibold mb-2 text-zinc-800 dark:text-zinc-200">
            The Best Turf in Wagholi
          </h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
            Our facility, known to many as{" "}
            <span className="font-semibold">Satav Turf Wagholi</span>, provides
            international standard amenities for all sports enthusiasts.
          </p>
          <h3 className="text-lg font-semibold mb-2 text-zinc-800 dark:text-zinc-200">
            Our Facilities
          </h3>
          <ul className="list-disc pl-5 text-sm text-zinc-600 dark:text-zinc-400 mb-6 space-y-2">
            <li>
              International standard artificial grass for Football and Cricket.
            </li>
            <li>Premium indoor Badminton courts with professional lighting.</li>
            <li>Clean drinking water and changing rooms.</li>
            <li>Ample parking space for participants and spectators.</li>
          </ul>

          <h3 className="text-lg font-semibold mb-2 text-zinc-800 dark:text-zinc-200">
            How to Book?
          </h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-6">
            Booking your slot at Satav Turf is simple. Select your favorite
            sport from our{" "}
            <button
              onClick={() => onOpenBooking("Football")}
              className="text-blue-600 hover:underline"
            >
              Football
            </button>
            ,{" "}
            <button
              onClick={() => onOpenBooking("Cricket")}
              className="text-blue-600 hover:underline"
            >
              Cricket
            </button>
            , or{" "}
            <button
              onClick={() => onOpenBooking("Badminton")}
              className="text-blue-600 hover:underline"
            >
              Badminton
            </button>{" "}
            categories, pick a time slot, and confirm your booking instantly.
          </p>

          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800">
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 mb-3">
              Quick Navigation
            </h3>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => onOpenBooking("Football")}
                className="text-xs bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Book Football
              </button>
              <button
                onClick={() => onOpenBooking("Cricket")}
                className="text-xs bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Book Cricket
              </button>
              <button
                onClick={() => onOpenBooking("Badminton")}
                className="text-xs bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Book Badminton
              </button>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-zinc-100 dark:border-zinc-800">
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 mb-3">
              Contact & Location
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Visit us at our facility or follow us on social media for updates
              and tournaments.
              <a
                href="https://maps.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="block mt-2 text-blue-600 font-medium hover:underline flex items-center gap-1"
              >
                Find us on Google Maps <ChevronRight className="w-3 h-3" />
              </a>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
