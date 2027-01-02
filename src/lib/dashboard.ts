import { getBudget, getCardLedgers, getCards, getCategories, getChallenge, getMonthExpenses, getMonthIncome, getPlan } from "@/db/queries";
import { computeBilling } from "@/lib/billing";
import { dayNumber } from "@/lib/challenge";
import { daysInMonth, monthOf } from "@/lib/dates";

const MAX_SLICES = 6;

/** Everything the Today screen shows for one month, computed server-side for the mobile app. */
export async function getDashboard(month: string, today: string) {
  const isCurrent = month === monthOf(today);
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

  const hasPlan = plan.hasPlan;
  const budget = hasPlan ? Math.max(plan.spendable + income.total, 0) : manualBudget;
  const catById = new Map(cats.map((c) => [c.id, c]));
  const cardById = new Map(cards.map((c) => [c.id, c]));

  const dayTotals: Record<string, number> = {};
  const catTotals = new Map<number | null, number>();
  let total = 0;
  for (const r of rows) {
    dayTotals[r.spentOn] = (dayTotals[r.spentOn] ?? 0) + r.amount;
    catTotals.set(r.categoryId, (catTotals.get(r.categoryId) ?? 0) + r.amount);
    total += r.amount;
  }

  const days = daysInMonth(month);
  const elapsed = isCurrent ? Number(today.slice(8)) : month < monthOf(today) ? days : 0;
  const left = days - elapsed;
  const remaining = budget !== null ? budget - total : null;
  const safePerDay = remaining !== null && isCurrent && left > 0 && remaining > 0 ? remaining / left : null;

  const sorted = [...catTotals.entries()].sort((a, b) => b[1] - a[1]);
  const slice = ([id, amount]: [number | null, number]) => {
    const c = id ? catById.get(id) : undefined;
    return { id, name: c?.name ?? "Uncategorized", emoji: c?.emoji ?? "🧾", color: c?.color ?? "#8a8f98", amount, percent: total ? Math.round((amount / total) * 100) : 0 };
  };
  const categories = sorted.slice(0, MAX_SLICES).map(slice);
  const rest = sorted.slice(MAX_SLICES);
  if (rest.length) {
    const amount = rest.reduce((s, [, v]) => s + v, 0);
    categories.push({ id: null, name: "Everything else", emoji: "➕", color: "#8a8f98", amount, percent: total ? Math.round((amount / total) * 100) : 0 });
  }

  const todayN = challenge ? dayNumber(challenge.startDate, today) : 0;

  return {
    month,
    today,
    isCurrent,
    hasPlan,
    budget,
    total,
    remaining,
    safePerDay,
    daysInMonth: days,
    daysLeft: left,
    avgPerDay: elapsed ? total / elapsed : 0,
    income: { total: income.total, entries: income.entries },
    dayTotals,
    categories,
    expenses: rows.map((r) => {
      const c = r.categoryId ? catById.get(r.categoryId) : undefined;
      return {
        id: r.id,
        spentOn: r.spentOn,
        amount: r.amount,
        note: r.note,
        categoryId: r.categoryId,
        categoryName: c?.name ?? "Uncategorized",
        emoji: c?.emoji ?? "🧾",
        color: c?.color ?? "#8a8f98",
        cardName: r.cardId ? (cardById.get(r.cardId)?.name ?? null) : null,
      };
    }),
    cards: { outstanding: cardsLeft, urgent },
    challenge: challenge
      ? { todayNumber: todayN, saved: challenge.deposits.some((d) => d.number === todayN), active: todayN >= 1 && todayN <= 365 }
      : null,
  };
}
