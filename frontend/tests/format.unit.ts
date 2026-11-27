import { test } from "node:test";
import assert from "node:assert/strict";
import { cents, centsOrZero, money, percentage } from "../src/lib/format";
import { inPeriod, validYear } from "../src/lib/period";

test("cents accepts comma or dot, trims and rounds; rejects garbage", () => {
  assert.equal(cents("12,5"), 1250);
  assert.equal(cents(" 12.50 "), 1250);
  assert.equal(cents("0,015"), 2);
  assert.equal(cents(""), 0);
  assert.throws(() => cents("12,5 €"), /importe válido/);
  assert.equal(centsOrZero("12,"), 1200);
  assert.equal(centsOrZero("abc"), 0);
});

test("percentage rounds half up like the server", () => {
  // tax.percentage(5, 10) == 1 and (Decimal(cents)*rate/100) ROUND_HALF_UP
  assert.equal(percentage(5, 10), 1);
  assert.equal(percentage(15, 10), 2);
  assert.equal(percentage(14, 10), 1);
  assert.equal(percentage(100000, 21), 21000);
  assert.equal(percentage(333, 21), 70);
  assert.equal(percentage(-15, 10), -2);
});

test("money formats cents in Spanish euros", () => {
  assert.match(money(123456), /1234,56\s€/);
  assert.match(money(12345678), /123\.456,78\s€/);
  assert.match(money(null), /0,00\s€/);
});

test("periods and years", () => {
  assert.equal(inPeriod("2026-02-14", { year: 2026, quarter: 1 }), true);
  assert.equal(inPeriod("2026-04-01", { year: 2026, quarter: 1 }), false);
  assert.equal(validYear(2026), true);
  assert.equal(validYear(202), false);
});
