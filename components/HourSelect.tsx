"use client";

import { useEffect, useRef, useState } from "react";

export interface HourOption<T extends string | number = number> {
  value: T;
  label: string;
}

interface HourSelectProps<T extends string | number = number> {
  id?: string;
  label: string;
  value: T;
  options: HourOption<T>[];
  onChange: (val: T) => void;
}

/**
 * Custom styled dropdown matching `TimeSelect.tsx`, with accessible
 * keyboard (Escape) and click-outside handling.
 */
export default function HourSelect<T extends string | number = number>({
  id,
  label,
  value,
  options,
  onChange,
}: HourSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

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
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const selectedLabel =
    options.find((o) => o.value === value)?.label ?? String(value);

  return (
    <div className="relative" ref={dropdownRef}>
      <label
        htmlFor={id}
        className="block text-xs sm:text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
      >
        {label}
      </label>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full min-h-[44px] bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-2xl py-2.5 px-4 text-sm font-bold outline-none focus-visible:ring-2 focus-visible:ring-lime-600 text-zinc-900 dark:text-white flex justify-between items-center transition-all active:scale-[0.99]"
      >
        <span>{selectedLabel}</span>
        <svg
          width="12"
          height="8"
          viewBox="0 0 12 8"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={`text-zinc-500 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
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
          role="listbox"
          className="absolute top-full left-0 w-full mt-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl z-[110] max-h-[220px] overflow-y-auto no-scrollbar animate-in fade-in zoom-in duration-200 origin-top p-1"
        >
          <div className="grid grid-cols-1 gap-1">
            {options.map((opt) => {
              const selected = value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`w-full py-2.5 px-3.5 rounded-xl text-sm font-bold transition-all text-left flex items-center justify-between ${
                    selected
                      ? "bg-lime-50 dark:bg-lime-900/20 text-lime-700 dark:text-lime-400"
                      : "text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  }`}
                >
                  <span>{opt.label}</span>
                  {selected && (
                    <div className="w-2 h-2 rounded-full bg-lime-500 shadow-sm shadow-lime-500/50" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
