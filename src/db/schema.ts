import {
  date,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  serial,
  unique,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  emoji: text("emoji").notNull().default("🧾"),
  color: text("color").notNull().default("#6366f1"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const creditCards = pgTable("credit_cards", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  emoji: text("emoji").notNull().default("💳"),
  color: text("color").notNull().default("#257de0"),
  creditLimit: numeric("credit_limit", { precision: 12, scale: 2 }),
  statementDay: integer("statement_day"), // cycle closes on this day each month (1-28); null = calendar months
  dueDay: integer("due_day"), // bill is due on the first such day after the statement (1-28)
  // Amount already owed when you started tracking this card
  openingBalance: numeric("opening_balance", { precision: 12, scale: 2 }).notNull().default("0"),
  openingDueOn: date("opening_due_on", { mode: "string" }), // due date of that opening balance
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const expenses = pgTable(
  "expenses",
  {
    id: serial("id").primaryKey(),
    // Calendar day as 'YYYY-MM-DD' (no timezone shifting)
    spentOn: date("spent_on", { mode: "string" }).notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    // Set when the expense was put on a credit card
    cardId: integer("card_id").references(() => creditCards.id, { onDelete: "set null" }),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("expenses_spent_on_idx").on(t.spentOn), index("expenses_card_idx").on(t.cardId)],
);

// One budget per month ('YYYY-MM'). A month without its own row inherits the latest earlier one.
export const budgets = pgTable("budgets", {
  month: text("month").primaryKey(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
});

// Monthly plan lines. A line is active from startMonth through endMonth (inclusive, null = ongoing),
// so setting it once carries forward every month and edits never rewrite past months.
export const planItems = pgTable("plan_items", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(), // 'income' | 'fixed' | 'saving'
  label: text("label").notNull(),
  emoji: text("emoji").notNull().default("💰"),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  startMonth: text("start_month").notNull(),
  endMonth: text("end_month"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// "Paid" (fixed) / "transferred" (saving) ticks, per line per month
export const planChecks = pgTable(
  "plan_checks",
  {
    itemId: integer("item_id")
      .notNull()
      .references(() => planItems.id, { onDelete: "cascade" }),
    month: text("month").notNull(),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.month] })],
);

// Money paid towards a card's bill. Not an expense: the spending was counted when it was charged.
export const cardPayments = pgTable("card_payments", {
  id: serial("id").primaryKey(),
  cardId: integer("card_id")
    .notNull()
    .references(() => creditCards.id, { onDelete: "cascade" }),
  paidOn: date("paid_on", { mode: "string" }).notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Extra money received on a specific day (a friend paying you back, a refund, a gift, freelance...).
// Not an expense, and separate from the salary in the monthly plan.
export const incomeEntries = pgTable(
  "income_entries",
  {
    id: serial("id").primaryKey(),
    receivedOn: date("received_on", { mode: "string" }).notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    source: text("source").notNull(), // who / what it was from
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("income_received_on_idx").on(t.receivedOn)],
);

// The 365-day savings challenge. Saving number n means saving n x unitAmount.
export const savingsChallenges = pgTable("savings_challenges", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().default("365-day challenge"),
  startDate: date("start_date", { mode: "string" }).notNull(), // day 1
  unitAmount: numeric("unit_amount", { precision: 10, scale: 2 }).notNull().default("1"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const challengeDeposits = pgTable(
  "challenge_deposits",
  {
    id: serial("id").primaryKey(),
    challengeId: integer("challenge_id")
      .notNull()
      .references(() => savingsChallenges.id, { onDelete: "cascade" }),
    number: integer("number").notNull(), // 1..365, each can be saved once
    savedOn: date("saved_on", { mode: "string" }).notNull(),
    destination: text("destination").notNull().default(""), // where the money went (optional)
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [unique("challenge_number_uq").on(t.challengeId, t.number)],
);

export type Category = typeof categories.$inferSelect;
export type Expense = typeof expenses.$inferSelect;

export type PlanItemRow = typeof planItems.$inferSelect;
export type CreditCard = typeof creditCards.$inferSelect;
