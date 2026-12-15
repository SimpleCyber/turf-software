"use client";

import Link from "next/link";
import {
  Building2,
  ExternalLink,
  MessageCircle,
  Phone,
  X,
} from "lucide-react";
import type { SuperAdminTurfSummary } from "@/types/firebase";

interface TurfInspectorModalProps {
  turf: SuperAdminTurfSummary;
  onClose: () => void;
}

function formatDate(ms: number | null | undefined): string {
  if (!ms) return "—";
  try {
    return new Date(ms).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function TurfInspectorModal({
  turf,
  onClose,
}: TurfInspectorModalProps) {
  const cleanPhone = (turf.ownerPhone ?? "").replace(/\D/g, "");
  const waHref = cleanPhone
    ? `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}`
    : null;

  const nowMs = Date.now();
  const trialDaysLeft =
    turf.trialEndsAt && turf.trialEndsAt > nowMs
      ? Math.ceil((turf.trialEndsAt - nowMs) / (1000 * 60 * 60 * 24))
      : 0;

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-md z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="turf-inspector-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-zinc-950 w-full max-w-lg rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 max-h-[90vh] overflow-y-auto no-scrollbar space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#d9f99d] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-zinc-950" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="turf-inspector-title"
                className="text-lg font-black text-zinc-900 dark:text-white truncate"
              >
                {turf.name}
              </h2>
              <Link
                href={`/t/${turf.slug}`}
                className="text-xs font-mono font-bold text-lime-700 dark:text-lime-400 inline-flex items-center gap-1 hover:underline"
              >
                <span>/t/{turf.slug}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close turf inspector"
            className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Private Owner & Contact */}
        <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <p className="text-[11px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Private Owner Details
          </p>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                {turf.ownerEmail || "—"}
              </p>
              <p className="text-xs font-mono text-zinc-600 dark:text-zinc-300">
                {turf.ownerPhone || "No phone"}
              </p>
            </div>
            {cleanPhone && (
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`tel:${cleanPhone}`}
                  aria-label="Call turf owner"
                  className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 flex items-center justify-center border border-blue-200 dark:border-blue-800"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                </a>
                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp turf owner"
                    className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 flex items-center justify-center border border-emerald-200 dark:border-emerald-800"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Private Billing, Trial & UPI */}
        <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <p className="text-[11px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Trial, Subscription &amp; Payment Config
          </p>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                Subscription
              </dt>
              <dd className="font-black uppercase text-zinc-900 dark:text-white">
                {turf.subscriptionStatus}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                Free Trial
              </dt>
              <dd className="font-black text-zinc-900 dark:text-white">
                {trialDaysLeft > 0
                  ? `${trialDaysLeft}d left (${formatDate(turf.trialEndsAt)})`
                  : turf.trialEndsAt
                    ? `Ended ${formatDate(turf.trialEndsAt)}`
                    : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                UPI ID
              </dt>
              <dd className="font-mono font-bold text-zinc-900 dark:text-white truncate">
                {turf.upiId || "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                Advance Fee
              </dt>
              <dd className="font-black text-zinc-900 dark:text-white">
                ₹{turf.advancePaymentAmount ?? 0}
              </dd>
            </div>
            {turf.dodoSubscriptionId && (
              <div className="col-span-2">
                <dt className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                  Dodo Subscription ID
                </dt>
                <dd className="font-mono text-[11px] text-zinc-700 dark:text-zinc-300 truncate">
                  {turf.dodoSubscriptionId}
                </dd>
              </div>
            )}
            {turf.dodoCustomerId && (
              <div className="col-span-2">
                <dt className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                  Dodo Customer ID
                </dt>
                <dd className="font-mono text-[11px] text-zinc-700 dark:text-zinc-300 truncate">
                  {turf.dodoCustomerId}
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Venue & Operations */}
        <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <p className="text-[11px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Venue &amp; Configuration
          </p>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="col-span-2">
              <dt className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                Address
              </dt>
              <dd className="font-bold text-zinc-900 dark:text-white">
                {[turf.address, turf.city, turf.state]
                  .filter(Boolean)
                  .join(", ") || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                Courts
              </dt>
              <dd className="font-black text-zinc-900 dark:text-white">
                {turf.courtCount}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                Created
              </dt>
              <dd className="font-bold text-zinc-900 dark:text-white">
                {formatDate(turf.createdAt)}
              </dd>
            </div>
          </dl>
          {turf.availableSports && turf.availableSports.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {turf.availableSports.map((sport) => (
                <span
                  key={sport}
                  className="px-2 py-0.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[10px] font-black uppercase text-zinc-700 dark:text-zinc-200"
                >
                  {sport}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
