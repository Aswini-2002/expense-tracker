// 365-day savings challenge. Pure functions, no imports. Dates are 'YYYY-MM-DD'.
// The pool is the numbers 1..365; saving number n means saving n x unit. The whole pool is worth 66,795 units.

export const POOL = 365;
export const POOL_TOTAL = (POOL * (POOL + 1)) / 2;

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
}
function shiftDay(d: string, delta: number): string {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCDate(x.getUTCDate() + delta);
  return x.toISOString().slice(0, 10);
}
function daysInMonth(ym: string): number {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** 1-based day of the challenge (day 1 = start date). Can be < 1 before the start or > 365 after the end. */
export const dayNumber = (start: string, day: string) => daysBetween(start, day) + 1;

/** What you would have saved by day n if you saved number k on day k (in units). */
export const expectedBy = (n: number) => {
  const k = Math.min(Math.max(Math.floor(n), 0), POOL);
  return (k * (k + 1)) / 2;
};

/** The day-numbers that fall in a month, summed: what the challenge asks for in that month (units). */
export function monthExpected(start: string, ym: string): number {
  let sum = 0;
  for (let d = 1; d <= daysInMonth(ym); d++) {
    const n = dayNumber(start, `${ym}-${String(d).padStart(2, "0")}`);
    if (n >= 1 && n <= POOL) sum += n;
  }
  return sum;
}

/**
 * Pick unused numbers that add up to `target` units. Exact when possible, otherwise the closest sum
 * that doesn't go over. Greedy first (fewest numbers), then subset-sum when the pool has gaps.
 */
export function suggestCombo(unused: number[], target: number): { numbers: number[]; sum: number; exact: boolean } {
  const items = [...unused].sort((a, b) => a - b);
  const total = items.reduce((s, n) => s + n, 0);
  target = Math.max(0, Math.floor(target));
  if (target === 0 || items.length === 0) return { numbers: [], sum: 0, exact: target === 0 };
  if (target >= total) return { numbers: items, sum: total, exact: target === total };

  let rem = target;
  const greedy: number[] = [];
  for (let i = items.length - 1; i >= 0 && rem > 0; i--) {
    if (items[i] <= rem) {
      greedy.push(items[i]);
      rem -= items[i];
    }
  }
  if (rem === 0) return { numbers: greedy.sort((a, b) => a - b), sum: target, exact: true };

  // 0/1 subset-sum: reach[s] = index of the item that first made sum s reachable
  const reach = new Int16Array(target + 1).fill(-1);
  reach[0] = -2;
  items.forEach((n, i) => {
    for (let s = target; s >= n; s--) if (reach[s] === -1 && reach[s - n] !== -1) reach[s] = i;
  });
  let best = target;
  while (best > 0 && reach[best] === -1) best--;
  const numbers: number[] = [];
  for (let s = best; s > 0; s -= items[reach[s]]) numbers.push(items[reach[s]]);
  return { numbers: numbers.sort((a, b) => a - b), sum: best, exact: best === target };
}

/** Consecutive days with at least one deposit, counting back from today (or yesterday if today has none yet). */
export function streak(depositDays: Iterable<string>, today: string): number {
  const days = new Set(depositDays);
  let d = days.has(today) ? today : shiftDay(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = shiftDay(d, -1);
  }
  return n;
}
