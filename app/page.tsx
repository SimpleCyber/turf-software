"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Clock,
  Home as HomeIcon,
  Loader2,
  LogIn,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import type { Booking, TurfSummaryCard } from "./types";
import { DEFAULT_TURF_IMAGE, PLATFORM_NAME } from "./constants";
import BottomNav from "@/components/user/BottomNav";
import HomeView from "@/components/user/HomeView";
import HistoryView from "@/components/user/HistoryView";
import ProfileView from "@/components/ProfileView";
import LoginModal from "@/components/LoginModal";
import ReviewModal from "@/components/ReviewModal";
import { useAuth } from "@/contexts/AuthContext";
import { useRecentTurfs } from "@/hooks/useRecentTurfs";
import { getPublishedTurfs } from "@/services/turfService";
import { getUserBookings } from "@/services/bookingService";
import type { PublicTurfProjection, SerializedBooking } from "@/types/firebase";

function toTurfSummaryCard(turf: PublicTurfProjection): TurfSummaryCard | null {
  if (turf.status !== "published") return null;
  return {
    turfId: turf.id,
    slug: turf.slug,
    name: turf.name,
    city: turf.location?.city || "",
    sports: turf.availableSports || [],
    coverImage: turf.images?.[0] || DEFAULT_TURF_IMAGE,
    minPrice: turf.minPrice ?? 0,
    status: turf.status,
  };
}

function serializeBookingForHistory(item: SerializedBooking): Booking {
  const startDate = new Date(item.startTime);
  const endDate = new Date(item.endTime);
  const startHour = startDate.getHours() + startDate.getMinutes() / 60;
  const rawEndHour = endDate.getHours() + endDate.getMinutes() / 60;
  const endHour =
    rawEndHour === 0 && item.endTime > item.startTime ? 24 : rawEndHour;

  return {
    id: item.id,
    turfId: item.turfId,
    turfName: item.turfName,
    turfSlug: item.turfSlug,
    userId: item.userId,
    userName: item.userName,
    userPhone: item.userPhone,
    sport: item.sport,
    startTime: startHour,
    endTime: endHour,
    startTimestamp: item.startTime,
    endTimestamp: item.endTime,
    amount: item.totalAmount,
    courtId: item.courtId,
    date: item.date,
    status: item.status,
    totalAmount: item.totalAmount,
    reservationFee: item.reservationFee,
    remainingAmount: item.remainingAmount,
    isRemainingPaid: item.isRemainingPaid,
    paymentScreenshotUrl: item.paymentScreenshotUrl,
    paymentStatus: item.paymentStatus,
    rejectionReason: item.rejectionReason,
    isAdminBooking: item.isAdminBooking,
  };
}

/**
 * Multi-tenant TurfFlow home page (`/`).
 * Displays Recently Visited Turfs (`useRecentTurfs`), search-filtered Published Turfs
 * (`GET /api/turfs`), cross-turf player booking history (`GET /api/users/me/bookings`),
 * and profile management.
 */
export default function HomePage() {
  const router = useRouter();
  const {
    user,
    loading: authLoading,
    isSuperAdmin,
    isNewUser,
    adminTurfs,
    clearNewUserFlag,
  } = useAuth();
  const [view, setView] = useState<"home" | "history" | "profile">("home");
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  // Directly open the Super Admin portal when signed in with a configured SUPER_ADMIN_EMAILS account
  useEffect(() => {
    if (!authLoading && user && isSuperAdmin) {
      router.replace("/super-admin");
    }
  }, [authLoading, user, isSuperAdmin, router]);

  // Recently Visited Turfs (up to 8, reconciled against live published status)
  const { recentTurfs, loading: recentLoading } = useRecentTurfs();

  // Published Turfs discovery (cursor-paginated, limit 12)
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [publishedTurfs, setPublishedTurfs] = useState<TurfSummaryCard[]>([]);
  const [publishedCursor, setPublishedCursor] = useState<string | null>(null);
  const [publishedLoading, setPublishedLoading] = useState(true);
  const [loadingMoreTurfs, setLoadingMoreTurfs] = useState(false);
  const [publishedError, setPublishedError] = useState<string | null>(null);

  // Player booking history across all turfs
  const [historyBookings, setHistoryBookings] = useState<Booking[]>([]);
  const [historyCursor, setHistoryCursor] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyLoadingMore, setHistoryLoadingMore] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [reviewingBooking, setReviewingBooking] = useState<Booking | null>(
    null,
  );

  // Debounce search input before hitting `/api/turfs`
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadPublishedTurfs = useCallback(
    async (opts: { cursor?: string | null; append?: boolean } = {}) => {
      const append = Boolean(opts.append);
      if (append) {
        setLoadingMoreTurfs(true);
      } else {
        setPublishedLoading(true);
      }
      setPublishedError(null);

      try {
        const res = await getPublishedTurfs({
          limit: 12,
          cursor: opts.cursor ?? null,
          q: debouncedQuery || null,
        });
        const cards = (res.turfs || [])
          .map(toTurfSummaryCard)
          .filter((item): item is TurfSummaryCard => item !== null);

        setPublishedTurfs((prev) => (append ? [...prev, ...cards] : cards));
        setPublishedCursor(res.nextCursor ?? null);
      } catch (err) {
        setPublishedError(
          err instanceof Error
            ? err.message
            : "Failed to load published turfs.",
        );
      } finally {
        setPublishedLoading(false);
        setLoadingMoreTurfs(false);
      }
    },
    [debouncedQuery],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          return loadPublishedTurfs({ append: false });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [loadPublishedTurfs]);

  const loadUserHistory = useCallback(
    async (opts: { cursor?: string | null; append?: boolean } = {}) => {
      if (!user) {
        setHistoryBookings([]);
        setHistoryCursor(null);
        setHistoryLoading(false);
        return;
      }

      const append = Boolean(opts.append);
      if (append) {
        setHistoryLoadingMore(true);
      } else {
        setHistoryLoading(true);
      }
      setHistoryError(null);

      try {
        const res = await getUserBookings({
          limit: 25,
          cursor: opts.cursor ?? null,
        });
        const items = (res.bookings || []).map(serializeBookingForHistory);
        setHistoryBookings((prev) => (append ? [...prev, ...items] : items));
        setHistoryCursor(res.nextCursor ?? null);
      } catch (err) {
        setHistoryError(
          err instanceof Error ? err.message : "Failed to load booking history.",
        );
      } finally {
        setHistoryLoading(false);
        setHistoryLoadingMore(false);
      }
    },
    [user],
  );

  useEffect(() => {
    if (view !== "history" || !user) return;
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          return loadUserHistory({ append: false });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [view, user, loadUserHistory]);

  if (!authLoading && user && isSuperAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] dark:bg-zinc-950">
        <Loader2 className="w-8 h-8 text-lime-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 font-sans text-zinc-900 dark:text-white">
      {/* Semantic Top Header & Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setView("home")}
            className="min-h-[44px] flex items-center gap-2.5 text-left rounded-xl px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <span className="w-9 h-9 rounded-xl bg-[#d9f99d] text-zinc-950 flex items-center justify-center font-black text-base shadow-sm">
              T
            </span>
            <span className="font-black text-lg tracking-tight">
              {PLATFORM_NAME}
            </span>
          </button>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1.5 sm:gap-2"
          >
            <button
              type="button"
              onClick={() => setView("home")}
              aria-current={view === "home" ? "page" : undefined}
              className={`hidden md:inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                view === "home"
                  ? "bg-[#1e293b] text-lime-400"
                  : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <HomeIcon className="w-4 h-4" aria-hidden="true" />
              <span>Home</span>
            </button>

            <button
              type="button"
              onClick={() => setView("history")}
              aria-current={view === "history" ? "page" : undefined}
              className={`hidden md:inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                view === "history"
                  ? "bg-[#1e293b] text-lime-400"
                  : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span>My Bookings</span>
            </button>

            {adminTurfs.length > 0 && (
              <Link
                href="/admin"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-black text-zinc-900 dark:text-white hover:border-lime-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 whitespace-nowrap"
              >
                <Building2 className="w-4 h-4" aria-hidden="true" />
                <span>Admin</span>
              </Link>
            )}

            {isSuperAdmin && (
              <Link
                href="/super-admin"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-black text-zinc-900 dark:text-white hover:border-lime-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Inspector</span>
              </Link>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => setView("profile")}
                aria-label="Open Profile"
                aria-current={view === "profile" ? "page" : undefined}
                className={`hidden md:inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                  view === "profile"
                    ? "bg-[#1e293b] text-lime-400"
                    : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                <UserIcon className="w-4 h-4" aria-hidden="true" />
                <span>Profile</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsLoginModalOpen(true)}
                className="hidden md:inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-black text-zinc-900 dark:text-white hover:border-lime-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
          </nav>
        </div>
      </header>

      <main>
        {view === "home" && (
          <HomeView
            recentTurfs={recentTurfs}
            recentLoading={recentLoading}
            publishedTurfs={publishedTurfs}
            publishedLoading={publishedLoading}
            loadingMore={loadingMoreTurfs}
            hasMore={Boolean(publishedCursor)}
            publishedError={publishedError}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onLoadMore={() =>
              void loadPublishedTurfs({
                cursor: publishedCursor,
                append: true,
              })
            }
            onRetryPublished={() => void loadPublishedTurfs({ append: false })}
          />
        )}

        {view === "history" && (
          <HistoryView
            bookings={historyBookings}
            isSignedIn={Boolean(user)}
            loading={historyLoading}
            loadingMore={historyLoadingMore}
            hasMore={Boolean(historyCursor)}
            error={historyError}
            onBookingClick={(booking) => setReviewingBooking(booking)}
            onLoadMore={() =>
              void loadUserHistory({ cursor: historyCursor, append: true })
            }
            onRequestSignIn={() => setIsLoginModalOpen(true)}
          />
        )}

        {view === "profile" && <ProfileView />}
      </main>

      <BottomNav view={view} setView={setView} />

      {reviewingBooking && (
        <ReviewModal
          booking={reviewingBooking}
          turfId={reviewingBooking.turfId}
          turfName={reviewingBooking.turfName}
          isAdmin={false}
          onClose={() => setReviewingBooking(null)}
          onUpdate={() => setReviewingBooking(null)}
        />
      )}

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />

      {user && isNewUser && !isSuperAdmin && adminTurfs.length === 0 && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-md z-[110] flex items-center justify-center p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-user-choice-title"
            className="bg-white dark:bg-zinc-950 w-full max-w-sm rounded-[32px] p-6 sm:p-7 shadow-2xl border border-zinc-200 dark:border-zinc-800 space-y-5"
          >
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-lime-600 dark:text-lime-400">
                Welcome
              </p>
              <h2
                id="new-user-choice-title"
                className="text-2xl font-black text-zinc-900 dark:text-white mt-0.5"
              >
                How would you like to continue?
              </h2>
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mt-1">
                Choose whether you want to register your own turf or book slots
                as a player.
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  clearNewUserFlag();
                  router.push("/onboarding");
                }}
                className="w-full p-4 rounded-2xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 flex items-center gap-3.5 text-left transition-all active:scale-[0.98] shadow-sm"
              >
                <div className="w-11 h-11 rounded-xl bg-white/80 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5 text-zinc-950" />
                </div>
                <div>
                  <p className="text-sm font-black">Turf Registration</p>
                  <p className="text-[11px] font-bold text-zinc-700">
                    Set up your venue, courts &amp; QR code
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => clearNewUserFlag()}
                className="w-full p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 flex items-center gap-3.5 text-left transition-all active:scale-[0.98]"
              >
                <div className="w-11 h-11 rounded-xl bg-white dark:bg-zinc-800 flex items-center justify-center shrink-0">
                  <UserIcon className="w-5 h-5 text-zinc-700 dark:text-zinc-200" />
                </div>
                <div>
                  <p className="text-sm font-black">User</p>
                  <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                    Browse turfs &amp; book slots
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
