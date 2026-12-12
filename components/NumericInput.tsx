"use client";

import { useEffect, useState } from "react";

interface NumericInputProps {
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  className?: string;
  placeholder?: string;
  required?: boolean;
}

/**
 * Controlled numeric input that allows clearing all characters while typing
 * and normalizes empty/out-of-range values on blur (defaulting to `min` or 0).
 */
export default function NumericInput({
  value,
  onChange,
  min = 0,
  max,
  className,
  placeholder = "0",
  required,
}: NumericInputProps) {
  const [text, setText] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setText(String(value));
    }
  }, [value, isFocused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // Allow clearing the input completely while editing
    if (raw === "") {
      setText("");
      onChange(0);
      return;
    }

    // Only allow digits
    if (!/^\d+$/.test(raw)) return;

    // Strip leading zeros like "050" -> "50" while keeping single "0"
    const normalized = raw.replace(/^0+(?=\d)/, "");
    setText(normalized);
    const num = Number(normalized);
    onChange(max !== undefined ? Math.min(max, num) : num);
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (text === "" || isNaN(Number(text))) {
      setText(String(min));
      onChange(min);
      return;
    }
    let num = Number(text);
    if (num < min) num = min;
    if (max !== undefined && num > max) num = max;
    setText(String(num));
    onChange(num);
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      value={text}
      onChange={handleChange}
      onFocus={(e) => {
        setIsFocused(true);
        e.target.select();
      }}
      onBlur={handleBlur}
      placeholder={placeholder}
      required={required}
      className={className}
    />
  );
}
