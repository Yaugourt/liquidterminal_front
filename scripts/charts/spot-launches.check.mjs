// The two charts of the Spot Launches tab drawn from the list of sales: the HYPE paid per month and the time into the
// slot. The expected figures are those the back wrote in other blocks of the same recording, or worked out here.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { hypePaidByMonth, oneSaleMonths, slotTimes } = await load("src/components/sections/spot/launches/charts-model.ts");

const close = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const middle = (list) => {
  const up = [...list].sort((a, b) => a - b);
  const low = up.find((value, index) => index + 1 >= up.length / 2);
  const high = [...up].reverse().find((value, index) => index + 1 >= up.length / 2);
  return (low + high) / 2;
};
const HOUR = 3_600_000;
const iso = (at) => new Date(at).toISOString().slice(0, 7);

const data = answer("spot/launches.json");
const { rows, splitAt } = data.sales.data;
const readAt = data.sales.readAt;
const hype = rows.filter((row) => row.currency === "HYPE");

const months = hypePaidByMonth(rows, splitAt, readAt);
// The back's own total of the HYPE era: another addition of the same sales.
const era = data.paid.data.windows.find((window) => window.window === "hype");
assert.ok(close(months.reduce((sum, month) => sum + month.paid, 0), era.totalPaid));
assert.equal(months.reduce((sum, month) => sum + month.sales, 0), era.sales);
assert.equal(Math.max(...months.map((month) => month.largest?.paid ?? 0)), era.highest.paid);
for (const month of months) {
  const own = hype.filter((row) => iso(row.at) === iso(month.month));
  assert.equal(month.sales, own.length, iso(month.month));
  assert.ok(close(month.paid, own.reduce((sum, row) => sum + row.paid, 0)), iso(month.month));
}
assert.equal(iso(months[0].month), iso(splitAt));
assert.equal(iso(months.at(-1).month), iso(readAt));
assert.ok(months.every((month, index) => index === 0 || (new Date(month.month).getUTCMonth() + 11) % 12 === new Date(months[index - 1].month).getUTCMonth()), "no month skipped");
assert.deepEqual(months.map((month) => month.partial), months.map((_, index) => index === 0 || index === months.length - 1));
assert.deepEqual(oneSaleMonths(months), months.filter((month) => month.sales > 1 && month.largest.paid * 2 >= month.paid));

const floor = data.slots.data.floorHype;
const times = slotTimes(rows, floor);
assert.equal(times.drawn + times.offRule + times.noSlot, hype.length, "every sale in HYPE is drawn or counted");
assert.equal(times.offRule, hype.filter((row) => row.slot?.offRule).length);
const kept = hype.filter((row) => row.slot && !row.slot.offRule);
assert.equal(times.drawn, kept.length);
assert.equal(times.falling.sales + times.atFloor.sales, kept.length);
const hours = (list) => list.map((row) => (row.at - row.slot.startAt) / HOUR);
// The time into the slot, worked from the two instants rather than the back's `soldAfterMs`.
assert.ok(Math.abs(times.falling.median - middle(hours(kept.filter((row) => row.slot.startHype > floor)))) < 1e-6);
assert.ok(Math.abs(times.atFloor.median - middle(hours(kept.filter((row) => row.slot.startHype <= floor)))) < 1e-6);
const quarterOf = (at) => `${new Date(at).getUTCFullYear()}-${Math.ceil((new Date(at).getUTCMonth() + 1) / 3)}`;
for (const quarter of times.quarters) {
  const own = kept.filter((row) => quarterOf(row.at) === quarterOf(quarter.quarter));
  assert.equal(quarter.sales.length, own.length, quarterOf(quarter.quarter));
  assert.ok(Math.abs(quarter.median - middle(hours(own.filter((row) => row.slot.startHype > floor)))) < 1e-6, quarterOf(quarter.quarter));
  assert.ok(quarter.sales.every((one) => one.hours >= 0 && one.hours <= 31));
}
assert.ok(times.quarters.every((quarter, index) => index === 0 || times.quarters[index - 1].quarter < quarter.quarter));

// Edges: no sale, only USDC, one sale, an empty month, a sale off the rule, one with no slot, no floor.
assert.deepEqual(hypePaidByMonth([], splitAt, readAt), []);
assert.deepEqual(hypePaidByMonth([{ currency: "USDC", at: splitAt, paid: 9 }], splitAt, readAt), []);
const sale = (over) => ({ currency: "HYPE", at: Date.UTC(2026, 0, 15), paid: 500, slot: { soldAfterMs: 2 * HOUR, startHype: 1000, offRule: false }, ...over });
const gap = hypePaidByMonth([sale({}), sale({ at: Date.UTC(2026, 2, 2), paid: 700 })], Date.UTC(2026, 0, 1), Date.UTC(2026, 2, 20));
assert.deepEqual(gap.map((month) => [month.paid, month.sales, month.partial]), [[500, 1, false], [0, 0, false], [700, 1, true]]);
assert.equal(oneSaleMonths(gap).length, 0, "a month with its only sale is not named");
const edge = slotTimes([sale({}), sale({ slot: { soldAfterMs: HOUR, startHype: null, offRule: true } }), sale({ slot: null }), sale({ slot: { soldAfterMs: 4 * HOUR, startHype: 500, offRule: false } })], 500);
assert.deepEqual([edge.drawn, edge.offRule, edge.noSlot, edge.falling.median, edge.atFloor.median], [2, 1, 1, 2, 4]);
assert.equal(slotTimes([sale({})], null).quarters[0].median, 2, "without the floor the median is of every sale");
assert.equal(slotTimes([sale({ slot: { soldAfterMs: HOUR, startHype: 500, offRule: false } })], 500).quarters[0].median, null);
assert.deepEqual(slotTimes([], 500).quarters, []);
