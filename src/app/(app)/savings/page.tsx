import BudgetRing from "@/components/BudgetRing";
import ChallengeBoard from "@/components/ChallengeBoard";
import { getChallenge, getPlan } from "@/db/queries";
import { POOL, POOL_TOTAL, dayNumber, expectedBy, monthExpected, streak } from "@/lib/challenge";
import { monthLabel, monthOf, shiftMonth, shortMonth, todayStr } from "@/lib/dates";
import { money, moneyWhole } from "@/lib/format";
import { startChallenge } from "../../actions";

export const dynamic = "force-dynamic";

const fmtDate = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function SavingsPage() {
  const today = todayStr();
  const ch = await getChallenge();

  if (!ch) {
    const nextJan = `${Number(today.slice(0, 4)) + (today.slice(5) === "01-01" ? 0 : 1)}-01-01`;
    return (
      <div className="space-y-5">
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Savings</h1>
        <section className="card mx-auto max-w-lg p-6 text-center">
          <p className="text-4xl">🐖</p>
          <h2 className="mt-3 text-lg font-semibold">The 365-day challenge</h2>
          <p className="mt-1 text-sm text-ink-2">
            Every number from 1 to 365 is an amount to save, and each can be saved once. Finish the whole board and you&apos;ll have saved {moneyWhole(POOL_TOTAL)}.
          </p>
          <form action={startChallenge} className="mt-5 space-y-3 text-left">
            <label className="block text-xs font-medium text-ink-2">
              Day 1 is
              <input name="startDate" type="date" required defaultValue={nextJan} className="input mt-1" />
            </label>
            <label className="block text-xs font-medium text-ink-2">
              Amount per number
              <input name="unit" type="number" min="0.01" step="0.01" defaultValue="1" className="input no-spin mt-1" />
            </label>
            <button className="btn w-full !py-3">Start the challenge</button>
          </form>
        </section>
      </div>
    );
  }

  const unit = ch.unit;
  const deposits = Object.fromEntries(ch.deposits.map((d) => [d.number, { savedOn: d.savedOn, destination: d.destination }]));
  const savedUnits = ch.deposits.reduce((s, d) => s + d.number, 0);
  const saved = savedUnits * unit;
  const total = POOL_TOTAL * unit;
  const todayN = dayNumber(ch.startDate, today);
  const started = todayN >= 1;
  const finished = todayN > POOL;
  const expected = expectedBy(todayN) * unit;
  const diff = saved - expected;
  const pct = (saved / total) * 100;
  const run = streak(ch.deposits.map((d) => d.savedOn), today);

  // Months of the challenge year, saved vs asked
  const first = monthOf(ch.startDate);
  const months = Array.from({ length: 13 }, (_, i) => shiftMonth(first, i)).filter((ym) => monthExpected(ch.startDate, ym) > 0);
  const bars = months.map((ym) => ({
    ym,
    expected: monthExpected(ch.startDate, ym) * unit,
    saved: ch.deposits.filter((d) => d.savedOn.startsWith(ym)).reduce((s, d) => s + d.number * unit, 0),
  }));
  const maxBar = Math.max(1, ...bars.map((b) => Math.max(b.expected, b.saved)));

  const milestones = [0.15, 0.4, 0.75, 1].map((f) => Math.round(total * f));

  // Destinations to suggest: this month's plan savings lines + ones used before
  const plan = await getPlan(monthOf(today));
  const destinations = [...new Set([...plan.saving.map((l) => l.label), ...ch.deposits.map((d) => d.destination).filter(Boolean)])].slice(0, 8);
  const monthAsk = bars.find((b) => b.ym === monthOf(today));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Savings</h1>
        <p className="text-sm text-ink-2">{ch.name} · day 1 is {fmtDate(ch.startDate)}</p>
      </div>

      <section className="hero p-5 md:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white/70">Saved so far</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight md:text-5xl">{money(saved)}</p>
            <p className="mt-2 text-sm text-white/80">of {moneyWhole(total)} · {ch.deposits.length} of {POOL} numbers</p>
          </div>
          <BudgetRing pct={pct} over={false} label="saved" />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
          {[
            started && !finished ? ["Today's number", String(todayN), moneyWhole(todayN * unit)] : ["Status", finished ? "Finished" : "Not started", finished ? "year complete" : `starts ${fmtDate(ch.startDate)}`],
            ["Schedule", !started ? "—" : diff >= 0 ? `+${moneyWhole(diff)}` : `−${moneyWhole(-diff)}`, !started ? "" : diff >= 0 ? "ahead of schedule" : "behind schedule"],
            ["Streak", `${run} day${run === 1 ? "" : "s"}`, "saved in a row"],
            ["Left to save", moneyWhole(total - saved), `${POOL - ch.deposits.length} numbers`],
          ].map(([label, value, sub]) => (
            <div key={label} className="rounded-2xl bg-white/12 px-3 py-2.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-white/60">{label}</p>
              <p className="mt-0.5 text-base font-semibold md:text-lg">{value}</p>
              <p className="text-[11px] text-white/60">{sub}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {milestones.map((m) => (
            <span key={m} className={`rounded-full px-2.5 py-1 font-medium ${saved >= m ? "bg-white text-[#0a352d]" : "bg-white/12 text-white/70"}`}>
              {saved >= m ? "✓ " : ""}{moneyWhole(m)}
            </span>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <ChallengeBoard
          unit={unit}
          today={today}
          todayNumber={todayN}
          deposits={deposits}
          destinations={destinations}
          behind={diff < 0 ? -diff : 0}
          locale={process.env.APP_LOCALE ?? "en-IN"}
          currency={process.env.APP_CURRENCY ?? "INR"}
        />
      </section>

      <section className="card p-5">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-semibold">Month by month</h2>
          {monthAsk && <span className="text-xs text-ink-2">{monthLabel(monthAsk.ym)} asks {moneyWhole(monthAsk.expected)} · counted in your Plan&apos;s Savings</span>}
        </div>
        <div className="relative h-40">
          <div className="absolute inset-0 flex border-b border-line">
            {bars.map((b, i) => (
              <div key={b.ym} className="group relative flex h-full flex-1 items-end justify-center px-[3px]">
                <span className="absolute bottom-0 w-full max-w-6 rounded-t-[4px] bg-surface-2 ring-1 ring-line" style={{ height: `${(b.expected / maxBar) * 100}%` }} />
                <span className="relative w-full max-w-6 rounded-t-[4px] bg-brand" style={{ height: b.saved ? `max(3px, ${(b.saved / maxBar) * 100}%)` : 0 }} />
                <span
                  className={`pointer-events-none absolute bottom-full z-20 mb-1 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-bg opacity-0 shadow-lg transition-opacity group-hover:opacity-100 ${
                    i < 2 ? "left-0" : i > bars.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2"
                  }`}
                >
                  <b>{moneyWhole(b.saved)}</b> of {moneyWhole(b.expected)} · {monthLabel(b.ym)}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1.5 flex text-[11px] text-ink-2">
          {bars.map((b) => <span key={b.ym} className="flex-1 text-center">{shortMonth(b.ym)}</span>)}
        </div>
        <p className="mt-3 flex gap-4 text-[11px] text-ink-2">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand" /> Saved</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-surface-2 ring-1 ring-line" /> Asked this month</span>
        </p>
      </section>

      <details className="card p-5 text-sm">
        <summary className="cursor-pointer font-medium">Challenge settings</summary>
        <form action={startChallenge} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="block text-xs font-medium text-ink-2">
            Day 1 is
            <input name="startDate" type="date" required defaultValue={ch.startDate} className="input mt-1 !w-auto" />
          </label>
          <label className="block text-xs font-medium text-ink-2">
            Amount per number
            <input name="unit" type="number" min="0.01" step="0.01" defaultValue={ch.unit} className="input no-spin mt-1 !w-32" />
          </label>
          <button className="btn">Save</button>
        </form>
        <p className="mt-2 text-xs text-ink-2">Numbers you&apos;ve already saved are kept. Changing the amount per number changes what they are worth.</p>
      </details>
    </div>
  );
}
