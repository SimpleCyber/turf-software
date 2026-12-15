"use client";

import { useState, useEffect, useRef, useId } from "react";

interface TimeSelectProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  allowMidnight?: boolean;
  minHour?: number;
  maxHour?: number;
  isToday?: boolean;
  timezone?: string;
}

function getNowMinutesInTimezone(timezone?: string): number {
  const now = new Date();
  if (!timezone) {
    return now.getHours() * 60 + now.getMinutes();
  }
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(now);
    const rawH = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
    const m = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
    const h = rawH === 24 ? 0 : rawH;
    return h * 60 + m;
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
}

/**
 * Accessible 15-minute time dropdown supporting operating hours, midnight end time,
 * and turf-timezone past-slot disabling.
 */
export default function TimeSelect({
  label,
  value,
  onChange,
  allowMidnight = false,
  minHour = 0,
  maxHour = 24,
  isToday = true,
  timezone,
}: TimeSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonId = useId();
  const listboxId = useId();

  const cappedMaxHour = Math.min(24, maxHour);
  const allTimes = Array.from({ length: 24 * 4 }, (_, i) => {
    const h = Math.floor(i / 4)
      .toString()
      .padStart(2, "0");
    const m = ((i % 4) * 15).toString().padStart(2, "0");
    return `${h}:${m}`;
  });

  const times = allTimes.filter((t) => {
    if (allowMidnight && cappedMaxHour === 24 && t === "00:00") return true;
    const [h, m] = t.split(":").map(Number);
    const mins = h * 60 + m;
    return mins >= minHour * 60 && mins <= cappedMaxHour * 60;
  });

  const formatTimeLabel = (t: string) => {
    if (t === "00:00" && allowMidnight) return "00:00 (Midnight)";
    return t;
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const nowMinutes = getNowMinutesInTimezone(timezone);

  const isTimePast = (timeStr: string) => {
    if (!isToday) return false;
    const [h, m] = timeStr.split(":").map(Number);
    if (allowMidnight && cappedMaxHour === 24 && h === 0 && m === 0) {
      return false;
    }
    return h * 60 + m < nowMinutes;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <label
        htmlFor={buttonId}
        className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5 px-1"
      >
        {label}
      </label>
      <button
        id={buttonId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full min-h-[52px] bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-2xl py-3 px-4 text-base font-black outline-none focus-visible:ring-2 focus-visible:ring-lime-600 shadow-inner text-zinc-900 dark:text-white flex justify-between items-center transition-all"
      >
        <span>{formatTimeLabel(value)}</span>
        <svg
          width="12"
          height="8"
          viewBox="0 0 12 8"
          fill="none"
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          className={`text-zinc-600 dark:text-zinc-300 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
        >
          <path
            d="M1 1L6 6L11 1"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={label}
          className="absolute top-full left-0 w-full mt-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-2xl shadow-2xl z-[130] max-h-[220px] overflow-y-auto no-scrollbar p-1"
        >
          <div className="grid grid-cols-1 gap-1">
            {times.map((t) => {
              const past = isTimePast(t);
              const selected = value === t;
              return (
                <button
                  key={t}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  disabled={past}
                  onClick={() => {
                    if (past) return;
                    onChange(t);
                    setIsOpen(false);
                  }}
                  className={`w-full min-h-[44px] py-2.5 px-3.5 rounded-xl text-sm font-bold transition-all text-left flex items-center justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                    past
                      ? "text-zinc-400 dark:text-zinc-600 cursor-not-allowed opacity-60"
                      : selected
                        ? "bg-lime-100 dark:bg-lime-900/30 text-lime-800 dark:text-lime-300"
                        : "text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  }`}
                >
                  <span>{formatTimeLabel(t)}</span>
                  {selected && !past && (
                    <span className="w-2 h-2 rounded-full bg-lime-600" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <p className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300 mt-1 px-1 uppercase">
        24h Format • 15m steps
      </p>
    </div>
  );
}
