import { Booking } from "@/app/types";

export function formatTime(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  const ampm = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 || 12;
  const displayM = m.toString().padStart(2, "0");
  return `${displayH}:${displayM} ${ampm}`;
}

export function generateWhatsAppLink(phone: string, message: string): string {
  // Clean phone number (remove non-digits, add country code if missing)
  let cleanPhone = phone.replace(/\D/g, "");
  if (cleanPhone.length === 10) {
    cleanPhone = `91${cleanPhone}`;
  }
  // Using api.whatsapp.com instead of wa.me as it often has better compatibility
  // with complex encoded strings (like emojis) across different OS/Apps
  return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

export function getAdminRequestMessage(booking: Booking): string {
  const timeRange = `${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`;
  return `Hi 👋

I’ve requested a booking:
Sport: ${capitalize(booking.sport)}
${booking.court ? `Court: ${booking.court}` : ""}
Time: ${timeRange}
Name: ${booking.userName || "User"}
Phone: ${booking.userPhone || "N/A"}

Payment done. Please confirm.`;
}

export function getUserNotificationMessage(
  booking: Booking,
  isConfirmed: boolean,
): string {
  const timeRange = `${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`;
  const sportEmoji = booking.sport.toUpperCase().includes("BADMINTON")
    ? "🏸"
    : "⚽";
  const statusEmoji = isConfirmed ? "CONFIRMED ✅" : "REJECTED ❌";

  // Arrival time is 10 mins after start if we assume start is arrival,
  // but the user said "arrive by 6:10 PM" for a 6:00 slot.
  // Actually usually you arrive early, but I'll follow the user's "arrive by 6:10 PM" logic
  // which might mean "arrive shortly after or exactly by".
  // Actually "arrive by 6:10" for a 6pm start is strange, maybe they meant "be there at least 10 mins early"?
  // User example: "6:00 – 7:00 PM ... Please arrive by 6:10 PM."
  // I'll just add 10 mins to start time as requested.
  const arrivalTime = formatTime(booking.startTime + 10 / 60);

  return `Hi ${booking.userName || "there"} 👋

Your slot for ${capitalize(booking.sport)} ${sportEmoji}
🕕{ ${timeRange} }
📍 Satav Turf

is ${statusEmoji}

${isConfirmed ? `Please arrive by ${arrivalTime}.\n` : ""}– Satav Turf`;
}
