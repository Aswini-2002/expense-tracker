import test from "node:test";
import assert from "node:assert/strict";
import { computeBilling, cycleStartFor, dueDateFor, statementDateFor } from "../src/lib/billing.ts";

const cfg = { statementDay: 20, dueDay: 5, openingBalance: 0, openingDueOn: null };

test("spend on or before the 20th belongs to the cycle closing on the 20th", () => {
  assert.equal(statementDateFor("2026-12-21", 20), "2027-01-20");
  assert.equal(statementDateFor("2027-01-20", 20), "2027-01-20");
  assert.equal(statementDateFor("2027-01-01", 20), "2027-01-20");
});

test("spend after the 20th rolls to the next cycle", () => {
  assert.equal(statementDateFor("2027-01-21", 20), "2027-02-20");
  assert.equal(statementDateFor("2026-12-31", 20), "2027-01-20");
});

test("due date is the 5th after the statement (user's example)", () => {
  assert.equal(dueDateFor("2027-01-20", 5), "2027-02-05"); // 21 Dec - 20 Jan -> 5 Feb
  assert.equal(dueDateFor("2027-02-20", 5), "2027-03-05"); // 21 Jan - 20 Feb -> 5 Mar
});

test("due day later than statement day falls in the same month", () => {
  assert.equal(dueDateFor("2027-01-05", 25), "2027-01-25");
  assert.equal(dueDateFor("2027-01-20", 20), "2027-02-20");
});

test("cycle start is the day after the previous statement", () => {
  assert.equal(cycleStartFor("2027-01-20", 20), "2026-12-21");
  assert.equal(cycleStartFor("2027-03-28", 28), "2027-03-01"); // Feb has 28 days
  assert.equal(cycleStartFor("2028-03-28", 28), "2028-02-29"); // leap year
});

test("no statement day falls back to calendar months", () => {
  assert.equal(statementDateFor("2027-02-10", null), "2027-02-28");
  assert.equal(cycleStartFor("2027-02-28", null), "2027-02-01");
  assert.equal(dueDateFor("2027-02-28", 5), "2027-03-05");
});

test("bills group by cycle and payments clear the oldest bill first", () => {
  const charges = [
    { date: "2026-12-22", amount: 3000 },
    { date: "2027-01-10", amount: 2000 }, // Dec-Jan bill = 5000
    { date: "2027-01-21", amount: 1500 }, // Jan-Feb bill
  ];
  const payments = [{ date: "2027-02-01", amount: 6000 }];
  const b = computeBilling(cfg, charges, payments, "2027-02-02");
  const jan = b.bills.find((x) => x.statementDate === "2027-01-20");
  const feb = b.bills.find((x) => x.statementDate === "2027-02-20");
  assert.equal(jan.amount, 5000);
  assert.equal(jan.dueOn, "2027-02-05");
  assert.equal(jan.status, "paid");
  assert.equal(feb.amount, 1500);
  assert.equal(feb.paid, 1000);
  assert.equal(feb.left, 500);
  assert.equal(feb.status, "open"); // cycle still running
  assert.equal(b.nextBill, null);
  assert.equal(b.outstanding, 500);
});

test("overdue, due soon and upcoming statuses", () => {
  const charges = [{ date: "2026-12-25", amount: 1000 }];
  assert.equal(computeBilling(cfg, charges, [], "2027-02-10").bills.find((x) => x.amount === 1000).status, "overdue");
  assert.equal(computeBilling(cfg, charges, [], "2027-02-02").bills.find((x) => x.amount === 1000).status, "soon");
  assert.equal(computeBilling(cfg, charges, [], "2027-01-25").bills.find((x) => x.amount === 1000).status, "upcoming");
});

test("the statement date itself is still an open cycle; it closes the next day", () => {
  const charges = [{ date: "2027-01-20", amount: 700 }];
  assert.equal(computeBilling(cfg, charges, [], "2027-01-20").current.amount, 700);
  const next = computeBilling(cfg, charges, [], "2027-01-21");
  assert.equal(next.nextBill.amount, 700);
  assert.equal(next.current.amount, 0);
});

test("opening balance is the oldest bill and overpayment becomes credit", () => {
  const c = { ...cfg, openingBalance: 2000, openingDueOn: "2027-01-05" };
  const b = computeBilling(c, [{ date: "2027-01-10", amount: 500 }], [{ date: "2027-01-02", amount: 3000 }], "2027-01-15");
  assert.equal(b.bills.at(-1).kind, "opening");
  assert.equal(b.bills.at(-1).status, "paid");
  assert.equal(b.credit, 500);
  assert.equal(b.outstanding, -500 + 0);
});
