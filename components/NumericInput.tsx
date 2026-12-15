"use client";

import { useState } from "react";

interface NumericInputProps {
  id?: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  className?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  ariaDescribedBy?: string;
}

/**
 * Controlled numeric input that allows clearing all characters while typing
 * and normalizes empty/out-of-range values on blur (defaulting to `min` or 0).
 */
export default function NumericInput({
  id,
  value,
  onChange,
  min = 0,
  max,
  className,
  placeholder = "0",
  required,
  disabled,
  ariaLabel,
  ariaDescribedBy,
}: NumericInputProps) {
  const [draftText, setDraftText] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState(false);

  const displayedText = isFocused ? draftText : String(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw === "") {
      setDraftText("");
      onChange(0);
      return;
    }

    if (!/^\d+$/.test(raw)) return;

    const normalized = raw.replace(/^0+(?=\d)/, "");
    setDraftText(normalized);
    const num = Number(normalized);
    onChange(max !== undefined ? Math.min(max, num) : num);
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (draftText === "" || Number.isNaN(Number(draftText))) {
      setDraftText(String(min));
      onChange(min);
      return;
    }
    let num = Number(draftText);
    if (num < min) num = min;
    if (max !== undefined && num > max) num = max;
    setDraftText(String(num));
    onChange(num);
  };

  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      value={displayedText}
      onChange={handleChange}
      onFocus={(e) => {
        setDraftText(String(value));
        setIsFocused(true);
        e.target.select();
      }}
      onBlur={handleBlur}
      placeholder={placeholder}
      required={required}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      className={className}
    />
  );
}
