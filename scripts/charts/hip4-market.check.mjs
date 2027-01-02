// The chart of one market's page (contracts per trade by hour), worked out again from the recorded hourly trades.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { MIN_TRADED_HOURS, sizeFacts, sizeHours } = await load("src/components/sections/hip4/market/charts-model.ts");

const HOUR = 3_600_000;
for (const name of ["normal", "relay", "awaiting"]) {
  const block = answer(`hip4/market-candles-${name}.json`).candles;
  const rows = block.data.rows;
  const to = Math.floor(block.readAt / HOUR) * HOUR;
  const from = rows[0].t;
  const hours = sizeHours(rows, from, to);
  assert.equal(hours.length, (to - from) / HOUR + 1, `${name} one slot an hour`);
  // Each traded row lands on its own slot with v / n; every other slot is a gap, not a 0.
  const traded = rows.filter((row) => row.n > 0 && row.t <= to);
  assert.equal(hours.filter((hour) => hour.value !== null).length, traded.length);
  for (const row of traded) assert.equal(hours[(row.t - from) / HOUR].value, row.v / row.n);
  const facts = sizeFacts(hours);
  let contracts = 0;
  let trades = 0;
  for (const row of traded) [contracts, trades] = [contracts + row.v, trades + row.n];
  assert.equal(facts.contracts, contracts);
  assert.equal(facts.trades, trades);
  assert.equal(facts.overall, contracts / trades);
  assert.equal(facts.largest.value, [...traded].map((row) => row.v / row.n).sort((a, b) => b - a)[0]);
  assert.equal(facts.traded, traded.length);
}

// The awaiting recording holds two hours with a trade: under the floor, so nothing is drawn.
const awaiting = answer("hip4/market-candles-awaiting.json").candles.data.rows;
assert.ok(awaiting.filter((row) => row.n > 0).length < MIN_TRADED_HOURS);

// An hour left out by the source, a flat hour with no trade, one traded hour, and no hour at all.
const rows = [
  { t: 0, v: 9, n: 3 },
  { t: 2 * HOUR, v: 0, n: 0 },
];
assert.deepEqual(
  sizeHours(rows, 0, 2 * HOUR).map((hour) => hour.value),
  [3, null, null]
);
assert.deepEqual(sizeFacts(sizeHours(rows, 0, 2 * HOUR)), { traded: 1, contracts: 9, trades: 3, overall: 3, largest: { t: 0, contracts: 9, trades: 3, value: 3 } });
assert.deepEqual(sizeFacts(sizeHours([], 0, HOUR)), { traded: 0, contracts: 0, trades: 0, overall: null, largest: null });
assert.deepEqual(sizeHours(rows, HOUR, 0), []);

// The two hourly panels of the page start on the same hour: the candles of a range, and the slots drawn for it.
const { rangeCandles, rangeStart } = await load("src/components/sections/hip4/market/model.ts");
for (const minute of [0, 1, 31, 59]) {
  const readAt = Date.UTC(2026, 11, 26, 10, minute);
  const every = Array.from({ length: 14 * 24 }, (_, i) => ({ t: Date.UTC(2026, 11, 26, 10) - i * HOUR, o: 1, h: 1, l: 1, c: 1, v: 2, n: 1 })).reverse();
  for (const range of ["24h", "7d"]) {
    const held = rangeCandles(every, range, readAt);
    const slots = sizeHours(every, rangeStart(range, readAt), Math.floor(readAt / HOUR) * HOUR);
    assert.deepEqual([slots[0].t, slots.length], [held[0].t, held.length], `${range} at ${minute} minutes past`);
  }
}

// The hours of the day: the recorded trades summed straight by the UTC hour of their own start.
const { dayHourFacts, hoursOfDay } = await load("src/components/sections/hip4/market/charts-model.ts");
for (const name of ["normal", "relay"]) {
  const block = answer(`hip4/market-candles-${name}.json`).candles;
  const rows = block.data.rows;
  const to = Math.floor(block.readAt / HOUR) * HOUR - HOUR;
  const day = hoursOfDay(sizeHours(rows, rows[0].t, to));
  assert.equal(day.length, 24);
  assert.equal(day.reduce((sum, slot) => sum + slot.days, 0), (to - rows[0].t) / HOUR + 1, `${name} every whole hour once`);
  const sums = new Array(24).fill(0);
  for (const row of rows) if (row.n > 0 && row.t <= to) sums[(row.t / HOUR) % 24] += row.v;
  day.forEach((slot, hour) => {
    assert.equal(slot.contracts, sums[hour], `${name} ${hour}h`);
    assert.equal(slot.average, slot.days > 0 ? sums[hour] / slot.days : null);
  });
  const facts = dayHourFacts(day);
  const total = sums.reduce((sum, value) => sum + value, 0);
  assert.equal(facts.contracts, total);
  assert.equal(facts.busiest.average, Math.max(...day.map((slot) => slot.average ?? 0)));
  assert.equal(facts.share, sums[facts.busiest.hour] / total);
}
// Under a day of history: the hours never held are gaps, a held hour with no trade is a 0. No trade at all says nothing.
const short = hoursOfDay(sizeHours([{ t: 0, v: 8, n: 2 }], 0, HOUR));
assert.deepEqual(short.slice(0, 3).map((slot) => slot.average), [8, 0, null]);
assert.equal(dayHourFacts(hoursOfDay(sizeHours([], 0, HOUR))), null);
