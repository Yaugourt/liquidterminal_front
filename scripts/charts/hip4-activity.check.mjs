// HIP-4 Activity: the ratios, the concentration curve and the shares by size, recomputed from the recorded answers
// another way than the model (from the sums and from the contracts, not from the model's own helpers).
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const m = await load("src/components/sections/hip4/activity/charts-model.ts");
const near = (a, b, what, slack = 1e-9) => assert.ok(Math.abs(a - b) <= slack * Math.max(1, Math.abs(b)), `${what}: ${a} is not ${b}`);
const DAY = 86_400_000;

const history = answer("hip4/activity-history-normal.json").days.data;
const points = history.points;
const perFill = m.buyPerFill(points);
const fees = m.feesPerTenThousand(points);
const span = (points.at(-1).at - points[0].at) / DAY + 1;
for (const series of [perFill, fees]) {
  assert.equal(series.days.length, span);
  assert.equal(series.drawn + series.missing + series.undivided, span);
  assert.equal(series.missing, history.missingDays);
}
// Value times divisor gives back the sum it was made from.
for (const point of points) {
  const slot = (point.at - points[0].at) / DAY;
  near(perFill.days[slot].value * point.fills, point.buyNotionalUsdc, `per fill ${slot}`);
  near((fees.days[slot].value * point.buyNotionalUsdc) / 10_000, point.feesUsdc, `fees ${slot}`);
}
assert.equal(m.stepSlots(history.steps, perFill.days).length, history.steps.length);
for (const step of m.stepSlots(history.steps, perFill.days)) assert.equal(points[0].at + step.index * DAY, step.at);
for (const mark of m.monthMarks(perFill.days)) assert.equal(new Date(perFill.days[mark.index].at).getUTCDate(), 1);
assert.equal(m.monthMarks(perFill.days).length, new Set(points.map((p) => new Date(p.at).toISOString().slice(0, 7))).size - (new Date(points[0].at).getUTCDate() === 1 ? 0 : 1));

const day = (at, fills, buyNotionalUsdc, feesUsdc) => ({ at: at * DAY, fills, buyNotionalUsdc, feesUsdc, users: 1 });
// A hole stays a gap, a day with nothing to divide by too; neither is a 0. A true 0 above the line stays 0.
const holes = m.buyPerFill([day(0, 4, 8, 1), day(2, 0, 0, 0), day(3, 5, 0, 0)]);
assert.deepEqual(holes.days.map((d) => d.value), [2, null, null, 0]);
assert.deepEqual([holes.drawn, holes.missing, holes.undivided], [2, 1, 1]);
assert.equal(m.buyPerFill([]).days.length, 0);
assert.equal(m.feesPerTenThousand([day(0, 1, 20_000, 14)]).days[0].value, 7);

const activity = answer("hip4/activity-normal.json");
const rows = activity.mostTraded.data.rows;
const curve = m.concentration(rows);
assert.equal(curve.length, rows.length);
// The back's cumulative share against a running sum of its own contracts over all contracts of the Where block.
const all = activity.where.data.contracts24h;
let held = 0;
rows.forEach((row, index) => {
  held += row.contracts24h;
  near(curve[index].cumulative, held / all, `rank ${index + 1}`);
});
let count = 0;
for (let sum = 0; sum < all / 2; count++) sum += rows[count].contracts24h;
assert.equal(m.ranksToHold(curve, 0.5), count);
assert.equal(m.ranksToHold(curve, 0.999), null);
assert.equal(m.concentration([]).length, 0);
assert.equal(m.concentration([{ ...rows[0] }, { ...rows[1], cumulativeShare: null }, rows[2]]).length, 1);

const sizes = activity.sizes.data;
const shares = m.sizeShares(sizes);
assert.equal(shares.length, sizes.classes.length);
const fills = sizes.classes.reduce((sum, c) => sum + c.fills, 0);
const contracts = sizes.classes.reduce((sum, c) => sum + c.contracts, 0);
assert.equal(fills, sizes.fills);
assert.equal(contracts, sizes.contracts);
shares.forEach((share, index) => {
  near(share.fills, sizes.classes[index].fills / fills, `fills ${index}`);
  near(share.contracts, sizes.classes[index].contracts / contracts, `contracts ${index}`);
});
// The empty class stays at a true 0; a cold start and a count under the floor draw nothing.
assert.deepEqual([shares.at(-1).fills, shares.at(-1).contracts], [0, 0]);
assert.equal(m.sizeShares(answer("hip4/activity-cold-start.json").sizes.data).length, 0);
assert.equal(m.sizeShares({ ...sizes, fills: m.SIZE_FLOOR - 1 }).length, 0);
assert.equal(m.sizeShares({ ...sizes, fills: m.SIZE_FLOOR }).length, sizes.classes.length);
