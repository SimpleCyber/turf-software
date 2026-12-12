import { useState, useEffect, useRef } from "react";

interface TimeSelectProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  allowMidnight?: boolean;
  minHour?: number;
  maxHour?: number;
}

export default function TimeSelect({
  label,
  value,
  onChange,
  allowMidnight = false,
  minHour = 0,
  maxHour = 24,
}: TimeSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const times: string[] = [];
  for (let q = minHour * 4; q <= maxHour * 4; q++) {
    if (!allowMidnight && q === maxHour * 4) continue;
    const h = Math.floor(q / 4)
      .toString()
      .padStart(2, "0");
    const m = ((q % 4) * 15).toString().padStart(2, "0");
    times.push(`${h}:${m}`);
  }

  const formatTimeLabel = (t: string) => {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    if (h === 24 && m === 0) return "00:00 (Midnight)";
    if (h >= 24) {
      return `${(h - 24).toString().padStart(2, "0")}:${m.toString().padStart(2, "0")} (Next Day)`;
    }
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
    document.addEventListener("mousedown", handleClickOutside);
    const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const isTimePast = (timeStr: string) => {
    const [h, m] = timeStr.split(":").map(Number);
    if (allowMidnight && maxHour === 24 && h === 0 && m === 0) return false;
    return h * 60 + m < nowMinutes;
  };

  return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const isTimePast = (timeStr: string) => {
    const [h, m] = timeStr.split(":").map(Number);
    if (allowMidnight && maxHour === 24 && h === 0 && m === 0) return false;
    return h * 60 + m < nowMinutes;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2 px-1">
        {label}
      </label>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-2xl py-4 px-6 text-lg font-black outline-none focus:ring-2 focus:ring-lime-400 shadow-inner text-zinc-900 dark:text-white flex justify-between items-center transition-all active:scale-[0.98]"
      >
        <span>{formatTimeLabel(value)}</span>
        <svg
          width="12"
          height="8"
          viewBox="0 0 12 8"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`text-zinc-400 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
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
        <div className="absolute top-full left-0 w-full mt-2 bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-2xl shadow-2xl z-[110] max-h-[220px] overflow-y-auto no-scrollbar animate-in fade-in zoom-in duration-200 origin-top p-1">
          <div className="grid grid-cols-1 gap-1">
            {times.map((t) => {
              const past = isTimePast(t);
              return (
                <button
                  key={t}
                  type="button"
                  disabled={past}
                  onClick={() => {
                    if (past) return;
                    onChange(t);
                    setIsOpen(false);
                  }}
                  className={`w-full py-3 px-4 rounded-xl text-sm font-bold transition-all text-left flex items-center justify-between ${
                    past
                      ? "text-zinc-300 dark:text-zinc-700 cursor-not-allowed opacity-50"
                      : value === t
                        ? "bg-lime-50 dark:bg-lime-900/20 text-lime-600"
                        : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  }`}
                >
                  {formatTimeLabel(t)}
                  {value === t && !past && (
                    <div className="w-2 h-2 rounded-full bg-lime-500 shadow-sm shadow-lime-500/50" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <p className="text-[8px] font-bold text-zinc-400 mt-1 px-1 opacity-50 uppercase">
        24h Format • 15min intervals
      </p>
    </div>
  );
}
