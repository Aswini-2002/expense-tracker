import Link from "next/link";
import AddExpense from "@/components/AddExpense";
import CardEditor from "@/components/CardEditor";
import DeleteButton from "@/components/DeleteButton";
import { Icon } from "@/components/Icons";
import PaymentButton from "@/components/PaymentButton";
import { getCardLedgers, getCardMonth, getCardStats, getCards, getCategories, type CardInfo } from "@/db/queries";
import { computeBilling, type Bill, type BillStatus } from "@/lib/billing";
import { isMonth, monthLabel, monthOf, shiftDay, shiftMonth, shortMonth, todayStr } from "@/lib/dates";
import { currencySymbol, money, moneyWhole } from "@/lib/format";
import { deleteCardPayment, deleteExpense } from "../../actions";

export const dynamic = "force-dynamic";

const fmt = (d: string, o: Intl.DateTimeFormatOptions) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
const short = (d: string) => fmt(d, { day: "numeric", month: "short" });
const dayHeading = (d: string) => fmt(d, { weekday: "short", day: "numeric", month: "short" });

const dueText = (days: number | null) =>
  days === null ? "" : days < 0 ? `overdue by ${-days} day${days === -1 ? "" : "s"}` : days === 0 ? "due today" : days === 1 ? "due tomorrow" : `due in ${days} days`;

const STATUS: Record<BillStatus, { label: string; style: React.CSSProperties }> = {
  paid: { label: "Paid", style: { background: "var(--brand-soft)", color: "var(--brand)" } },
  overdue: { label: "Overdue", style: { background: "color-mix(in oklab, var(--danger) 16%, var(--surface))", color: "var(--danger)" } },
  soon: { label: "Due soon", style: { background: "color-mix(in oklab, #f2a600 22%, var(--surface))", color: "var(--ink)" } },
  upcoming: { label: "Upcoming", style: { background: "var(--surface-2)", color: "var(--ink-2)" } },
  open: { label: "In progress", style: { background: "var(--surface-2)", color: "var(--ink-2)" } },
};

function BillRow({ bill }: { bill: Bill }) {
  const st = STATUS[bill.status];
  const title =
    bill.kind === "opening"
      ? "Previous balance"
      : `${short(bill.cycleStart!)} – ${short(bill.statementDate!)}`;
  const pct = bill.amount > 0 ? (bill.paid / bill.amount) * 100 : 0;
  return (
    <li className="py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{title}</p>
          <p className="text-xs text-ink-2">
            {bill.closed
              ? bill.dueOn
                ? `Due ${short(bill.dueOn)}${bill.status === "paid" ? "" : ` · ${dueText(bill.daysToDue)}`}`
                : "No due day set"
              : `Closes ${short(bill.statementDate!)}${bill.dueOn ? ` · will be due ${short(bill.dueOn)}` : ""}`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold tabular-nums">{money(bill.amount)}</p>
          <span className="mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold" style={st.style}>{st.label}</span>
        </div>
      </div>
      {bill.amount > 0 && (
        <>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-xs text-ink-2">
            {moneyWhole(bill.paid)} paid · <b className="text-ink">{moneyWhole(bill.left)}</b> left
          </p>
        </>
      )}
    </li>
  );
}

export default async function CardsPage({ searchParams }: PageProps<"/cards">) {
  const sp = await searchParams;
  const today = todayStr();
  const month = isMonth(sp.m) ? sp.m : monthOf(today);
  const [cards, cats] = await Promise.all([getCards(), getCategories()]);

  if (cards.length === 0) {
    return (
      <div className="space-y-5">
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Credit cards</h1>
        <div className="card px-6 py-14 text-center">
          <p className="text-4xl">💳</p>
          <p className="mt-3 font-semibold">Track your card bills</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-2">
            Add a card with its statement and due days. Log what you charge each day and the app works out each bill, its due date, and what is left to pay.
          </p>
          <div className="mt-5 flex justify-center"><CardEditor symbol={currencySymbol} /></div>
        </div>
      </div>
    );
  }

  const [stats, ledgers] = await Promise.all([getCardStats(month), getCardLedgers()]);
  const billingOf = (c: CardInfo) => {
    const l = ledgers.get(c.id);
    return computeBilling(c, l?.charges ?? [], l?.payments ?? [], today);
  };

  const card = cards.find((c) => c.id === Number(sp.c)) ?? cards[0];
  const billing = billingOf(card);
  const { nextBill, current, outstanding, credit } = billing;
  const totalOutstanding = cards.reduce((sum, c) => sum + Math.max(billingOf(c).outstanding, 0), 0);

  const { charges, payments } = await getCardMonth(card.id, month);
  const st = stats.get(card.id) ?? { charged: 0, paid: 0, monthCharged: 0, monthPaid: 0 };
  const util = card.creditLimit ? Math.min(Math.max(outstanding, 0) / card.creditLimit, 1) * 100 : null;

  const suggestions = [
    ...(nextBill ? [{ label: `Next bill · ${moneyWhole(nextBill.left)}`, amount: nextBill.left }] : []),
    ...(outstanding > 0 && (!nextBill || Math.abs(outstanding - nextBill.left) > 0.005) ? [{ label: `Everything · ${moneyWhole(outstanding)}`, amount: outstanding }] : []),
  ];

  const catById = new Map(cats.map((c) => [c.id, c]));
  type Entry = { key: string; date: string; type: "charge" | "payment"; id: number; title: string; sub: string; emoji: string; amount: number };
  const entries: Entry[] = [
    ...charges.map((r): Entry => {
      const c = r.categoryId ? catById.get(r.categoryId) : undefined;
      return { key: `c${r.id}`, date: r.spentOn, type: "charge", id: r.id, title: r.note || c?.name || "Uncategorized", sub: r.note ? (c?.name ?? "Uncategorized") : "", emoji: c?.emoji ?? "🧾", amount: r.amount };
    }),
    ...payments.map((p): Entry => ({ key: `p${p.id}`, date: p.paidOn, type: "payment", id: p.id, title: "Bill payment", sub: p.note, emoji: "✅", amount: p.amount })),
  ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const byDay = new Map<string, Entry[]>();
  for (const e of entries) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);

  const base = `/cards?c=${card.id}`;
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const canNext = next <= monthOf(today);
  const badge = nextBill
    ? nextBill.status === "overdue"
      ? `Overdue · ${moneyWhole(nextBill.left)}`
      : `${moneyWhole(nextBill.left)} ${dueText(nextBill.daysToDue) || "to pay"}`
    : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Credit cards</h1>
          <p className="text-sm text-ink-2">
            {cards.length > 1 ? <>Outstanding across all cards: <b className="text-ink">{moneyWhole(totalOutstanding)}</b></> : "Bills, due dates, and what is left to pay."}
          </p>
        </div>
        <CardEditor symbol={currencySymbol} />
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {cards.map((c) => {
          const on = c.id === card.id;
          return (
            <Link
              key={c.id}
              href={`/cards?c=${c.id}&m=${month}`}
              className="flex shrink-0 items-center gap-2 rounded-2xl border px-3.5 py-2 text-sm font-medium transition"
              style={{
                borderColor: on ? c.color : "var(--line)",
                background: on ? `color-mix(in oklab, ${c.color} 14%, var(--surface))` : "var(--surface)",
                boxShadow: on ? `0 0 0 1px ${c.color}` : "none",
              }}
            >
              <span>{c.emoji}</span> {c.name}
              <span className="text-xs text-ink-2">{moneyWhole(Math.max(billingOf(c).outstanding, 0))}</span>
            </Link>
          );
        })}
      </div>

      {/* Hero */}
      <section
        className="relative overflow-hidden rounded-3xl p-5 text-white md:p-7"
        style={{
          background: `radial-gradient(120% 90% at 100% 0%, rgb(255 255 255 / 0.18), transparent 55%), linear-gradient(135deg, color-mix(in oklab, ${card.color} 45%, #000), color-mix(in oklab, ${card.color} 85%, #000))`,
          boxShadow: `0 18px 40px -18px color-mix(in oklab, ${card.color} 70%, transparent)`,
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white/75">{card.emoji} {card.name}</p>
            <p className="mt-3 text-sm font-medium text-white/75">{credit > 0 ? "Overpaid (credit)" : "Total outstanding"}</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight md:text-5xl">{money(Math.abs(outstanding))}</p>
          </div>
          {badge ? (
            <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${nextBill!.status === "overdue" ? "bg-[#ffb4ad] text-[#5c0f08]" : "bg-white/18"}`}>{badge}</span>
          ) : (
            outstanding <= 0 && <span className="shrink-0 rounded-full bg-white/18 px-3 py-1.5 text-xs font-semibold">All paid ✓</span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
          {[
            ["Next bill", nextBill ? moneyWhole(nextBill.left) : "—", nextBill?.dueOn ? `due ${short(nextBill.dueOn)}` : nextBill ? "no due day" : "nothing billed"],
            ["Current cycle", moneyWhole(current.amount), `closes ${short(current.statementDate!)}`],
            [`Spent in ${shortMonth(month)}`, moneyWhole(st.monthCharged), `${moneyWhole(st.charged)} all time`],
            [`Paid in ${shortMonth(month)}`, moneyWhole(st.monthPaid), `${moneyWhole(st.paid)} all time`],
          ].map(([label, value, sub]) => (
            <div key={label} className="rounded-2xl bg-white/14 px-3 py-2.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-white/65">{label}</p>
              <p className="mt-0.5 text-base font-semibold md:text-lg">{value}</p>
              <p className="text-[11px] text-white/65">{sub}</p>
            </div>
          ))}
        </div>

        {util !== null && card.creditLimit && (
          <div className="mt-4">
            <div className="flex justify-between text-xs text-white/80">
              <span>{Math.round(util)}% of limit used</span>
              <span>{moneyWhole(Math.max(card.creditLimit - Math.max(outstanding, 0), 0))} available of {moneyWhole(card.creditLimit)}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full" style={{ width: `${util}%`, background: util > 80 ? "#ffb4ad" : "#fff" }} />
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <PaymentButton cardId={card.id} cardName={card.name} suggestions={suggestions} today={today} symbol={currencySymbol} />
          <CardEditor card={card} symbol={currencySymbol} />
        </div>
      </section>

      <AddExpense
        categories={cats}
        day={today}
        today={today}
        yesterday={shiftDay(today, -1)}
        symbol={currencySymbol}
        cards={cards}
        defaultCardId={card.id}
        label="Add card spend"
      />

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        {/* Daily activity */}
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Daily activity</h2>
            <div className="flex items-center gap-1">
              <Link href={`${base}&m=${prev}`} aria-label="Previous month" className="grid h-8 w-8 place-items-center rounded-lg text-ink-2 hover:bg-surface-2"><Icon name="left" size={16} /></Link>
              <span className="min-w-28 text-center text-sm font-medium">{monthLabel(month)}</span>
              {canNext ? (
                <Link href={`${base}&m=${next}`} aria-label="Next month" className="grid h-8 w-8 place-items-center rounded-lg text-ink-2 hover:bg-surface-2"><Icon name="right" size={16} /></Link>
              ) : (
                <span className="grid h-8 w-8 place-items-center opacity-30"><Icon name="right" size={16} /></span>
              )}
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center">
              <p className="text-3xl">🧾</p>
              <p className="mt-2 text-sm font-medium">No activity on this card in {monthLabel(month)}</p>
              <p className="text-xs text-ink-2">Use “Add card spend” to log what you charge each day.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {[...byDay.entries()].map(([day, list]) => {
                const spent = list.filter((e) => e.type === "charge").reduce((s, e) => s + e.amount, 0);
                return (
                  <div key={day}>
                    <div className="mb-1 flex items-baseline justify-between text-xs font-medium uppercase tracking-wide text-ink-2">
                      <span>{dayHeading(day)}</span>
                      {spent > 0 && <span>Spent {moneyWhole(spent)}</span>}
                    </div>
                    <ul className="divide-y divide-line">
                      {list.map((e) => (
                        <li key={e.key} className="flex items-center gap-3 py-2.5">
                          <span
                            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg"
                            style={{ background: e.type === "payment" ? "var(--brand-soft)" : `color-mix(in oklab, ${card.color} 14%, var(--surface))` }}
                            aria-hidden
                          >
                            {e.emoji}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-medium">{e.title}</p>
                            {e.sub && <p className="truncate text-xs text-ink-2">{e.sub}</p>}
                          </div>
                          <span className={`font-semibold tabular-nums ${e.type === "payment" ? "text-brand" : ""}`}>
                            {e.type === "payment" ? "−" : ""}{money(e.amount)}
                          </span>
                          <DeleteButton
                            action={e.type === "payment" ? deleteCardPayment.bind(null, e.id) : deleteExpense.bind(null, e.id)}
                            confirmText={e.type === "payment" ? "Delete this payment?" : "Delete this expense?"}
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Bills */}
        <section className="card h-fit p-5">
          <h2 className="font-semibold">Bills</h2>
          <p className="mb-1 text-xs text-ink-2">
            {card.statementDay
              ? `Cycle closes on the ${card.statementDay}${card.dueDay ? `, due on the ${card.dueDay}` : ""}. Payments clear the oldest bill first.`
              : "Set a statement day on the card to match your bank's cycle. Until then, months are used."}
          </p>
          <ul className="max-h-[34rem] divide-y divide-line overflow-y-auto overscroll-contain pr-1">
            {billing.bills.slice(0, 18).map((b) => (
              <BillRow key={b.key} bill={b} />
            ))}
          </ul>
        </section>
      </div>

      <p className="text-xs text-ink-2">
        Card spends count towards your monthly budget on the day you swipe. Bill payments don&apos;t, so nothing is counted twice. If this card&apos;s bill is listed under Fixed bills in your plan, remove it there.
      </p>
    </div>
  );
}
