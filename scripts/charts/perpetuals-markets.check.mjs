// The Markets charts: moves and funding rates by category, against the raw recording.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { categorySpread, dotDomain, median, pastScale, volumeSpread, BASE_RATE_YR } = await load("src/components/sections/perpetuals/markets/charts-model.ts");

const FLOOR = 1_000_000;
const { rows } = answer("perps/markets-response-2026-11-21.json");

// The other way: one filter and one sort a category, the median by counting from both ends.
const middleOf = (values) => {
  const left = [...values].sort((a, b) => a - b);
  while (left.length > 2) {
    left.shift();
    left.pop();
  }
  return left.reduce((sum, value) => sum + value, 0) / left.length;
};

for (const field of ["chg24h", "fundingYr"]) {
  const spread = categorySpread(rows, (row) => row[field], FLOOR);
  const drawn = rows.filter((row) => row.volume24hUsd >= FLOOR && row[field] !== null);
  assert.equal(spread.markets, drawn.length, `${field}: markets drawn`);
  assert.equal(spread.under, rows.filter((row) => !(row.volume24hUsd >= FLOOR)).length, `${field}: under the floor`);
  assert.equal(spread.markets + spread.under + spread.missing, rows.length, `${field}: every market is somewhere`);
  assert.equal(spread.median, middleOf(drawn.map((row) => row[field])), `${field}: median`);

  const names = [...new Set(drawn.map((row) => row.category ?? "other"))];
  const size = (name) => drawn.filter((row) => (row.category ?? "other") === name).length;
  const large = names.filter((name) => size(name) >= 5).sort((a, b) => size(b) - size(a) || a.localeCompare(b));
  const small = names.filter((name) => size(name) < 5);
  assert.deepEqual(spread.lanes.slice(0, large.length).map((lane) => lane.key), large, `${field}: lanes`);
  assert.equal(spread.lanes.length, large.length + (small.length > 0 ? 1 : 0), `${field}: one lane for the small categories`);
  for (const lane of spread.lanes) {
    const members = drawn.filter((row) => lane.categories.includes(row.category ?? "other"));
    assert.equal(lane.points.length, members.length, `${field} ${lane.key}: dots`);
    assert.equal(lane.median, middleOf(members.map((row) => row[field])), `${field} ${lane.key}: median`);
  }
  assert.equal(spread.past, drawn.filter((row) => row[field] < spread.domain[0] || row[field] > spread.domain[1]).length, `${field}: past the scale`);
  assert.ok(spread.domain[0] <= 0 && spread.domain[1] >= 0, `${field}: zero on the scale`);
  // The scale must not be crushed: nine markets in ten stay on it.
  assert.ok(spread.past <= drawn.length / 10, `${field}: ${spread.past} of ${drawn.length} past the scale`);
}

// The counts the panels print, read off the recording.
const rates = categorySpread(rows, (row) => row.fundingYr, FLOOR);
assert.equal(rates.markets, 162);
assert.equal(rates.lanes.length, 4);
assert.ok(rows.some((row) => Math.abs(row.fundingYr - BASE_RATE_YR) < 0.005), "the base rate is in the recording");

// Edges: nothing, one market, a market with no figure, no volume.
const row = (id, volume24hUsd, chg24h, category = "crypto") => ({ id, volume24hUsd, chg24h, category });
const none = categorySpread([], (r) => r.chg24h, FLOOR);
assert.deepEqual([none.lanes.length, none.markets, none.median], [0, 0, null]);
const one = categorySpread([row("A", FLOOR, 0.1), row("B", null, 0.1), row("C", FLOOR, null), row("D", 10, 0.2)], (r) => r.chg24h, FLOOR);
assert.deepEqual([one.markets, one.under, one.missing, one.lanes[0].key, one.median], [1, 2, 1, "crypto", 0.1]);
// Two small categories share a lane, one alone keeps its name.
const five = [1, 2, 3, 4, 5].map((n) => row(`c${n}`, FLOOR, n / 100));
assert.equal(categorySpread([...five, row("x", FLOOR, 0.1, "fx")], (r) => r.chg24h, FLOOR).lanes[1].key, "fx");
assert.equal(categorySpread([...five, row("x", FLOOR, 0.1, "fx"), row("y", FLOOR, 0.1, "rates")], (r) => r.chg24h, FLOOR).lanes[1].key, "small");

assert.equal(median([]), null);
assert.equal(median([3, 1, 2]), 2);
assert.equal(median([4, 1, 2, 3]), 2.5);
assert.deepEqual(dotDomain([]), [-1, 1]);
assert.deepEqual(dotDomain([0, 0, 0]), [-1, 1]);
// Every value equal but one: no quartile spread, so the scale holds them all.
assert.equal(pastScale([11, 11, 11, 11, 50], dotDomain([11, 11, 11, 11, 50])), 0);
// One far value does not stretch the scale.
assert.equal(pastScale([1, 2, 3, 4, 5, 900], dotDomain([1, 2, 3, 4, 5, 900])), 1);

// Volume concentration: brackets and shares, the other way from the raw rows.
const traded = rows.filter((row) => row.volume24hUsd !== null);
const whole = traded.reduce((sum, row) => sum + row.volume24hUsd, 0);
const shares = volumeSpread(rows);
assert.equal(shares.markets, traded.length);
assert.equal(shares.markets + shares.missing, rows.length);
const bounds = [1e9, 1e8, 1e7, 1e6, 0];
shares.brackets.forEach((bracket, index) => {
  const inside = traded.filter((row) => row.volume24hUsd >= bounds[index] && !(row.volume24hUsd >= (bounds[index - 1] ?? Infinity)));
  assert.equal(bracket.markets, inside.length, `${bracket.label}: markets`);
  assert.equal(bracket.marketShare, inside.length / traded.length, `${bracket.label}: share of the markets`);
  assert.ok(Math.abs(bracket.volumeShare - inside.reduce((sum, row) => sum + row.volume24hUsd, 0) / whole) < 1e-12, `${bracket.label}: share of the volume`);
});
assert.equal(shares.brackets.reduce((sum, bracket) => sum + bracket.markets, 0), traded.length);
const above = (k) => traded.map((row) => row.volume24hUsd).sort((a, b) => b - a).slice(0, k).reduce((sum, value) => sum + value, 0) / whole;
assert.ok(above(shares.half) >= 0.5 && above(shares.half - 1) < 0.5, "half of the volume");
assert.ok(Math.abs(shares.tenShare - above(10)) < 1e-12);
// Read off the recording: two markets make half of the volume.
assert.deepEqual([shares.half, shares.brackets[0].markets, shares.brackets[4].markets], [2, 3, 192]);
assert.equal(volumeSpread([]), null);
assert.equal(volumeSpread([row("A", null, 0.1)]), null);
