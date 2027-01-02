// The chart added to the Perpetuals Overview, recomputed from the raw recording another way than the model: the spot
// share of each day's fees.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { spotShare } = await load("src/components/sections/perpetuals/overview/charts-model.ts");

const block = answer("perps/overview-response-2026-11-21.json").revenue.data;
const facts = spotShare(block);
assert.equal(facts.days.length, 30);
assert.equal(facts.days[0].day, block.coverage.from);
assert.equal(facts.days.at(-1).day, block.coverage.to);
assert.equal(facts.present, block.daily.filter((day) => day.spot !== null && day.fees > 0).length);
for (const day of block.daily) {
  const drawn = facts.days.find((entry) => entry.day === day.day);
  if (day.spot === null) assert.equal(drawn.share, null);
  else assert.ok(Math.abs(drawn.share * day.fees - day.spot) < 1e-6, day.day);
}
const shares = block.daily.filter((day) => day.spot !== null).map((day) => day.spot / day.fees);
assert.equal(facts.highest.share, Math.max(...shares));
assert.equal(facts.lowest.share, Math.min(...shares));
assert.ok(Math.abs(facts.change - (shares.at(-1) - shares[0])) < 1e-12);
assert.equal(facts.nearest, block.daily.filter((day) => day.quality === "nearest" && day.spot !== null).length);

// Edges: a missing day, a day with no spot figure, a day with no fees, one day, none.
const day = (date, fees, spot, quality = "exact") => ({ day: date, fees, spot, perp: null, hip3: null, quality });
const span = (from, to) => ({ from, to, days: 0, missing: [] });
const holed = spotShare({ coverage: span("2026-01-01", "2026-01-05"), daily: [day("2026-01-01", 10, 2), day("2026-01-03", 10, null), day("2026-01-04", 0, 0), day("2026-01-05", 8, 2, "nearest")] });
assert.deepEqual(holed.days.map((entry) => entry.share), [0.2, null, null, null, 0.25]);
assert.deepEqual([holed.present, holed.nearest], [2, 1]);
assert.ok(Math.abs(holed.change - 0.05) < 1e-12);
const one = spotShare({ coverage: span("2026-01-01", "2026-01-01"), daily: [day("2026-01-01", 10, 1)] });
assert.deepEqual([one.present, one.change, one.first.share, one.last.share], [1, null, 0.1, 0.1]);
const none = spotShare({ coverage: span("2026-01-01", "2026-01-02"), daily: [] });
assert.deepEqual([none.present, none.first, none.highest, none.change, none.days.length], [0, null, null, null, 2]);
