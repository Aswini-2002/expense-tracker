import Link from "next/link";
import AddExpense from "@/components/AddExpense";
import AddIncome from "@/components/AddIncome";
import BudgetRing from "@/components/BudgetRing";
import Calendar from "@/components/Calendar";
import CategoryBreakdown, { type Slice } from "@/components/CategoryBreakdown";
import DailyBars from "@/components/DailyBars";
import DeleteButton from "@/components/DeleteButton";
import { Icon } from "@/components/Icons";
import { getBudget, getCardLedgers, getCards, getChallenge, getCategories, getMonthExpenses, getMonthIncome, getPlan } from "@/db/queries";
import { computeBilling } from "@/lib/billing";
import { POOL, dayNumber } from "@/lib/challenge";
import { dayLabel, daysInMonth, isDay, isMonth, monthLabel, monthOf, shiftDay, shiftMonth, todayStr } from "@/lib/dates";
import { currencySymbol, money, moneyWhole } from "@/lib/format";
import { deleteExpense, deleteIncome, saveTodayNumber, setBudget } from "../actions";

const MAX_SLICES = 6;

export default async function Home({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const today = todayStr();
  const dParam = typeof sp.d === "string" ? sp.d : undefined;
  const mParam = typeof sp.m === "string" ? sp.m : undefined;

  const month = isMonth(mParam) ? mParam : isDay(dParam) ? monthOf(dParam) : monthOf(today);
  const isCurrent = month === monthOf(today);
  const selected = isDay(dParam) && monthOf(dParam) === month ? dParam : isCurrent ? today : `${month}-01`;

  const [cats, rows, manualBudget, plan, cards, ledgers, income, challenge] = await Promise.all([
    getCategories(),
    getMonthExpenses(month),
    getBudget(month),
    getPlan(month),
    getCards(),
    getCardLedgers(),
    getMonthIncome(month),
    getChallenge(),
  ]);
  const todayN = challenge ? dayNumber(challenge.startDate, today) : 0;
  const todayDone = challenge?.deposits.some((d) => d.number === todayN) ?? false;
  const cardById = new Map(cards.map((c) => [c.id, c]));
  // Per-card bills: total outstanding, and the most urgent unpaid bill across all cards
  let cardsLeft = 0;
  let urgent: { card: string; left: number; dueOn: string | null; days: number | null; overdue: boolean } | null = null;
  for (const c of cards) {
    const l = ledgers.get(c.id);
    const b = computeBilling(c, l?.charges ?? [], l?.payments ?? [], today);
    cardsLeft += Math.max(b.outstanding, 0);
    const nb = b.nextBill;
    if (nb && (!urgent || (nb.dueOn ?? "9999") < (urgent.dueOn ?? "9999"))) {
      urgent = { card: c.name, left: nb.left, dueOn: nb.dueOn, days: nb.daysToDue, overdue: nb.status === "overdue" };
    }
  }
  // With a salary plan, the limit is what's left after bills and savings; otherwise the manual budget
  const hasPlan = plan.hasPlan;
  const extra = income.total;
  const budget = hasPlan ? Math.max(plan.spendable + extra, 0) : manualBudget;
  const catById = new Map(cats.map((c) => [c.id, c]));

  const dayTotals: Record<string, number> = {};
  const catTotals = new Map<number | null, number>();
  let total = 0;
  for (const r of rows) {
    dayTotals[r.spentOn] = (dayTotals[r.spentOn] ?? 0) + r.amount;
    catTotals.set(r.categoryId, (catTotals.get(r.categoryId) ?? 0) + r.amount);
    total += r.amount;
  }
  const dayRows = rows.filter((r) => r.spentOn === selected);
  const dayTotal = dayTotals[selected] ?? 0;

  const days = daysInMonth(month);
  const elapsed = isCurrent ? Number(today.slice(8)) : month < monthOf(today) ? days : 0;
  const left = days - elapsed;
  const avg = elapsed ? total / elapsed : 0;
  const remaining = budget !== null ? budget - total : null;
  const used = budget ? (total / budget) * 100 : 0;
  const over = remaining !== null && remaining < 0;
  const safePerDay = remaining !== null && isCurrent && left > 0 && remaining > 0 ? remaining / left : null;

  // Category slices: top N, the rest folded into one grey "Everything else"
  const sorted = [...catTotals.entries()].sort((a, b) => b[1] - a[1]);
  const head = sorted.slice(0, MAX_SLICES);
  const tail = sorted.slice(MAX_SLICES);
  const slices: Slice[] = head.map(([id, amt]) => {
    const c = id ? catById.get(id) : undefined;
    return {
      key: String(id ?? "none"),
      name: c?.name ?? "Uncategorized",
      emoji: c?.emoji ?? "🧾",
      color: c?.color ?? "#8a8f98",
      amount: amt,
      amountLabel: moneyWhole(amt),
      percent: Math.round((amt / total) * 100),
    };
  });
  if (tail.length) {
    const amt = tail.reduce((s, [, v]) => s + v, 0);
    slices.push({ key: "rest", name: "Everything else", emoji: "➕", color: "#8a8f98", amount: amt, amountLabel: moneyWhole(amt), percent: Math.round((amt / total) * 100) });
  }

  const nextMonth = shiftMonth(month, 1);
  const canGoNext = nextMonth <= monthOf(today);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Link href={`/?m=${shiftMonth(month, -1)}`} aria-label="Previous month" className="grid h-9 w-9 place-items-center rounded-xl text-ink-2 hover:bg-surface">
            <Icon name="left" size={18} />
          </Link>
          <h1 className="min-w-36 text-center text-xl font-semibold tracking-tight md:text-2xl">{monthLabel(month)}</h1>
          {canGoNext ? (
            <Link href={`/?m=${nextMonth}`} aria-label="Next month" className="grid h-9 w-9 place-items-center rounded-xl text-ink-2 hover:bg-surface">
              <Icon name="right" size={18} />
            </Link>
          ) : (
            <span className="grid h-9 w-9 place-items-center text-ink-2 opacity-30"><Icon name="right" size={18} /></span>
          )}
        </div>
        {!isCurrent && (
          <Link href="/" className="btn-ghost">Jump to today</Link>
        )}
        <AddExpense
          categories={cats}
          day={selected > today ? today : selected}
          today={today}
          yesterday={shiftDay(today, -1)}
          symbol={currencySymbol}
          cards={cards}
        />
      </div>

      {/* Hero */}
      <section className="hero p-5 md:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            {hasPlan ? (
              <>
                <p className="text-sm font-medium text-white/70">{over ? "Over budget in" : "Left to spend in"} {monthLabel(month).split(" ")[0]}</p>
                <p className="mt-1 text-4xl font-semibold tracking-tight md:text-5xl">{over ? "−" : ""}{money(Math.abs(remaining!))}</p>
                <p className="mt-2 text-sm text-white/80">
                  Spent <b className="font-semibold text-white">{moneyWhole(total)}</b> of {moneyWhole(budget!)} spendable{extra > 0 && <> · includes {moneyWhole(extra)} received</>}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-white/70">Spent in {monthLabel(month).split(" ")[0]}</p>
                <p className="mt-1 text-4xl font-semibold tracking-tight md:text-5xl">{money(total)}</p>
                {budget !== null ? (
                  <p className="mt-2 text-sm text-white/80">
                    {over ? (
                      <span className="rounded-full bg-white/15 px-2.5 py-1 font-medium text-[#ffd0cb]">Over budget by {moneyWhole(-remaining!)}</span>
                    ) : (
                      <>
                        <b className="font-semibold text-white">{moneyWhole(remaining!)}</b> left of {moneyWhole(budget)}
                      </>
                    )}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-white/70">No budget set for this month</p>
                )}
              </>
            )}
          </div>
          {budget !== null && <BudgetRing pct={used} over={over} />}
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 md:gap-3">
          {[
            ["Avg / day", elapsed ? moneyWhole(avg) : "—"],
            [isCurrent ? "Safe / day" : "Days logged", isCurrent ? (safePerDay ? moneyWhole(safePerDay) : "—") : String(Object.keys(dayTotals).length)],
            [isCurrent ? "Days left" : "Entries", isCurrent ? String(left) : String(rows.length)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-white/12 px-3 py-2.5 backdrop-blur-sm">
              <p className="text-[11px] font-medium uppercase tracking-wide text-white/60">{label}</p>
              <p className="mt-0.5 text-base font-semibold md:text-lg">{value}</p>
            </div>
          ))}
        </div>

        {hasPlan && plan.totals.saving > 0 && (
          <Link href={`/plan?m=${month}`} className="mt-4 block rounded-2xl bg-white/12 px-4 py-3 transition hover:bg-white/18">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">🐖 Savings this month</span>
              <span className="text-white/80">
                <b className="font-semibold text-white">{moneyWhole(plan.totals.savingDone)}</b> of {moneyWhole(plan.totals.saving)} moved
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.min((plan.totals.savingDone / plan.totals.saving) * 100, 100)}%` }} />
            </div>
          </Link>
        )}

        {hasPlan ? (
          <Link href={`/plan?m=${month}`} className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium transition hover:bg-white/25">
            <Icon name="plan" size={14} /> View monthly plan
          </Link>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <Link href={`/plan?m=${month}`} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-semibold text-[#0a352d] transition hover:bg-white/90">
              <Icon name="plan" size={14} /> Plan your salary
            </Link>
            <details className="group">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 font-medium text-white transition hover:bg-white/25">
                <Icon name="pencil" size={14} /> {budget === null ? "Or set a simple budget" : "Edit budget"}
              </summary>
              <form action={setBudget} className="mt-3 flex gap-2">
                <input type="hidden" name="month" value={month} />
                <input
                  name="amount"
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  defaultValue={budget ?? ""}
                  placeholder="Monthly budget"
                  aria-label="Monthly budget"
                  className="no-spin min-w-0 flex-1 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-white outline-none placeholder:text-white/50 focus:border-white/60"
                />
                <button className="rounded-xl bg-white px-4 py-2.5 font-semibold text-[#0a352d] transition hover:bg-white/90">Save</button>
              </form>
            </details>
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        {/* Left column */}
        <div className="space-y-5">
          <section className="card p-5">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="font-semibold">Daily spending</h2>
              <span className="text-xs text-ink-2">Tap a bar to open the day</span>
            </div>
            <DailyBars month={month} totals={dayTotals} selected={selected} today={today} avg={avg} />
          </section>

          <section className="card p-5">
            <h2 className="mb-4 font-semibold">Calendar</h2>
            <Calendar month={month} totals={dayTotals} selected={selected} today={today} budget={budget} />
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-5">
          <section className="card p-5">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-ink-2">{selected === today ? "Today" : "Selected day"}</p>
                <h2 className="text-lg font-semibold tracking-tight">{dayLabel(selected)}</h2>
              </div>
              <p className="text-xl font-semibold tracking-tight">{money(dayTotal)}</p>
            </div>

            {dayRows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line px-4 py-8 text-center">
                <p className="text-3xl">🌿</p>
                <p className="mt-2 text-sm font-medium">Nothing spent{selected === today ? " yet today" : " on this day"}</p>
                <p className="text-xs text-ink-2">Tap + to log an expense.</p>
              </div>
            ) : (
              <ul className="-mx-1 divide-y divide-line">
                {dayRows.map((r) => {
                  const c = r.categoryId ? catById.get(r.categoryId) : undefined;
                  const color = c?.color ?? "#8a8f98";
                  return (
                    <li key={r.id} className="flex items-center gap-3 px-1 py-3">
                      <span
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-xl"
                        style={{ background: `color-mix(in oklab, ${color} 16%, var(--surface))` }}
                        aria-hidden
                      >
                        {c?.emoji ?? "🧾"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium">{r.note || c?.name || "Uncategorized"}</p>
                        <p className="truncate text-xs text-ink-2">
                          {r.note && (c?.name ?? "Uncategorized")}
                          {r.note && r.cardId && " · "}
                          {r.cardId && cardById.get(r.cardId) && <>💳 {cardById.get(r.cardId)!.name}</>}
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums">{money(r.amount)}</span>
                      <DeleteButton action={deleteExpense.bind(null, r.id)} />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {isCurrent && (
            <section className="card p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-xl" aria-hidden>🐖</span>
                {!challenge ? (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">365-day savings challenge</p>
                      <p className="text-xs text-ink-2">Save 1, 2, 3 … 365 and end the year with {moneyWhole((POOL * (POOL + 1)) / 2)}.</p>
                    </div>
                    <Link href="/savings" className="btn-ghost shrink-0">Start</Link>
                  </>
                ) : todayN < 1 ? (
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">Savings challenge starts in {1 - todayN} day{1 - todayN === 1 ? "" : "s"}</p>
                    <Link href="/savings" className="text-xs text-brand">Open the board →</Link>
                  </div>
                ) : todayN > POOL ? (
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">Challenge complete</p>
                    <Link href="/savings" className="text-xs text-brand">See your board →</Link>
                  </div>
                ) : todayDone ? (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">Today&apos;s number is saved ✓</p>
                      <p className="text-xs text-ink-2">Day {todayN} · {moneyWhole(todayN * challenge.unit)}</p>
                    </div>
                    <Link href="/savings" className="btn-ghost shrink-0">Board</Link>
                  </>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">Save {moneyWhole(todayN * challenge.unit)} today</p>
                      <p className="text-xs text-ink-2">Day {todayN} of {POOL} · number {todayN}</p>
                    </div>
                    <form action={saveTodayNumber}>
                      <button className="btn shrink-0 !px-4 !py-2.5">Saved it</button>
                    </form>
                  </>
                )}
              </div>
            </section>
          )}

          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-semibold">Money received</h2>
                <p className="text-xs text-ink-2">Extra income in {monthLabel(month).split(" ")[0]}, on top of your salary</p>
              </div>
              {extra > 0 && <p className="text-lg font-semibold tracking-tight text-brand">+{moneyWhole(extra)}</p>}
            </div>
            {income.entries.length > 0 && (
              <ul className="mb-3 max-h-80 divide-y divide-line overflow-y-auto overscroll-contain pr-1">
                {income.entries.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-lg" aria-hidden>💰</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{e.source}</p>
                      <p className="truncate text-xs text-ink-2">
                        {new Date(e.receivedOn + "T00:00:00Z").toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" })}
                        {e.note && ` · ${e.note}`}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums text-brand">+{money(e.amount)}</span>
                    <DeleteButton action={deleteIncome.bind(null, e.id)} confirmText="Delete this entry?" />
                  </li>
                ))}
              </ul>
            )}
            <AddIncome today={today} symbol={currencySymbol} />
          </section>

          {cards.length > 0 && (
            <Link href="/cards" className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:border-brand/40">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon name="card" size={22} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Credit cards to pay</p>
                <p className={`truncate text-xs ${urgent && (urgent.overdue || (urgent.days ?? 99) <= 3) ? "font-medium text-danger" : "text-ink-2"}`}>
                  {urgent
                    ? `${urgent.card}: ${moneyWhole(urgent.left)} ${urgent.overdue ? "overdue" : urgent.dueOn ? `due ${new Date(urgent.dueOn + "T00:00:00Z").toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" })}` : "billed"}`
                    : `${cards.length} card${cards.length > 1 ? "s" : ""} · no bill due`}
                </p>
              </div>
              <span className="text-lg font-semibold tracking-tight">{moneyWhole(cardsLeft)}</span>
              <Icon name="right" size={16} className="text-ink-2" />
            </Link>
          )}

          <section className="card p-5">
            <h2 className="mb-4 font-semibold">Where it went</h2>
            {slices.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-2">Your category breakdown will appear here.</p>
            ) : (
              <CategoryBreakdown slices={slices} totalLabel={moneyWhole(total)} />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
