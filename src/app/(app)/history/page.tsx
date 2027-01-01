import Link from "next/link";
import { Icon } from "@/components/Icons";
import { getMonthlyTotals } from "@/db/queries";
import { monthLabel, monthOf, shiftMonth, shortMonth, todayStr } from "@/lib/dates";
import { money, moneyCompact, moneyWhole } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function History() {
  const months = await getMonthlyTotals(); // newest first
  const byMonth = new Map(months.map((m) => [m.month, m]));
  const grand = months.reduce((s, m) => s + m.total, 0);
  const best = months.reduce<(typeof months)[number] | null>((b, m) => (!b || m.total > b.total ? m : b), null);
  const lowest = months.length > 1 ? months.reduce((b, m) => (m.total < b.total ? m : b)) : null;

  // Last 12 calendar months, zero-filled, oldest -> newest
  const latest = months[0]?.month ?? monthOf(todayStr());
  const series = Array.from({ length: 12 }, (_, i) => {
    const ym = shiftMonth(latest, i - 11);
    return { month: ym, total: byMonth.get(ym)?.total ?? 0 };
  });
  const max = Math.max(1, ...series.map((s) => s.total));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">History</h1>
          <p className="text-sm text-ink-2">Every month you&apos;ve tracked, in one place.</p>
        </div>
        <a href="/export" className="btn-ghost">
          <Icon name="download" size={16} /> Export CSV
        </a>
      </div>

      {months.length === 0 ? (
        <div className="card px-6 py-14 text-center">
          <p className="text-4xl">📒</p>
          <p className="mt-3 font-semibold">Nothing recorded yet</p>
          <p className="mt-1 text-sm text-ink-2">Add your first expense on the Today page and it will show up here.</p>
          <Link href="/" className="btn mt-5">Go to Today</Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Total tracked", moneyWhole(grand), `${months.length} month${months.length > 1 ? "s" : ""}`],
              ["Monthly average", moneyWhole(grand / months.length), "across all months"],
              ["Highest month", best ? moneyWhole(best.total) : "—", best ? monthLabel(best.month) : ""],
              ["Lowest month", lowest ? moneyWhole(lowest.total) : "—", lowest ? monthLabel(lowest.month) : "Need 2+ months"],
            ].map(([label, value, sub]) => (
              <div key={label} className="card p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-2">{label}</p>
                <p className="mt-1.5 text-xl font-semibold tracking-tight md:text-2xl">{value}</p>
                <p className="mt-0.5 truncate text-xs text-ink-2">{sub}</p>
              </div>
            ))}
          </div>

          <section className="card p-5">
            <h2 className="mb-4 font-semibold">Last 12 months</h2>
            <div className="relative h-44">
              <div className="absolute inset-0 flex border-b border-line">
                {series.map((s, i) => (
                  <Link
                    key={s.month}
                    href={`/?m=${s.month}`}
                    aria-label={`${monthLabel(s.month)}: ${moneyWhole(s.total)}`}
                    className="group relative flex h-full flex-1 items-end justify-center px-[3px]"
                  >
                    <span
                      className="block w-full max-w-6 rounded-t-[4px] bg-brand transition-opacity group-hover:opacity-100"
                      style={{
                        height: s.total ? `max(3px, ${(s.total / max) * 100}%)` : "0",
                        opacity: i === 11 ? 1 : 0.45,
                      }}
                    />
                    {!s.total && <span className="absolute bottom-0 h-[3px] w-full max-w-6 rounded-t-[2px] bg-line" />}
                    <span
                      className={`pointer-events-none absolute bottom-full z-20 mb-1 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-bg opacity-0 shadow-lg transition-opacity group-hover:opacity-100 ${
                        i < 2 ? "left-0" : i > 9 ? "right-0" : "left-1/2 -translate-x-1/2"
                      }`}
                    >
                      <b>{moneyWhole(s.total)}</b> · {monthLabel(s.month)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
            <div className="mt-1.5 flex text-[11px] text-ink-2">
              {series.map((s) => (
                <span key={s.month} className="flex-1 text-center">{shortMonth(s.month)}</span>
              ))}
            </div>
          </section>

          <ul className="grid gap-3 md:grid-cols-2">
            {months.map((m, i) => {
              const prev = months[i + 1];
              const delta = prev ? ((m.total - prev.total) / prev.total) * 100 : null;
              return (
                <li key={m.month}>
                  <Link href={`/?m=${m.month}`} className="card block p-4 transition hover:-translate-y-0.5 hover:border-brand/40">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{monthLabel(m.month)}</p>
                        <p className="text-xs text-ink-2">
                          {m.count} entries · {m.days} active day{m.days > 1 ? "s" : ""}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-semibold tracking-tight">{money(m.total)}</p>
                        {delta !== null && (
                          <p className="inline-flex items-center gap-0.5 text-xs font-medium text-ink-2">
                            <Icon name={delta >= 0 ? "up" : "down"} size={13} />
                            {Math.abs(Math.round(delta))}% vs {shortMonth(prev!.month)}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${(m.total / max) * 100}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-ink-2">{moneyCompact(m.total / m.days)} per active day</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
