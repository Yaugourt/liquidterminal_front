// The Liquidations charts: events per period, and events against dollars by size.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { countTimeline, markEvery, sizeMirror } = await load("src/components/sections/perpetuals/liquidations/charts-model.ts");

const data = answer("perps/liquidations-response-2026-12-08.json");
const chart = data.chart.data;
const classes = data.classes.data;
const facts = countTimeline(chart);

// The other way: straight off the recorded buckets.
const stepMs = chart.stepMinutes * 60_000;
assert.equal(facts.bars.length, chart.buckets.length);
chart.buckets.forEach((bucket, i) => {
  const bar = facts.bars[i];
  assert.equal(bar.events, bucket.longCount + bucket.shortCount);
  assert.equal(bar.usd, bucket.longUsd + bucket.shortUsd);
  // Cut by the start of the window, or still running at its end.
  assert.equal(bar.complete, !(bucket.t < chart.fromMs || bucket.t + stepMs > chart.toMs));
});
const whole = chart.buckets.filter((bucket) => bucket.t >= chart.fromMs && bucket.t + stepMs <= chart.toMs);
assert.equal(facts.completeBars, whole.length);
assert.equal(facts.most.events, Math.max(...whole.map((bucket) => bucket.longCount + bucket.shortCount)));
const richest = [...whole].sort((a, b) => b.longUsd + b.shortUsd - a.longUsd - a.shortUsd)[0];
assert.equal(facts.costliest.t, richest.t);
assert.equal(facts.costliest.events, richest.longCount + richest.shortCount);
const counts = whole.map((bucket) => bucket.longCount + bucket.shortCount).sort((a, b) => a - b);
assert.equal(facts.median, (counts[(counts.length - 1) >> 1] + counts[counts.length >> 1]) / 2);
// Every event of the window is in a bar or in the "without a side" count: the same total as the headline.
assert.equal(facts.bars.reduce((sum, bar) => sum + bar.events, 0) + facts.noSide, data.totals.data.events);

// Marks: 30 minute bars over 24 hours are labelled every 6 hours; 4 hour bars over 7 days every day.
assert.equal(markEvery(30, 49), 12);
assert.equal(markEvery(240, 43), 6);
assert.equal(markEvery(1, 61), 15);
assert.equal(markEvery(1440, 31), 7);

// By size: the shares the backend sends, recomputed from its own counts and amounts.
const mirror = sizeMirror(classes);
const events = classes.rows.reduce((sum, row) => sum + row.events, 0);
const usd = classes.rows.reduce((sum, row) => sum + row.volumeUsd, 0);
assert.equal(mirror.events, data.totals.data.events);
mirror.rows.forEach((row, i) => {
  assert.ok(Math.abs(row.eventShare - classes.rows[i].events / events) < 1e-12);
  assert.ok(Math.abs(row.usdShare - classes.rows[i].volumeUsd / usd) < 1e-9);
});
const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
assert.ok(Math.abs(mirror.small.eventShare - sum(classes.rows.slice(0, 3), "shareOfEvents")) < 1e-12);
assert.ok(Math.abs(mirror.small.usdShare - sum(classes.rows.slice(0, 3), "shareOfVolume")) < 1e-9);
assert.ok(Math.abs(mirror.large.eventShare - sum(classes.rows.slice(5), "shareOfEvents")) < 1e-12);
assert.ok(Math.abs(mirror.large.usdShare - sum(classes.rows.slice(5), "shareOfVolume")) < 1e-9);

// Edges: nothing, a single partial bar, other bounds.
const none = countTimeline({ stepMinutes: 30, fromMs: 0, toMs: 0, buckets: [] });
assert.deepEqual([none.bars.length, none.median, none.most, none.costliest], [0, null, null, null]);
const bucket = { t: 0, longUsd: 5, shortUsd: 0, noSideUsd: 1, longCount: 1, shortCount: 0, noSideCount: 2 };
const one = countTimeline({ stepMinutes: 30, fromMs: 1, toMs: 10, buckets: [bucket] });
assert.deepEqual([one.completeBars, one.most, one.noSide, one.bars[0].events], [0, null, 2, 1]);
const empty = sizeMirror({ boundsUsd: [10], rows: [{ fromUsd: 0, toUsd: 10, events: 0, volumeUsd: 0, largestUsd: null, shareOfEvents: null, shareOfVolume: null }] });
assert.deepEqual([empty.events, empty.small, empty.large], [0, null, null]);
