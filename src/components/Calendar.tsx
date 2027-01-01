import Link from "next/link";
import { daysInMonth, firstWeekdayOffset } from "@/lib/dates";
import { moneyCompact } from "@/lib/format";

export default function Calendar({
  month,
  totals,
  selected,
  today,
  budget,
}: {
  month: string;
  totals: Record<string, number>;
  selected: string;
  today: string;
  budget: number | null;
}) {
  const days = daysInMonth(month);
  const offset = firstWeekdayOffset(month);
  const max = Math.max(0, ...Object.values(totals));
  // Heat is relative to a day's budget share when a budget exists, else to the busiest day
  const scale = budget ? Math.max(budget / days, 1) * 2 : max;
  const cells: (string | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];

  return (
    <div>
      <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wide text-ink-2">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((day, i) => {
          if (!day) return <div key={i} />;
          const total = totals[day] ?? 0;
          const heat = scale ? Math.min(total / scale, 1) : 0;
          const isSel = day === selected;
          const isToday = day === today;
          return (
            <Link
              key={day}
              href={`/?m=${month}&d=${day}`}
              scroll={false}
              aria-label={`${day}: ${total}`}
              aria-current={isSel ? "date" : undefined}
              className={`flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition hover:brightness-95 ${
                day > today ? "text-ink-2/50" : ""
              }`}
              style={{
                background: total
                  ? `color-mix(in oklab, var(--brand) ${Math.round(10 + heat * 50)}%, var(--surface))`
                  : "var(--surface-2)",
                boxShadow: isSel ? "0 0 0 2px var(--brand)" : isToday ? "inset 0 0 0 1.5px var(--ink-2)" : "none",
              }}
            >
              <span className={isSel || isToday ? "font-bold" : "font-medium"}>{Number(day.slice(8))}</span>
              <span className="h-3 text-[9px] leading-3 text-ink-2">{total > 0 ? moneyCompact(total) : ""}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
