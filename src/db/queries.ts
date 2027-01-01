import { and, asc, desc, eq, gte, isNull, lt, lte, or, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "./index";
import { budgets, cardPayments, categories, challengeDeposits, creditCards, expenses, incomeEntries, planChecks, planItems, savingsChallenges } from "./schema";
import { monthExpected } from "@/lib/challenge";
import { shiftMonth } from "@/lib/dates";

const DEFAULT_CATEGORIES = [
  { name: "Food outing", emoji: "🍔", color: "#fb923c" },
  { name: "Travel", emoji: "✈️", color: "#0ea5e9" },
  { name: "Zepto", emoji: "🛵", color: "#8b5cf6" },
  { name: "Blinkit", emoji: "⚡", color: "#eab308" },
  { name: "Amazon", emoji: "📦", color: "#d97706" },
  { name: "Flipkart", emoji: "🛍️", color: "#2874f0" },
  { name: "Big basket", emoji: "🧺", color: "#84cc16" },
  { name: "Swish", emoji: "🥡", color: "#ec4899" },
  { name: "Petrol", emoji: "⛽", color: "#475569" },
  { name: "Instamart", emoji: "🛒", color: "#ea580c" },
  { name: "PlayO (Badminton)", emoji: "🏸", color: "#14b8a6" },
  { name: "Accessories", emoji: "🎧", color: "#f43f5e" },
  { name: "CC Pay", emoji: "💳", color: "#6366f1" },
];

export async function getCategories() {
  let rows = await db.select().from(categories).orderBy(asc(categories.id));
  if (rows.length === 0) {
    await db.insert(categories).values(DEFAULT_CATEGORIES).onConflictDoNothing();
    rows = await db.select().from(categories).orderBy(asc(categories.id));
  }
  return rows;
}

export type ExpenseRow = {
  id: number;
  spentOn: string;
  amount: number;
  note: string;
  categoryId: number | null;
  cardId: number | null;
};

const monthRange = (ym: string) => ({ from: `${ym}-01`, to: `${shiftMonth(ym, 1)}-01` });

export async function getMonthExpenses(ym: string): Promise<ExpenseRow[]> {
  const { from, to } = monthRange(ym);
  const rows = await db
    .select()
    .from(expenses)
    .where(and(gte(expenses.spentOn, from), lt(expenses.spentOn, to)))
    .orderBy(desc(expenses.spentOn), desc(expenses.id));
  return rows.map((r) => ({
    id: r.id,
    spentOn: r.spentOn,
    amount: Number(r.amount),
    note: r.note,
    categoryId: r.categoryId,
    cardId: r.cardId,
  }));
}

/** Budget for a month: its own row, else the most recent earlier one, else null. */
export async function getBudget(ym: string): Promise<number | null> {
  const [row] = await db
    .select()
    .from(budgets)
    .where(lte(budgets.month, ym))
    .orderBy(desc(budgets.month))
    .limit(1);
  return row ? Number(row.amount) : null;
}

export async function getMonthlyTotals() {
  const month = sql<string>`to_char(${expenses.spentOn}, 'YYYY-MM')`;
  const rows = await db
    .select({
      month,
      total: sql<string>`sum(${expenses.amount})`,
      count: sql<number>`count(*)::int`,
      days: sql<number>`count(distinct ${expenses.spentOn})::int`,
    })
    .from(expenses)
    .groupBy(month)
    .orderBy(desc(month));
  return rows.map((r) => ({ month: r.month, total: Number(r.total), count: r.count, days: r.days }));
}

export async function getAllExpensesForExport() {
  return db
    .select({
      date: expenses.spentOn,
      amount: expenses.amount,
      category: categories.name,
      note: expenses.note,
    })
    .from(expenses)
    .leftJoin(categories, eq(expenses.categoryId, categories.id))
    .orderBy(desc(expenses.spentOn), desc(expenses.id));
}

export type PlanKind = "income" | "fixed" | "saving";
export type PlanLine = {
  id: number;
  kind: PlanKind;
  label: string;
  emoji: string;
  amount: number;
  once: boolean;
  done: boolean;
};

/** The plan for a month: every line active in it, with totals. */
export async function getPlan(ym: string) {
  const [rows, checks] = await Promise.all([
    db
      .select()
      .from(planItems)
      .where(and(lte(planItems.startMonth, ym), or(isNull(planItems.endMonth), gte(planItems.endMonth, ym))))
      .orderBy(asc(planItems.id)),
    db.select().from(planChecks).where(eq(planChecks.month, ym)),
  ]);
  const done = new Set(checks.map((c) => c.itemId));
  const lines: PlanLine[] = rows.map((r) => ({
    id: r.id,
    kind: r.kind as PlanKind,
    label: r.label,
    emoji: r.emoji,
    amount: Number(r.amount),
    once: r.startMonth === r.endMonth,
    done: done.has(r.id),
  }));
  const of = (k: PlanKind) => lines.filter((l) => l.kind === k);
  const sum = (ls: PlanLine[]) => ls.reduce((s, l) => s + l.amount, 0);
  const income = of("income");
  const fixed = of("fixed");
  const saving = of("saving");
  const challenge = challengeMonth(await getChallenge(), ym);
  const totals = {
    income: sum(income),
    fixed: sum(fixed),
    // The 365-day challenge counts as one more savings line: planned = what it asks this month, done = saved so far
    saving: sum(saving) + (challenge?.expected ?? 0),
    fixedPaid: sum(fixed.filter((l) => l.done)),
    savingDone: sum(saving.filter((l) => l.done)) + (challenge ? Math.min(challenge.saved, challenge.expected) : 0),
  };
  const spendable = totals.income - totals.fixed - totals.saving;
  return { income, fixed, saving, challenge, totals, spendable, hasPlan: totals.income > 0 };
}

// ---------- Credit cards ----------

export type CardInfo = {
  id: number;
  name: string;
  emoji: string;
  color: string;
  creditLimit: number | null;
  statementDay: number | null;
  dueDay: number | null;
  openingBalance: number;
  openingDueOn: string | null;
};

export async function getCards(): Promise<CardInfo[]> {
  const rows = await db.select().from(creditCards).orderBy(asc(creditCards.id));
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    emoji: c.emoji,
    color: c.color,
    creditLimit: c.creditLimit === null ? null : Number(c.creditLimit),
    statementDay: c.statementDay,
    dueDay: c.dueDay,
    openingBalance: Number(c.openingBalance),
    openingDueOn: c.openingDueOn,
  }));
}

export type CardStats = { charged: number; paid: number; monthCharged: number; monthPaid: number };

/** Per-card totals: all time and for one month. Left to pay = opening + charged - paid. */
export async function getCardStats(ym: string): Promise<Map<number, CardStats>> {
  const { from, to } = monthRange(ym);
  const inMonth = (col: AnyPgColumn, amt: AnyPgColumn) =>
    sql<string>`coalesce(sum(case when ${col} >= ${from} and ${col} < ${to} then ${amt} else 0 end), 0)`;

  const [charges, pays] = await Promise.all([
    db
      .select({
        cardId: expenses.cardId,
        total: sql<string>`coalesce(sum(${expenses.amount}), 0)`,
        month: inMonth(expenses.spentOn, expenses.amount),
      })
      .from(expenses)
      .where(sql`${expenses.cardId} is not null`)
      .groupBy(expenses.cardId),
    db
      .select({
        cardId: cardPayments.cardId,
        total: sql<string>`coalesce(sum(${cardPayments.amount}), 0)`,
        month: inMonth(cardPayments.paidOn, cardPayments.amount),
      })
      .from(cardPayments)
      .groupBy(cardPayments.cardId),
  ]);

  const out = new Map<number, CardStats>();
  const get = (id: number) => {
    let v = out.get(id);
    if (!v) out.set(id, (v = { charged: 0, paid: 0, monthCharged: 0, monthPaid: 0 }));
    return v;
  };
  for (const c of charges) {
    if (c.cardId === null) continue;
    const v = get(c.cardId);
    v.charged = Number(c.total);
    v.monthCharged = Number(c.month);
  }
  for (const p of pays) {
    const v = get(p.cardId);
    v.paid = Number(p.total);
    v.monthPaid = Number(p.month);
  }
  return out;
}

export type CardPaymentRow = { id: number; paidOn: string; amount: number; note: string };

export async function getCardMonth(cardId: number, ym: string) {
  const { from, to } = monthRange(ym);
  const [charges, payments] = await Promise.all([
    db
      .select()
      .from(expenses)
      .where(and(eq(expenses.cardId, cardId), gte(expenses.spentOn, from), lt(expenses.spentOn, to)))
      .orderBy(desc(expenses.spentOn), desc(expenses.id)),
    db
      .select()
      .from(cardPayments)
      .where(and(eq(cardPayments.cardId, cardId), gte(cardPayments.paidOn, from), lt(cardPayments.paidOn, to)))
      .orderBy(desc(cardPayments.paidOn), desc(cardPayments.id)),
  ]);
  return {
    charges: charges.map((r) => ({
      id: r.id,
      spentOn: r.spentOn,
      amount: Number(r.amount),
      note: r.note,
      categoryId: r.categoryId,
    })),
    payments: payments.map((r): CardPaymentRow => ({ id: r.id, paidOn: r.paidOn, amount: Number(r.amount), note: r.note })),
  };
}

/** Month-by-month spent vs paid for one card (newest first). */
export async function getCardHistory(cardId: number) {
  const cMonth = sql<string>`to_char(${expenses.spentOn}, 'YYYY-MM')`;
  const pMonth = sql<string>`to_char(${cardPayments.paidOn}, 'YYYY-MM')`;
  const [c, p] = await Promise.all([
    db
      .select({ month: cMonth, total: sql<string>`sum(${expenses.amount})` })
      .from(expenses)
      .where(eq(expenses.cardId, cardId))
      .groupBy(cMonth),
    db
      .select({ month: pMonth, total: sql<string>`sum(${cardPayments.amount})` })
      .from(cardPayments)
      .where(eq(cardPayments.cardId, cardId))
      .groupBy(pMonth),
  ]);
  const m = new Map<string, { month: string; spent: number; paid: number }>();
  const row = (k: string) => m.get(k) ?? (m.set(k, { month: k, spent: 0, paid: 0 }), m.get(k)!);
  c.forEach((r) => (row(r.month).spent = Number(r.total)));
  p.forEach((r) => (row(r.month).paid = Number(r.total)));
  return [...m.values()].sort((a, b) => (a.month < b.month ? 1 : -1));
}

// ---------- Extra income received ----------

export type IncomeRow = { id: number; receivedOn: string; amount: number; source: string; note: string };

export async function getMonthIncome(ym: string) {
  const { from, to } = monthRange(ym);
  const rows = await db
    .select()
    .from(incomeEntries)
    .where(and(gte(incomeEntries.receivedOn, from), lt(incomeEntries.receivedOn, to)))
    .orderBy(desc(incomeEntries.receivedOn), desc(incomeEntries.id));
  const entries: IncomeRow[] = rows.map((r) => ({
    id: r.id,
    receivedOn: r.receivedOn,
    amount: Number(r.amount),
    source: r.source,
    note: r.note,
  }));
  return { entries, total: entries.reduce((s, e) => s + e.amount, 0) };
}

/** Every card's charges and payments (date + amount only), for working out bills in TypeScript. */
export async function getCardLedgers() {
  const [c, p] = await Promise.all([
    db
      .select({ cardId: expenses.cardId, date: expenses.spentOn, amount: expenses.amount })
      .from(expenses)
      .where(sql`${expenses.cardId} is not null`),
    db.select({ cardId: cardPayments.cardId, date: cardPayments.paidOn, amount: cardPayments.amount }).from(cardPayments),
  ]);
  const out = new Map<number, { charges: { date: string; amount: number }[]; payments: { date: string; amount: number }[] }>();
  const get = (id: number) => out.get(id) ?? (out.set(id, { charges: [], payments: [] }), out.get(id)!);
  for (const r of c) if (r.cardId !== null) get(r.cardId).charges.push({ date: r.date, amount: Number(r.amount) });
  for (const r of p) get(r.cardId).payments.push({ date: r.date, amount: Number(r.amount) });
  return out;
}

// ---------- 365-day savings challenge ----------

export type Challenge = {
  id: number;
  name: string;
  startDate: string;
  unit: number;
  deposits: { number: number; savedOn: string; destination: string }[];
};

export async function getChallenge(): Promise<Challenge | null> {
  const [c] = await db.select().from(savingsChallenges).orderBy(asc(savingsChallenges.id)).limit(1);
  if (!c) return null;
  const rows = await db.select().from(challengeDeposits).where(eq(challengeDeposits.challengeId, c.id)).orderBy(asc(challengeDeposits.number));
  return {
    id: c.id,
    name: c.name,
    startDate: c.startDate,
    unit: Number(c.unitAmount),
    deposits: rows.map((r) => ({ number: r.number, savedOn: r.savedOn, destination: r.destination })),
  };
}

/** What the challenge asks for in a month, and what has been saved in it (money, not units). */
export function challengeMonth(ch: Challenge | null, ym: string) {
  if (!ch) return null;
  const expected = monthExpected(ch.startDate, ym) * ch.unit;
  const saved = ch.deposits.filter((d) => d.savedOn.startsWith(ym)).reduce((s, d) => s + d.number * ch.unit, 0);
  return expected > 0 || saved > 0 ? { expected, saved } : null;
}
