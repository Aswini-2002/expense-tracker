import test from "node:test";
import assert from "node:assert/strict";
import { POOL_TOTAL, dayNumber, expectedBy, monthExpected, streak, suggestCombo } from "../src/lib/challenge.ts";

test("the full pool is worth 66,795", () => {
  assert.equal(POOL_TOTAL, 66795);
  assert.equal(expectedBy(365), 66795);
  assert.equal(expectedBy(100), 5050);
  assert.equal(expectedBy(0), 0);
  assert.equal(expectedBy(-5), 0);
  assert.equal(expectedBy(999), 66795);
});

test("day numbers count from the start date", () => {
  assert.equal(dayNumber("2027-01-01", "2027-01-01"), 1);
  assert.equal(dayNumber("2027-01-01", "2027-12-31"), 365);
  assert.equal(dayNumber("2027-01-01", "2026-12-26"), -5);
});

test("a month's ask is the sum of its day numbers", () => {
  assert.equal(monthExpected("2027-01-01", "2027-01"), 496); // 1..31
  assert.equal(monthExpected("2027-01-01", "2027-02"), (59 * 60) / 2 - 496); // 32..59
  assert.equal(monthExpected("2027-01-01", "2027-12"), 66795 - (334 * 335) / 2); // 335..365
  assert.equal(monthExpected("2027-01-01", "2026-12"), 0);
  assert.equal(monthExpected("2027-01-01", "2028-01"), 0);
});

test("all months of the year add up to the whole pool", () => {
  let total = 0;
  for (let m = 1; m <= 12; m++) total += monthExpected("2027-01-01", `2027-${String(m).padStart(2, "0")}`);
  assert.equal(total, 66795);
});

test("combo: exact sums from a full pool", () => {
  const all = Array.from({ length: 365 }, (_, i) => i + 1);
  for (const t of [1, 7, 500, 1000, 12345, 66795]) {
    const r = suggestCombo(all, t);
    assert.equal(r.exact, true);
    assert.equal(r.numbers.reduce((s, n) => s + n, 0), t);
    assert.equal(new Set(r.numbers).size, r.numbers.length);
  }
});

test("combo: finds an exact answer when greedy would fail", () => {
  // greedy takes 6 then needs 4 (unavailable); 5+4+... : target 9 = 4+5
  const r = suggestCombo([4, 5, 6], 9);
  assert.equal(r.exact, true);
  assert.deepEqual(r.numbers, [4, 5]);
});

test("combo: closest sum that does not exceed the target", () => {
  const r = suggestCombo([10, 20], 25);
  assert.equal(r.exact, false);
  assert.equal(r.sum, 20);
  assert.deepEqual(r.numbers, [20]);
});

test("combo: target above everything unused takes everything", () => {
  const r = suggestCombo([3, 4], 100);
  assert.deepEqual(r.numbers, [3, 4]);
  assert.equal(r.exact, false);
});

test("combo only uses numbers it was given", () => {
  const unused = [2, 3, 5, 8, 13];
  const r = suggestCombo(unused, 18);
  assert.equal(r.exact, true);
  assert.ok(r.numbers.every((n) => unused.includes(n)));
});

test("streak counts back from today, or from yesterday if today is empty", () => {
  assert.equal(streak(["2027-01-03", "2027-01-02", "2027-01-01"], "2027-01-03"), 3);
  assert.equal(streak(["2027-01-02", "2027-01-01"], "2027-01-03"), 2);
  assert.equal(streak(["2027-01-01"], "2027-01-03"), 0);
  assert.equal(streak(["2027-01-03", "2027-01-01"], "2027-01-03"), 1);
});
