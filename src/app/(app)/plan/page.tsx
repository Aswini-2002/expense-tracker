import Link from "next/link";
import { Icon } from "@/components/Icons";
import PlanSection, { type Line } from "@/components/PlanSection";
import { getMonthIncome, getPlan, type PlanLine } from "@/db/queries";
import { isMonth, monthLabel, monthOf, shiftMonth, todayStr } from "@/lib/dates";
import { currencySymbol, money, moneyWhole } from "@/lib/format";

export const dynamic = "force-dynamic";

const COLORS = { income: "#257de0", fixed: "#6a4ce2", saving: "var(--brand)" } as const;

export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const sp = await searchParams;
  const current = monthOf(todayStr());
  const month = isMonth(sp.m) ? sp.m : current;
  const monthName = monthLabel(month);
  const [plan, income] = await Promise.all([getPlan(month), getMonthIncome(month)]);
  const { totals } = plan;
  const extra = income.total;
  const spendable = plan.spendable + extra;

  const lines = (ls: PlanLine[]): Line[] => ls.map((l) => ({ ...l, amountLabel: moneyWhole(l.amount) }));
  const over = spendable < 0;
  const base = Math.max(totals.income + extra, totals.fixed + totals.saving, 1);
  const segs = [
    { key: "fixed", label: "Fixed bills", value: totals.fixed, color: COLORS.fixed },
    { key: "saving", label: "Savings", value: totals.saving, color: COLORS.saving },
    { key: "spend", label: "To spend", value: Math.max(spendable, 0), color: COLORS.income },
  ];
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const canNext = next <= shiftMonth(current, 1);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Monthly plan</h1>
          <p className="text-sm text-ink-2">Decide where your salary goes before the month begins.</p>
        </div>
        <div className="flex items-center gap-1">
          <Link href={`/plan?m=${prev}`} aria-label="Previous month" className="grid h-9 w-9 place-items-center rounded-xl text-ink-2 hover:bg-surface">
            <Icon name="left" size={18} />
          </Link>
          <span className="min-w-32 text-center text-sm font-semibold">{monthName}</span>
          {canNext ? (
            <Link href={`/plan?m=${next}`} aria-label="Next month" className="grid h-9 w-9 place-items-center rounded-xl text-ink-2 hover:bg-surface">
              <Icon name="right" size={18} />
            </Link>
          ) : (
            <span className="grid h-9 w-9 place-items-center text-ink-2 opacity-30"><Icon name="right" size={18} /></span>
          )}
        </div>
      </div>

      {/* Where the salary goes */}
      <section className="card p-5">
        {!plan.hasPlan ? (
          <div className="py-4 text-center">
            <p className="text-3xl">💼</p>
            <p className="mt-2 font-semibold">Start with your take-home salary</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-ink-2">
              Add it under Income below. Then add your fixed bills and where you save, and the app works out what you can spend each month.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-ink-2">Take-home</p>
                <p className="text-3xl font-semibold tracking-tight">{money(totals.income)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-2">{over ? "Over-allocated" : "Free to spend"}</p>
                <p className={`text-3xl font-semibold tracking-tight ${over ? "text-danger" : "text-brand"}`}>{money(Math.abs(spendable))}</p>
              </div>
            </div>

            <div className="mt-4 flex h-5 gap-[2px] overflow-hidden rounded-full" role="img" aria-label="How your take-home is split">
              {segs.map((s) =>
                s.value > 0 ? (
                  <div key={s.key} title={`${s.label}: ${moneyWhole(s.value)}`} style={{ width: `${(s.value / base) * 100}%`, background: s.color }} className="first:rounded-l-full last:rounded-r-full" />
                ) : null,
              )}
            </div>
            <ul className="mt-3 grid grid-cols-3 gap-2 text-sm">
              {segs.map((s) => (
                <li key={s.key}>
                  <span className="flex items-center gap-1.5 text-ink-2">
                    <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} /> {s.label}
                  </span>
                  <span className="font-semibold">{moneyWhole(s.value)}</span>
                  <span className="ml-1 text-xs text-ink-2">{Math.round((s.value / base) * 100)}%</span>
                </li>
              ))}
            </ul>
            {over && (
              <p className="mt-3 rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
                Your bills and savings add up to more than your income. Lower a line below.
              </p>
            )}
            {extra > 0 && (
              <p className="mt-3 text-sm text-ink-2">
                Includes <b className="text-brand">+{moneyWhole(extra)}</b> of extra money received this month.
              </p>
            )}
            <p className="mt-3 text-xs text-ink-2">
              {plan.saving.length > 0 && <>Savings transferred: <b className="text-ink">{moneyWhole(totals.savingDone)}</b> of {moneyWhole(totals.saving)}. </>}
              {plan.fixed.length > 0 && <>Bills paid: <b className="text-ink">{moneyWhole(totals.fixedPaid)}</b> of {moneyWhole(totals.fixed)}.</>}
            </p>
          </>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <PlanSection kind="income" month={month} monthName={monthName} lines={lines(plan.income)} totalLabel={moneyWhole(totals.income)} symbol={currencySymbol} accent={COLORS.income} />
          <PlanSection kind="fixed" month={month} monthName={monthName} lines={lines(plan.fixed)} totalLabel={moneyWhole(totals.fixed)} symbol={currencySymbol} accent={COLORS.fixed} />
        </div>
        <PlanSection
          kind="saving"
          month={month}
          monthName={monthName}
          lines={lines(plan.saving)}
          totalLabel={moneyWhole(totals.saving)}
          symbol={currencySymbol}
          accent={COLORS.saving}
          extra={
            plan.challenge
              ? [{ label: "365-day challenge", emoji: "🐖", sub: `${moneyWhole(plan.challenge.saved)} saved so far this month`, amountLabel: moneyWhole(plan.challenge.expected), href: "/savings" }]
              : []
          }
        />
      </div>
    </div>
  );
}
