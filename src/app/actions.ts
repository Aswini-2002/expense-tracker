"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { budgets, cardPayments, categories, challengeDeposits, creditCards, expenses, incomeEntries, planChecks, planItems, savingsChallenges } from "@/db/schema";
import { AUTH_COOKIE, passcodeMatches, sessionToken } from "@/lib/auth";
import { POOL, dayNumber } from "@/lib/challenge";
import { isDay, isMonth, shiftMonth, todayStr } from "@/lib/dates";

function refresh() {
  revalidatePath("/", "layout");
}

function parseAmount(v: FormDataEntryValue | null): string {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > 1e9) throw new Error("Enter a valid amount");
  return n.toFixed(2);
}

export async function addExpense(formData: FormData) {
  const day = formData.get("date");
  if (!isDay(day)) throw new Error("Invalid date");
  const cat = Number(formData.get("categoryId"));
  const card = Number(formData.get("cardId"));
  await db.insert(expenses).values({
    spentOn: day,
    amount: parseAmount(formData.get("amount")),
    categoryId: Number.isInteger(cat) && cat > 0 ? cat : null,
    cardId: Number.isInteger(card) && card > 0 ? card : null,
    note: String(formData.get("note") ?? "").trim().slice(0, 200),
  });
  refresh();
}

export async function deleteExpense(id: number) {
  await db.delete(expenses).where(eq(expenses.id, id));
  refresh();
}

export async function setBudget(formData: FormData) {
  const month = formData.get("month");
  if (!isMonth(month)) throw new Error("Invalid month");
  await db
    .insert(budgets)
    .values({ month, amount: parseAmount(formData.get("amount")) })
    .onConflictDoUpdate({ target: budgets.month, set: { amount: parseAmount(formData.get("amount")) } });
  refresh();
}

export async function addCategory(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 40);
  if (!name) throw new Error("Name required");
  const emoji = String(formData.get("emoji") ?? "").trim().slice(0, 8) || "🧾";
  const color = String(formData.get("color") ?? "#64748b");
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error("Invalid colour");
  await db.insert(categories).values({ name, emoji, color }).onConflictDoNothing();
  refresh();
}

export async function deleteCategory(id: number) {
  await db.delete(categories).where(eq(categories.id, id));
  refresh();
}

const KINDS = ["income", "fixed", "saving"] as const;

/**
 * Create or edit a plan line from `month` onward.
 * Editing a line that started in an earlier month ends the old one last month and starts a new one,
 * so past months keep the numbers they had.
 */
export async function savePlanItem(formData: FormData) {
  const month = formData.get("month");
  if (!isMonth(month)) throw new Error("Invalid month");
  const kind = String(formData.get("kind"));
  if (!(KINDS as readonly string[]).includes(kind)) throw new Error("Invalid kind");
  const label = String(formData.get("label") ?? "").trim().slice(0, 40);
  if (!label) throw new Error("Name required");
  const emoji = String(formData.get("emoji") ?? "").trim().slice(0, 8) || (kind === "income" ? "💼" : kind === "saving" ? "🐖" : "📌");
  const amount = parseAmount(formData.get("amount"));
  const once = formData.get("once") === "on";
  const id = Number(formData.get("id")) || null;

  if (!id) {
    await db.insert(planItems).values({ kind, label, emoji, amount, startMonth: month, endMonth: once ? month : null });
  } else {
    const [old] = await db.select().from(planItems).where(eq(planItems.id, id));
    if (!old) throw new Error("Not found");
    if (old.startMonth >= month || old.startMonth === old.endMonth) {
      await db.update(planItems).set({ label, emoji, amount }).where(eq(planItems.id, id));
    } else {
      await db.update(planItems).set({ endMonth: shiftMonth(month, -1) }).where(eq(planItems.id, id));
      await db.insert(planItems).values({
        kind: old.kind,
        label,
        emoji,
        amount,
        startMonth: month,
        endMonth: once ? month : old.endMonth,
      });
      if (once && old.endMonth !== month) {
        // "This month only" on a recurring line: it resumes afterwards with its previous values
        await db.insert(planItems).values({
          kind: old.kind,
          label: old.label,
          emoji: old.emoji,
          amount: old.amount,
          startMonth: shiftMonth(month, 1),
          endMonth: old.endMonth,
        });
      }
    }
  }
  refresh();
}

/** Remove a plan line from `month` onward (earlier months keep it). */
export async function deletePlanItem(id: number, month: string) {
  if (!isMonth(month)) throw new Error("Invalid month");
  const [old] = await db.select().from(planItems).where(eq(planItems.id, id));
  if (!old) return;
  if (old.startMonth >= month) {
    await db.delete(planItems).where(eq(planItems.id, id));
  } else {
    await db.update(planItems).set({ endMonth: shiftMonth(month, -1) }).where(eq(planItems.id, id));
  }
  refresh();
}

/** Tick / untick a line as paid (fixed) or transferred (saving) for one month. */
export async function togglePlanCheck(itemId: number, month: string) {
  if (!isMonth(month)) throw new Error("Invalid month");
  const where = and(eq(planChecks.itemId, itemId), eq(planChecks.month, month));
  const [hit] = await db.select().from(planChecks).where(where);
  if (hit) await db.delete(planChecks).where(where);
  else await db.insert(planChecks).values({ itemId, month });
  refresh();
}

function optionalAmount(v: FormDataEntryValue | null): string | null {
  if (v === null || String(v).trim() === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1e10) throw new Error("Invalid amount");
  return n.toFixed(2);
}

export async function saveCard(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 40);
  if (!name) throw new Error("Name required");
  const emoji = String(formData.get("emoji") ?? "").trim().slice(0, 8) || "💳";
  const color = String(formData.get("color") ?? "#257de0");
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error("Invalid colour");
  const dayOrNull = (key: string) => {
    const raw = String(formData.get(key) ?? "").trim();
    if (raw === "") return null;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > 28) throw new Error("Days must be between 1 and 28");
    return n;
  };
  const dueDay = dayOrNull("dueDay");
  const statementDay = dayOrNull("statementDay");
  const openingDueRaw = String(formData.get("openingDueOn") ?? "").trim();
  if (openingDueRaw !== "" && !isDay(openingDueRaw)) throw new Error("Invalid date");
  const values = {
    name,
    emoji,
    color,
    dueDay,
    statementDay,
    openingDueOn: openingDueRaw === "" ? null : openingDueRaw,
    creditLimit: optionalAmount(formData.get("creditLimit")),
    openingBalance: optionalAmount(formData.get("openingBalance")) ?? "0.00",
  };
  const id = Number(formData.get("id")) || null;
  if (id) await db.update(creditCards).set(values).where(eq(creditCards.id, id));
  else await db.insert(creditCards).values(values);
  refresh();
}

export async function deleteCard(id: number) {
  await db.delete(creditCards).where(eq(creditCards.id, id));
  refresh();
  redirect("/cards");
}

export async function addCardPayment(formData: FormData) {
  const day = formData.get("date");
  if (!isDay(day)) throw new Error("Invalid date");
  const cardId = Number(formData.get("cardId"));
  if (!Number.isInteger(cardId) || cardId < 1) throw new Error("Invalid card");
  await db.insert(cardPayments).values({
    cardId,
    paidOn: day,
    amount: parseAmount(formData.get("amount")),
    note: String(formData.get("note") ?? "").trim().slice(0, 200),
  });
  refresh();
}

export async function deleteCardPayment(id: number) {
  await db.delete(cardPayments).where(eq(cardPayments.id, id));
  refresh();
}

export async function addIncome(formData: FormData) {
  const day = formData.get("date");
  if (!isDay(day)) throw new Error("Invalid date");
  const source = String(formData.get("source") ?? "").trim().slice(0, 60);
  if (!source) throw new Error("Say who it was from");
  await db.insert(incomeEntries).values({
    receivedOn: day,
    amount: parseAmount(formData.get("amount")),
    source,
    note: String(formData.get("note") ?? "").trim().slice(0, 200),
  });
  refresh();
}

export async function deleteIncome(id: number) {
  await db.delete(incomeEntries).where(eq(incomeEntries.id, id));
  refresh();
}

async function challengeId() {
  const [c] = await db.select().from(savingsChallenges).orderBy(savingsChallenges.id).limit(1);
  if (!c) throw new Error("No challenge yet");
  return c;
}

export async function startChallenge(formData: FormData) {
  const start = formData.get("startDate");
  if (!isDay(start)) throw new Error("Invalid start date");
  const unit = Number(formData.get("unit") || 1);
  if (!Number.isFinite(unit) || unit <= 0 || unit > 1000) throw new Error("Invalid amount");
  const [existing] = await db.select().from(savingsChallenges).limit(1);
  if (existing) await db.update(savingsChallenges).set({ startDate: start, unitAmount: unit.toFixed(2) }).where(eq(savingsChallenges.id, existing.id));
  else await db.insert(savingsChallenges).values({ startDate: start, unitAmount: unit.toFixed(2) });
  refresh();
}

/** Mark numbers as saved (each number once). */
export async function saveDeposits(numbers: number[], date: string, destination: string) {
  if (!isDay(date)) throw new Error("Invalid date");
  const nums = [...new Set(numbers)];
  if (nums.length === 0 || nums.length > POOL || nums.some((n) => !Number.isInteger(n) || n < 1 || n > POOL)) throw new Error("Invalid numbers");
  const c = await challengeId();
  await db
    .insert(challengeDeposits)
    .values(nums.map((number) => ({ challengeId: c.id, number, savedOn: date, destination: destination.trim().slice(0, 40) })))
    .onConflictDoNothing();
  refresh();
}

export async function removeDeposit(number: number) {
  const c = await challengeId();
  await db.delete(challengeDeposits).where(and(eq(challengeDeposits.challengeId, c.id), eq(challengeDeposits.number, number)));
  refresh();
}

/** One-tap: save today's number (day N of the challenge). */
export async function saveTodayNumber() {
  const c = await challengeId();
  const today = todayStr();
  const n = dayNumber(c.startDate, today);
  if (n < 1 || n > POOL) throw new Error("No number for today");
  await db.insert(challengeDeposits).values({ challengeId: c.id, number: n, savedOn: today, destination: "" }).onConflictDoNothing();
  refresh();
}

export async function login(_prev: string | null, formData: FormData): Promise<string | null> {
  const ok = await passcodeMatches(String(formData.get("passcode") ?? ""));
  if (!ok) return "Wrong passcode";
  (await cookies()).set(AUTH_COOKIE, await sessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(AUTH_COOKIE);
  redirect("/login");
}
