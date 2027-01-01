import Link from "next/link";
import { daysInMonth } from "@/lib/dates";
import { moneyCompact, moneyWhole } from "@/lib/format";

/** One thin column per day, a dashed average line, and CSS-only hover tooltips. */
export default function DailyBars({
  month,
  totals,
  selected,
  today,
  avg,
}: {
  month: string;
  totals: Record<string, number>;
  selected: string;
  today: string;
  avg: number;
}) {
  const days = daysInMonth(month);
  const max = Math.max(1, avg, ...Object.values(totals));
  const ticks = [1, 8, 15, 22, days];

  return (
    <div>
      <div className="relative h-36">
        {avg > 0 && (
          <div className="pointer-events-none absolute inset-x-0 z-0" style={{ bottom: `${(avg / max) * 100}%` }}>
            <div className="border-t-[1.5px] border-dashed border-ink-2/60" />
            <span className="absolute right-0 -top-5 rounded bg-surface px-1 text-[11px] font-medium text-ink-2">
              avg {moneyCompact(avg)}
            </span>
          </div>
        )}
        <div className="absolute inset-0 z-10 flex border-b border-line">
          {Array.from({ length: days }, (_, i) => {
            const day = `${month}-${String(i + 1).padStart(2, "0")}`;
            const total = totals[day] ?? 0;
            const future = day > today;
            const isSel = day === selected;
            const align = i < 4 ? "left-0" : i > days - 5 ? "right-0" : "left-1/2 -translate-x-1/2";
            return (
              <Link
                key={day}
                href={`/?m=${month}&d=${day}`}
                scroll={false}
                aria-label={`${day}: ${moneyWhole(total)}`}
                className="group relative flex h-full flex-1 items-end justify-center px-[1px]"
              >
                <span
                  className="block w-full max-w-6 rounded-t-[4px] transition-opacity"
                  style={{
                    height: total ? `max(3px, ${(total / max) * 100}%)` : "0",
                    background: "var(--brand)",
                    opacity: isSel ? 1 : future ? 0.2 : 0.42,
                  }}
                />
                {!total && (
                  <span className={`absolute bottom-0 h-[3px] w-full max-w-6 rounded-t-[2px] ${isSel ? "bg-brand" : "bg-line"}`} />
                )}
                <span
                  className={`pointer-events-none absolute bottom-full z-20 mb-1 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-bg opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${align}`}
                >
                  <b>{moneyWhole(total)}</b> · {new Date(day + "T00:00:00Z").toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" })}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
      <div className="relative mt-1.5 h-4 text-[11px] text-ink-2">
        {ticks.map((t) => (
          <span key={t} className="absolute -translate-x-1/2" style={{ left: `${((t - 0.5) / days) * 100}%` }}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}
