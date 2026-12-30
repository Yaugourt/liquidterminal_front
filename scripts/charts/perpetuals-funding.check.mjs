// The Funding charts: the share of markets where longs pay, and each market's average over three windows.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { longsShare, averageSpread } = await load("src/components/sections/perpetuals/funding/charts-model.ts");

const { grid } = answer("perps/funding-heat-14d-response-2026-12-08.json");
const data = grid.data;

// The other way: market by market, adding 1 to each hour it has a rate in.
for (const days of [7, 14]) {
  const figures = longsShare(data, days);
  const length = days * 24;
  const counted = Array(length).fill(0);
  const longs = Array(length).fill(0);
  let withData = 0;
  for (const market of data.markets) {
    const rates = market.rates.slice(-length);
    if (rates.some((rate) => rate !== null)) withData += 1;
    rates.forEach((rate, hour) => {
      if (rate === null) return;
      counted[hour] += 1;
      if (Math.sign(rate) === 1) longs[hour] += 1;
    });
  }
  assert.equal(figures.hours.length, length, `${days}d: hours`);
  assert.equal(figures.withData, withData, `${days}d: markets with a history`);
  figures.hours.forEach((hour, i) => {
    assert.equal(hour.markets, counted[i]);
    assert.equal(hour.longs, longs[i]);
    assert.equal(hour.share, counted[i] >= withData / 2 ? longs[i] / counted[i] : null);
    assert.equal(hour.time, data.times[data.times.length - length + i]);
  });
  const shares = longs.map((n, i) => n / counted[i]).filter((_, i) => counted[i] >= withData / 2);
  assert.equal(figures.drawn, shares.length);
  assert.equal(figures.missing, length - shares.length);
  assert.equal(figures.aboveHalf, shares.filter((share) => share * 2 > 1).length);
  assert.ok(Math.abs(figures.average - shares.reduce((a, b) => a + b, 0) / shares.length) < 1e-12);
  assert.equal(figures.lowest.share, Math.min(...shares));
  assert.equal(figures.highest.share, Math.max(...shares));
  assert.equal(figures.last.share, shares.at(-1));
}

// Edges: no grid hour, a hole (too few markets that hour is a gap, not a share), and a rate of zero is not a long.
const tiny = (rates) => ({ times: rates[0].map((_, i) => i * 3_600_000), markets: rates.map((r, i) => ({ id: String(i), rates: r })) });
const empty = longsShare({ times: [], markets: [] }, 14);
assert.deepEqual([empty.drawn, empty.average, empty.last], [0, null, null]);
const holed = longsShare(tiny([[1, null, 1], [-1, null, 1], [0, null, null], [1, 1, null]]), 14);
assert.deepEqual(holed.hours.map((hour) => hour.share), [0.5, null, 1]);
assert.deepEqual([holed.drawn, holed.missing, holed.aboveHalf], [2, 1, 1]);
assert.equal(longsShare(tiny([[0.1]]), 14).drawn, 1);

// Averages: only the markets with all three windows, the same in each lane.
const block = answer("perps/funding-response-2026-12-08.json").averages.data;
const spread = averageSpread(block);
const full = block.rows.filter((row) => ["24h", "7d", "30d"].every((window) => row[window].avgYr !== null));
assert.equal(spread.markets.length, full.length);
assert.equal(spread.markets.length + spread.leftOut, block.rows.length);
assert.equal(spread.lanes.length, 3);
const middle = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
};
for (const lane of spread.lanes) {
  assert.equal(lane.points.length, full.length, `${lane.window}: dots`);
  assert.equal(lane.median, middle(full.map((row) => row[lane.window].avgYr)), `${lane.window}: median`);
  // The recorded average is the hourly rate x 8,760 in percent.
  for (const row of full) assert.ok(Math.abs(row[lane.window].avg * 876000 - row[lane.window].avgYr) < 1e-6);
}
const all = spread.lanes.flatMap((lane) => lane.points.map((point) => point.value));
assert.equal(spread.past, all.filter((value) => value < spread.domain[0] || value > spread.domain[1]).length);
assert.ok(spread.past <= all.length / 5, `${spread.past} of ${all.length} past the scale`);
for (const [key, window] of [["week", "7d"], ["month", "30d"]]) assert.equal(spread.further[key], full.filter((row) => row["24h"].avgYr ** 2 > row[window].avgYr ** 2).length);

const cell = (avgYr) => ({ avg: null, avgYr, coverage: 1, hours: 1, basis: "paid" });
const gap = averageSpread({ rows: [{ id: "A", "24h": cell(1), "7d": cell(null), "30d": cell(2) }] });
assert.deepEqual([gap.markets.length, gap.leftOut, gap.lanes.length, gap.past], [0, 1, 0, 0]);
