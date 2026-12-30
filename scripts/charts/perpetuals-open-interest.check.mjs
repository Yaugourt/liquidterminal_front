// The two charts added to the Perpetuals Open interest tab, recomputed from the raw recordings another way than the
// model: turnover by category and the HIP-3 share of open interest.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { turnover, hip3Share, TURNOVER_FLOOR_USD, LANE_MIN, SMALL_LANE } = await load("src/components/sections/perpetuals/open-interest/charts-model.ts");
const close = (got, want, what) => assert.ok(Math.abs(got - want) < 1e-9 * Math.max(1, Math.abs(want)), `${what}: ${got} instead of ${want}`);

const rows = answer("perps/oi-response-2026-12-08.json").markets.data.rows;
const facts = turnover(rows);
const kept = rows.filter((row) => row.oiUsd >= TURNOVER_FLOOR_USD && row.volumeOverOi !== null);
const dots = facts.lanes.flatMap((lane) => lane.dots);
assert.equal(facts.drawn, kept.length);
assert.equal(dots.length, kept.length);
assert.equal(new Set(dots.map((dot) => dot.id)).size, kept.length);
assert.equal(facts.under, rows.filter((row) => row.volumeOverOi !== null && row.oiUsd !== null && row.oiUsd < TURNOVER_FLOOR_USD).length);
// The ratio drawn is the row's volume over its open interest.
for (const dot of dots) {
  const row = rows.find((candidate) => candidate.id === dot.id);
  assert.ok(Math.abs(dot.ratio - row.volume24hUsd / row.oiUsd) < 1e-3 * Math.max(1, dot.ratio), dot.id);
}
const counts = {};
for (const row of kept) counts[row.category ?? "other"] = (counts[row.category ?? "other"] ?? 0) + 1;
for (const lane of facts.lanes) {
  if (lane.key === SMALL_LANE) assert.equal(lane.dots.length, facts.merged.reduce((sum, key) => sum + counts[key], 0));
  else assert.equal(lane.dots.length, counts[lane.key]);
  // The middle market: no more than half of the others on each side.
  const half = lane.dots.length / 2;
  assert.ok(lane.dots.filter((dot) => dot.ratio < lane.median).length <= half && lane.dots.filter((dot) => dot.ratio > lane.median).length <= half);
}
assert.ok(facts.merged.every((key) => counts[key] < LANE_MIN));
assert.equal(facts.outside, kept.filter((row) => row.volumeOverOi > facts.scaleTo).length);
assert.ok(facts.outside <= kept.length * 0.05);

const native = answer("perps/oi-history-native-168h-response-2026-12-08.json").series.data;
const hip3 = answer("perps/oi-history-hip3-168h-response-2026-12-08.json").series.data;
const all = answer("perps/oi-history-all-168h-response-2026-12-08.json").series.data;
const share = hip3Share(native, hip3);
assert.equal(share.times.length, 168);
// The other way: HIP-3 over the "All" series of the same hours, which is the two perimeters together.
let compared = 0;
share.times.forEach((time, index) => {
  const whole = all.oiUsd[all.times.indexOf(time)];
  const part = hip3.oiUsd[hip3.times.indexOf(time)];
  if (share.shares[index] === null || whole == null) return;
  assert.ok(Math.abs(share.shares[index] - part / whole) < 1e-6, `hour ${index}`);
  compared += 1;
});
assert.ok(compared >= 160);
assert.equal(share.present, native.oiUsd.filter((value, i) => value !== null && hip3.oiUsd[hip3.times.indexOf(native.times[i])] != null).length);
close(share.change, share.last.share - share.first.share, "change");
assert.equal(share.highest.share, Math.max(...share.shares.filter((value) => value !== null)));
assert.equal(share.lowest.share, Math.min(...share.shares.filter((value) => value !== null)));
assert.deepEqual(share.markets, { native: [Math.min(...native.markets), Math.max(...native.markets)], hip3: [Math.min(...hip3.markets), Math.max(...hip3.markets)] });

// Edges. Nothing, one point, a null hour, two reads that do not end on the same hour.
assert.equal(turnover([]), null);
assert.equal(turnover([{ id: "A", category: "fx", oiUsd: 10, volumeOverOi: 3, volume24hUsd: 30 }]), null);
assert.equal(turnover([{ id: "B", category: "fx", oiUsd: null, volumeOverOi: null, volume24hUsd: null }]), null);
const one = turnover([{ id: "C", category: null, oiUsd: 2_000_000, volumeOverOi: 0.2, volume24hUsd: 400_000 }]);
assert.deepEqual([one.drawn, one.lanes.length, one.lanes[0].key, one.median, one.scaleTo, one.outside, one.merged], [1, 1, "other", 0.2, 0.5, 0, []]);
const series = (from, values) => ({ times: values.map((_, i) => (from + i) * 3_600_000), oiUsd: values, markets: values.map(() => 1) });
const empty = hip3Share(series(0, []), series(0, []));
assert.deepEqual([empty.times, empty.present, empty.last, empty.change, empty.markets], [[], 0, null, null, null]);
const holed = hip3Share(series(0, [1, null, 1, 0]), series(1, [1, 3, 0, 5]));
assert.deepEqual(holed.shares, [null, null, 0.75, null, null]);
assert.deepEqual([holed.present, holed.change, holed.times.length], [1, 0, 5]);
