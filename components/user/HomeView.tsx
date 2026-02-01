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
              <br />
              <span className="font-semibold block mt-1 text-zinc-800 dark:text-zinc-200">
                Address: Satav Turf, Near Nagar Road, Wagholi, Pune, Maharashtra
                412207
              </span>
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

          <div className="mt-12" id="faq">
            <h2 className="text-xl font-bold mb-6 text-zinc-900 dark:text-zinc-100">
              Frequently Asked Questions
            </h2>
            <div className="space-y-6">
              <div>
                <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-2">
                  What are the operating hours of Satav Turf Wagholi?
                </h4>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-none">
                  Satav Turf is open 24/7 for booking. However, specific slot
                  availability depends on the day. You can check the real-time
                  availability of Football and Cricket slots on our online
                  booking portal.
                </p>
              </div>
              <div>
                <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-2">
                  How can I book Mahi Turf online?
                </h4>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-none">
                  Mahi Turf (also known as Satav Turf) can be booked easily
                  through our website. Simply select your sport—Football,
                  Cricket, or Badminton—choose your preferred time slot, and
                  confirm with an advance payment.
                </p>
              </div>
              <div>
                <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-2">
                  Is there parking available at the facility?
                </h4>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-none">
                  Yes, we provide ample parking space for both two-wheelers and
                  four-wheelers at our Wagholi facility, ensuring a hassle-free
                  experience for our athletes and visitors.
                </p>
              </div>
              <div>
                <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-2">
                  What is the price for booking a turf in Wagholi?
                </h4>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-none">
                  Our prices are very competitive for the Pune region. Football
                  and Cricket slots usually range from ₹400 to ₹600 per hour,
                  while Badminton courts start at ₹300 per hour. Check our
                  booking section for current rates and special offers.
                </p>
              </div>
              <div>
                <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-2">
                  Do you provide sports equipment?
                </h4>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-none">
                  We maintain high-quality turf surfaces. While we recommend
                  bringing your own gear for hygiene, we do have basic equipment
                  available for rent upon prior request at the venue.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-12 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl p-6 border border-zinc-100 dark:border-zinc-800">
            <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-2">
              Quality & Safety at Satav & Mahi Turf Pune
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mb-4">
              At Satav Turf, we prioritize the safety and performance of our
              players. Our FIFA-grade artificial grass is regularly brushed and
              maintained to ensure consistent ball bounce and player comfort. We
              understand that a great sport experience starts with the surface.
              That's why we invest in high-quality infill and drainage systems,
              making our{" "}
              <a href="/" className="underline text-zinc-600">
                Pune sports facility
              </a>{" "}
              accessible even during moderate rainfall.
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              We also maintain strict hygiene protocols. Our common areas and
              changing rooms are sanitized daily. For those searching for{" "}
              <a href="/" className="underline text-zinc-600">
                Wagholi turf booking
              </a>
              , we offer a safe environment for all age groups, from kids'
              coaching camps to corporate tournaments. With 24/7 CCTV
              surveillance and professional staff, your focus remains entirely
              on the game. Whether you call us Satav Turf or Mahi Turf, the
              quality of service remains consistently world-class.
            </p>
          </div>
        </div>
      </section>

      <footer className="mt-auto pt-8 pb-12 text-center border-t border-zinc-100 dark:border-zinc-800">
        <div className="flex justify-center gap-6 mb-4">
          <a
            href="/"
            className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            Home
          </a>
          <a
            href="#booking"
            onClick={(e) => {
              e.preventDefault();
              onOpenBooking("Football");
            }}
            className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 underline decoration-zinc-300"
          >
            Football Booking
          </a>
          <a
            href="#booking"
            onClick={(e) => {
              e.preventDefault();
              onOpenBooking("Cricket");
            }}
            className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 underline decoration-zinc-300"
          >
            Cricket Booking
          </a>
          <a
            href="#booking"
            onClick={(e) => {
              e.preventDefault();
              onOpenBooking("Badminton");
            }}
            className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 underline decoration-zinc-300"
          >
            Badminton Booking
          </a>
        </div>
        <p className="text-[10px] text-zinc-400">
          © 2024 Satav Turf Wagholi. All rights reserved. |{" "}
          <a
            href="https://maps.google.com"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            Contact Us
          </a>
        </p>
      </footer>
    </main>
  );
}
