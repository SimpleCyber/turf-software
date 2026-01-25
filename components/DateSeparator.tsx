"use client";

type DateSeparatorProps = {
  date: string;
};

export default function DateSeparator({ date }: DateSeparatorProps) {
  const formatDateHeader = (dateStr: string) => {
    const d = new Date(dateStr);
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
    <div className="flex items-center gap-4 mb-6">
      <h3 className="text-[11px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-[0.2em] whitespace-nowrap">
        {formatDateHeader(date)}
      </h3>
      <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}
