// The charts of one HIP-3 DEX's page (oracle gap and funding of every market, concentration), recomputed from the
// recorded market rows another way.
import assert from "node:assert/strict";
import { load, answer } from "./load.mjs";

const { marketLanes, concentration, rankMarks, roundUp, symmetricEdge, MIN_LIVE_MARKETS } = await load("src/components/sections/hip3/dex/charts-model.ts");

const close = (a, b, label) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${label}: ${a} against ${b}`);
const rowsOf = (name) => answer(`hip3/${name}.json`).markets.data.rows;

for (const name of ["hip3-dex-xyz-full", "hip3-dex-para-halted-since-SYNTHETIC"]) {
  const rows = rowsOf(name);
  const live = rows.filter((row) => row.status === "live");
  for (const measure of ["gapBp", "fundingYr"]) {
    const view = marketLanes(rows, measure);
    const values = live.map((row) => row[measure]).filter((value) => value !== null);
    assert.equal(view.drawn, values.length, `${name} ${measure}`);
    assert.equal(view.missing, live.length - values.length);
    assert.equal(view.above, values.filter((v) => v > 0).length);
    assert.equal(view.below, values.filter((v) => v < 0).length);
    assert.equal(Math.abs(view.widest.value), Math.max(...values.map(Math.abs)));
    // Every live market is in one lane, its own category's.
    assert.equal(view.lanes.reduce((sum, lane) => sum + lane.points.length, 0), values.length);
    for (const lane of view.lanes) {
      const own = live.filter((row) => (row.category ?? "other") === lane.category && row[measure] !== null).map((row) => row[measure]).sort((a, b) => a - b);
      const mid = own.length % 2 ? own[(own.length - 1) / 2] : (own[own.length / 2 - 1] + own[own.length / 2]) / 2;
      close(lane.median, mid, `${name} ${measure} ${lane.category}`);
      assert.equal(lane.points.length, own.length);
    }
    assert.ok(view.lanes.every((lane, i) => i === 0 || view.lanes[i - 1].points.length >= lane.points.length), "largest lane first");
    // The scale is around zero, holds nine markets in ten, and the rest are counted.
    const [low, high] = view.domain;
    assert.equal(low, -high);
    const inside = values.filter((v) => v >= low && v <= high).length;
    assert.ok(inside >= 0.9 * values.length, `${name} ${measure}: ${inside} of ${values.length} inside ${high}`);
    assert.equal(view.past, values.length - inside);
  }

  const c = concentration(rows);
  for (const [field, ranked] of [["volumeUsd", c.volume], ["oiUsd", c.oi]]) {
    const values = live.map((row) => row[field]).filter((v) => v !== null);
    const total = values.reduce((a, b) => a + b, 0);
    assert.equal(ranked.cumulative.length, values.length);
    // The share of the N largest: what is left once the smallest are taken off the total.
    const ascending = [...values].sort((a, b) => a - b);
    for (const n of [1, 5, 10, values.length]) {
      const rest = ascending.slice(0, values.length - n).reduce((a, b) => a + b, 0);
      close(ranked.cumulative[n - 1], 1 - rest / total, `${name} ${field} top ${n}`);
    }
    close(ranked.cumulative.at(-1), 1, "all of them");
    assert.ok(ranked.cumulative[ranked.half - 1] >= 0.5 - 1e-12 && (ranked.half === 1 || ranked.cumulative[ranked.half - 2] < 0.5));
    assert.equal(live.find((row) => row.name === ranked.names[0])[field], Math.max(...values));
  }
}

// One live market, and a halted DEX: no chart.
for (const name of ["hip3-dex-mkts-one-market", "hip3-dex-hyna-halted"]) {
  assert.equal(marketLanes(rowsOf(name), "gapBp"), null, name);
  assert.equal(marketLanes(rowsOf(name), "fundingYr"), null, name);
  assert.equal(concentration(rowsOf(name)), null, name);
}

// Edges: nothing, four markets against five, a missing value, all at zero, nothing traded.
const market = (i, extra = {}) => ({ id: `d:${i}`, name: `M${i}`, status: "live", category: null, volumeUsd: 1, oiUsd: 1, gapBp: 0, fundingYr: 0, ...extra });
const five = [0, 1, 2, 3, 4].map((i) => market(i));
assert.equal(MIN_LIVE_MARKETS, 5);
assert.equal(marketLanes([], "gapBp"), null);
assert.equal(marketLanes(five.slice(0, 4), "gapBp"), null);
assert.equal(concentration(five.slice(0, 4)), null);
assert.equal(marketLanes([...five.slice(0, 4), market(9, { gapBp: null })], "gapBp"), null);
assert.equal(marketLanes([...five, market(9, { gapBp: null })], "gapBp").missing, 1);
assert.equal(marketLanes([...five, market(9, { status: "halted", gapBp: null })], "gapBp").missing, 0, "a halted market is not missing");
assert.deepEqual(marketLanes(five, "gapBp").domain, [-1, 1]);
assert.equal(marketLanes(five, "gapBp").lanes[0].category, "other");
assert.equal(concentration([0, 1, 2, 3, 4].map((i) => market(i, { volumeUsd: 0 }))), null);
assert.equal(concentration(five).volume.half, 3);
assert.equal(roundUp(29.8), 30);
assert.equal(roundUp(236.5), 250);
close(roundUp(0.3), 0.3, "a small scale");
assert.equal(symmetricEdge([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7]), 8, "all held values at zero: the scale of the whole");
assert.equal(symmetricEdge([]), 1);
assert.deepEqual(rankMarks(128).map((m) => m.label), ["#1", "#25", "#50", "#75", "#100", "#125"]);
assert.deepEqual(rankMarks(5).map((m) => m.index), [0, 1, 2, 3, 4]);
assert.deepEqual(rankMarks(8).map((m) => m.label), ["#1", "#2", "#4", "#6", "#8"]);
for (let markets = 1; markets <= 400; markets++) {
  const marks = rankMarks(markets).map((m) => m.index);
  assert.ok(marks.every((index) => Number.isInteger(index) && index < markets), `whole ranks on the axis of ${markets} markets`);
  assert.ok(marks.length <= 8, `not crowded with ${markets} markets`);
}
