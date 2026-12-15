"use client";

type DateSeparatorProps = {
  date: string;
};

/**
 * Accessible date group heading inside player booking history.
 */
export default function DateSeparator({ date }: DateSeparatorProps) {
  const formatDateHeader = (dateStr: string) => {
    const d = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return dateStr;
    const day = d.getDate();
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const month = monthNames[d.getMonth()];
    const year = d.getFullYear();
    const weekDays = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const weekDay = weekDays[d.getDay()];
    return `${day} ${month} ${year} (${weekDay})`;
  };

  return (
    <div className="flex items-center gap-4 mb-4">
      <h3 className="text-xs font-black text-zinc-700 dark:text-zinc-300 uppercase tracking-[0.16em] whitespace-nowrap">
        {formatDateHeader(date)}
      </h3>
      <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}
