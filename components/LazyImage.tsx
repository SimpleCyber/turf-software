"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

interface LazyImageProps {
  src: string;
  alt: string;
  className?: string;
}

/**
 * Lightweight progressive image wrapper with accessible loading state.
 */
export default function LazyImage({
  src,
  alt,
  className = "",
}: LazyImageProps) {
  const [loading, setLoading] = useState(true);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {loading && (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center bg-black/5 dark:bg-white/5 animate-pulse"
        >
          <Loader2 className="w-1/3 h-1/3 text-zinc-500 animate-spin" />
        </div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className={`w-full h-full object-cover transition-opacity duration-300 ${
          loading ? "opacity-0" : "opacity-100"
        }`}
        onLoad={() => setLoading(false)}
        onError={() => setLoading(false)}
      />
    </div>
  );
}
