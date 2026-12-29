// The chart added to a market's page, recomputed from the raw recordings another way than the model: the open
// interest in coins.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { coinFigures } = await load("src/components/sections/perpetuals/market/charts-model.ts");

for (const file of ["perps/oi-history-BTC-168h-response-2026-12-08.json", "perps/oi-history-xyz-SP500-720h-response-2026-12-08.json"]) {
  const series = answer(file).series.data;
  const figures = coinFigures(series);
  const held = series.oiUnits.flatMap((value, i) => (value === null ? [] : [{ value, time: series.times[i] }]));
  assert.equal(figures.present, held.length, file);
  assert.equal(figures.windowHours, series.times.length);
  assert.deepEqual(figures.values, series.oiUnits);
  assert.deepEqual([figures.first, figures.last], [held[0], held.at(-1)]);
  assert.equal(figures.highest.value, Math.max(...held.map((point) => point.value)));
  assert.equal(figures.lowest.value, Math.min(...held.map((point) => point.value)));
  // Coins times the price of the hour is the dollar figure: the price this implies has to stay a price.
  const prices = series.oiUnits.flatMap((value, i) => (value === null || series.oiUsd[i] === null || value === 0 ? [] : [series.oiUsd[i] / value]));
  assert.ok(Math.max(...prices) / Math.min(...prices) < 2, `${file}: coins and dollars disagree`);
}

// Edges: a perimeter, too few hours, holes and zeros.
const series = (units) => ({ times: units === null ? [0] : units.map((_, i) => i * 3_600_000), oiUsd: [], oiUnits: units });
assert.equal(coinFigures(series(null)), null);
assert.equal(coinFigures(series([])), null);
assert.equal(coinFigures(series([1])), null);
assert.equal(coinFigures(series([1, null, null, null, null, null, 2])), null);
const holed = coinFigures(series([null, 0, 1, null, 2, 3, 5, 4]));
assert.deepEqual([holed.present, holed.first.value, holed.last.value, holed.lowest.value], [6, 0, 4, 0]);
