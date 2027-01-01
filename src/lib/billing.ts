// Credit-card billing cycles. Pure functions, no imports, dates are 'YYYY-MM-DD' strings.
//
// A card has a statement day (the cycle closes on it) and a due day. Spend from the day after one
// statement through the next statement date forms one bill, payable on the first due day after that
// statement. e.g. statement 20, due 5: 21 Dec - 20 Jan is billed on 20 Jan and due 5 Feb;
// 21 Jan onwards belongs to the next bill, due 5 Mar.
// Statements are never stored: they are derived from the card's two days plus its charges.

const pad = (n: number) => String(n).padStart(2, "0");

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}
function shiftDay(d: string, delta: number): string {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCDate(x.getUTCDate() + delta);
  return x.toISOString().slice(0, 10);
}
function lastDay(ym: string): number {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
}
const r2 = (n: number) => Math.round(n * 100) / 100;

export type BillingConfig = {
  statementDay: number | null; // null = calendar-month cycles (statement on the last day of the month)
  dueDay: number | null;
  openingBalance: number;
  openingDueOn: string | null;
};

/** The statement date that closes the cycle a given day falls in. */
export function statementDateFor(day: string, statementDay: number | null): string {
  const ym = day.slice(0, 7);
  if (statementDay === null) return `${ym}-${pad(lastDay(ym))}`;
  return Number(day.slice(8)) <= statementDay
    ? `${ym}-${pad(statementDay)}`
    : `${shiftMonth(ym, 1)}-${pad(statementDay)}`;
}

/** First day of the cycle that closes on `statementDate`. */
export function cycleStartFor(statementDate: string, statementDay: number | null): string {
  const ym = statementDate.slice(0, 7);
  if (statementDay === null) return `${ym}-01`;
  return shiftDay(`${shiftMonth(ym, -1)}-${pad(statementDay)}`, 1);
}

/** The first due day strictly after the statement date. */
export function dueDateFor(statementDate: string, dueDay: number | null): string | null {
  if (dueDay === null) return null;
  const ym = statementDate.slice(0, 7);
  return Number(statementDate.slice(8)) < dueDay ? `${ym}-${pad(dueDay)}` : `${shiftMonth(ym, 1)}-${pad(dueDay)}`;
}

export type BillStatus = "paid" | "overdue" | "soon" | "upcoming" | "open";

export type Bill = {
  key: string;
  kind: "opening" | "cycle";
  statementDate: string | null;
  cycleStart: string | null;
  dueOn: string | null;
  amount: number;
  paid: number;
  left: number;
  closed: boolean; // statement date has passed, so the amount is final
  status: BillStatus;
  daysToDue: number | null;
};

export const SOON_DAYS = 5;

export const configOf = (c: BillingConfig): BillingConfig => ({
  statementDay: c.statementDay,
  dueDay: c.dueDay,
  openingBalance: c.openingBalance,
  openingDueOn: c.openingDueOn,
});

export function computeBilling(
  cfg: BillingConfig,
  charges: { date: string; amount: number }[],
  payments: { date: string; amount: number }[],
  today: string,
) {
  const bySt = new Map<string, number>();
  for (const c of charges) {
    const st = statementDateFor(c.date, cfg.statementDay);
    bySt.set(st, r2((bySt.get(st) ?? 0) + c.amount));
  }
  const currentSt = statementDateFor(today, cfg.statementDay);
  if (!bySt.has(currentSt)) bySt.set(currentSt, 0);

  const bills: Bill[] = [];
  if (cfg.openingBalance > 0) {
    bills.push({
      key: "opening",
      kind: "opening",
      statementDate: null,
      cycleStart: null,
      dueOn: cfg.openingDueOn,
      amount: cfg.openingBalance,
      paid: 0,
      left: cfg.openingBalance,
      closed: true,
      status: "upcoming",
      daysToDue: null,
    });
  }
  for (const [st, amount] of [...bySt.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    bills.push({
      key: st,
      kind: "cycle",
      statementDate: st,
      cycleStart: cycleStartFor(st, cfg.statementDay),
      dueOn: dueDateFor(st, cfg.dueDay),
      amount,
      paid: 0,
      left: amount,
      closed: st < today,
      status: "open",
      daysToDue: null,
    });
  }

  // Payments clear the oldest bill first
  let pool = r2(payments.reduce((s, p) => s + p.amount, 0));
  for (const b of bills) {
    const take = Math.min(pool, b.amount);
    b.paid = r2(take);
    b.left = r2(b.amount - take);
    pool = r2(pool - take);
  }
  const credit = pool;

  for (const b of bills) {
    b.daysToDue = b.dueOn ? daysBetween(today, b.dueOn) : null;
    if (!b.closed) b.status = "open";
    else if (b.left <= 0.004) b.status = "paid";
    else if (b.daysToDue !== null && b.daysToDue < 0) b.status = "overdue";
    else if (b.daysToDue !== null && b.daysToDue <= SOON_DAYS) b.status = "soon";
    else b.status = "upcoming";
  }

  const closedUnpaid = bills.filter((b) => b.closed && b.left > 0.004);
  const current = bills.find((b) => !b.closed)!;
  const billedLeft = r2(closedUnpaid.reduce((s, b) => s + b.left, 0));
  return {
    bills: [...bills].reverse(), // newest first
    nextBill: closedUnpaid[0] ?? null, // oldest unpaid
    current,
    billedLeft,
    outstanding: r2(billedLeft + current.left - credit),
    credit,
  };
}

export type Billing = ReturnType<typeof computeBilling>;
