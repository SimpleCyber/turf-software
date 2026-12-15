import type { Booking } from "@/app/types";

export interface WhatsAppTurfContext {
  turfName?: string;
  turfPhone?: string;
  courtName?: string;
}

/**
 * Formats a fractional hour (`0..24`, e.g. `17.5`) into 12-hour `h:mm AM/PM`.
 */
export function formatTime(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.round((normalized - h) * 60);
  const ampm = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 || 12;
  const displayM = m.toString().padStart(2, "0");
  return `${displayH}:${displayM} ${ampm}`;
}

/**
 * Generates an `api.whatsapp.com` deep link for a 10-digit Indian or E.164 phone number.
 */
export function generateWhatsAppLink(phone: string, message: string): string {
  let cleanPhone = phone.replace(/\D/g, "");
  if (cleanPhone.length === 10) {
    cleanPhone = `91${cleanPhone}`;
  }
  return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;
}

function capitalize(s: string): string {
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

/**
 * Builds the player-to-turf WhatsApp booking request message using the tenant's dynamic turf name.
 */
export function getAdminRequestMessage(
  booking: Booking,
  context: WhatsAppTurfContext = {},
): string {
  const turfLabel =
    context.turfName?.trim() || booking.turfName?.trim() || "Turf";
  const courtLabel = context.courtName?.trim() || booking.courtId || "";
  const timeRange = `${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`;

  return `Hi ${turfLabel} 👋

I’ve requested a booking:
Sport: ${capitalize(String(booking.sport))}
${courtLabel ? `Court: ${courtLabel}\n` : ""}Date: ${booking.date}
Time: ${timeRange}
Name: ${booking.userName || "Player"}
Phone: ${booking.userPhone || "N/A"}

Payment done. Please confirm.`;
}

/**
 * Builds the turf-admin-to-player WhatsApp confirmation/rejection message using the dynamic turf name.
 */
export function getUserNotificationMessage(
  booking: Booking,
  isConfirmed: boolean,
  context: WhatsAppTurfContext = {},
): string {
  const turfLabel =
    context.turfName?.trim() || booking.turfName?.trim() || "Turf";
  const timeRange = `${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`;
  const sportEmoji = String(booking.sport).toUpperCase().includes("BADMINTON")
    ? "🏸"
    : "⚽";
  const statusEmoji = isConfirmed ? "CONFIRMED ✅" : "REJECTED ❌";
  const arrivalTime = formatTime(booking.startTime + 10 / 60);

  return `Hi ${booking.userName || "there"} 👋

Your slot for ${capitalize(String(booking.sport))} ${sportEmoji}
🕕 ${timeRange}
📍 ${turfLabel}

is ${statusEmoji}

${isConfirmed ? `Please arrive by ${arrivalTime}.\n` : ""}– ${turfLabel}`;
}
