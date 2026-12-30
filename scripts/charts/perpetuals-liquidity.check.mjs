// The Liquidity charts: bids against asks by market, and the spread by weekday and hour.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { depthSides, thinHours, thinStrength, DEPTH_ROWS } = await load("src/components/sections/perpetuals/liquidity/charts-model.ts");

/* Bids against asks, on both recorded scopes. */
for (const file of ["perps/liquidity-top-depth50-response-2026-12-07.json", "perps/liquidity-all-depth50-response-2026-12-07.json"]) {
  const block = answer(file).rows.data;
  const sides = depthSides(block);
  const both = block.rows.filter((row) => row.bands["50"].bid.usd !== null && row.bands["50"].ask.usd !== null);
  assert.equal(sides.withBoth, both.length);
  assert.equal(sides.lacking, block.rows.length - both.length);
  assert.equal(sides.rows.length, Math.min(DEPTH_ROWS, both.length));
  // The deepest: the recorded total of the band, largest first.
  const totals = both.map((row) => row.bands["50"].totalUsd).sort((a, b) => b - a);
  sides.rows.forEach((drawn, i) => {
    const { bid, ask } = block.rows.find((row) => row.id === drawn.id).bands["50"];
    assert.ok(Math.abs(drawn.bidUsd + drawn.askUsd - totals[i]) < 1);
    assert.equal(drawn.bidUsd, bid.usd);
    assert.equal(drawn.askUsd, ask.usd);
    assert.ok(Math.abs(drawn.imbalance - (bid.usd - ask.usd) / (bid.usd + ask.usd)) < 1e-9);
    // Settled means the two ranges do not overlap.
    assert.equal(drawn.settled, !(bid.usd <= (ask.upperUsd ?? ask.usd) && ask.usd <= (bid.upperUsd ?? bid.usd)));
  });
}

/* One side missing: left out and counted. */
const side = (usd) => ({ usd, upperUsd: usd, book: usd === null ? null : "default" });
const row = (id, bid, ask) => ({ id, readAt: 0, bands: { 50: { bid: side(bid), ask: side(ask), imbalance: bid === null || ask === null ? null : (bid - ask) / (bid + ask) } } });
const partial = depthSides({ rows: [row("A", 3, 1), row("B", null, 5), row("C", 2, 2)] });
assert.deepEqual(partial.rows.map((r) => r.id), ["A", "C"]);
assert.equal(partial.lacking, 1);
assert.equal(partial.rows[0].settled, true);
assert.equal(partial.rows[1].settled, false);
assert.deepEqual(depthSides({ rows: [] }).rows, []);

/* The week grid, on the recorded 7 days (the 30 day window has the same shape). */
const series = answer("perps/liquidity-history-BTC-168h-response-2026-12-07.json").series.data;
const facts = thinHours(series);
const HOUR = 3_600_000;
// The other way: hours since a Monday 00:00 UTC (5 January 1970), modulo a week.
const slots = new Map();
series.times.forEach((time, i) => {
  const value = series.spreadBp[i];
  if (value === null) return;
  const slot = Math.floor((time - 4 * 24 * HOUR) / HOUR) % 168;
  slots.set(slot, [...(slots.get(slot) ?? []), value]);
});
const middle = (values) => {
  const s = [...values].sort((a, b) => a - b);
  return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2;
};
assert.equal(facts.present, series.spreadBp.filter((value) => value !== null).length);
assert.equal(facts.hours, series.times.length);
assert.equal(facts.emptyCells, 168 - slots.size);
facts.cells.forEach((day, weekday) =>
  day.forEach((cell, hour) => {
    const values = slots.get(weekday * 24 + hour) ?? [];
    assert.equal(cell.samples, values.length);
    assert.equal(cell.spread, values.length === 0 ? null : middle(values));
  })
);
const medians = [...slots.values()].map(middle);
assert.equal(facts.widest.spread, Math.max(...medians));
assert.equal(facts.tightest.spread, Math.min(...medians));
assert.deepEqual(facts.samples, { least: 1, typical: 1, most: 1 });
assert.ok(medians.filter((value) => value <= facts.full).length >= 0.95 * (medians.length - 1));

/* Edges: nothing, one hour, two samples in one cell, a hole. */
const none = thinHours({ times: [], spreadBp: [] });
assert.equal(none.present, 0);
assert.equal(none.samples, null);
assert.equal(none.widest, null);
assert.equal(none.emptyCells, 168);
const monday = Date.UTC(2026, 11, 7, 13);
const two = thinHours({ times: [monday - 168 * HOUR, monday - HOUR, monday], spreadBp: [1, null, 3] });
assert.deepEqual(two.cells[0][13], { spread: 2, samples: 2 });
assert.deepEqual(two.cells[0][12], { spread: null, samples: 0 });
assert.equal(two.present, 2);
assert.equal(two.emptyCells, 167);
assert.equal(thinStrength(1, 1, 3), 0);
assert.equal(thinStrength(9, 1, 3), 1);
assert.equal(thinStrength(2, 2, 2), 0.5);
