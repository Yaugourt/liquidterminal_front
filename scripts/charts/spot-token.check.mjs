// The two charts of a token's hours: volume by hour of the day and average trade size. The expected figures are counted
// here straight from the recorded candles, keyed by the text of each timestamp.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { hourSlots, volumeByHour, habitDrawable, tradeSizes, TRADE_SIZE_MIN_HOURS } = await load("src/components/sections/spot/token/charts-model.ts");

const close = (a, b) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(b));
const HOUR = 3_600_000;
const served = answer("spot/token-candles-1h.json");
const { rows } = served.candles.data;
const { windowMs } = served;
const readAt = served.candles.readAt;
const slots = hourSlots(rows, windowMs, readAt);

// The complete hours: every hour from the first of the window to the last one over at the read.
const hourText = (ms) => new Date(ms).toISOString().slice(0, 13);
const done = rows.filter((c) => c.t + HOUR <= readAt);
const traded = done.filter((c) => c.n > 0);
assert.equal(slots.at(-1).t + HOUR, readAt - (readAt % HOUR), "up to the last full hour");
assert.ok(slots.every((slot, i) => i === 0 || slot.t - slots[i - 1].t === HOUR));
assert.equal(slots.filter((slot) => slot.candle).length, traded.length);
assert.ok(slots.length >= 24 * 13 && slots.length <= 24 * 14, `${slots.length} hours in 14 days`);

const facts = volumeByHour(slots);
const middle = (list) => {
  const up = [...list].sort((a, b) => a - b);
  return (up[Math.floor((up.length - 1) / 2)] + up[Math.ceil((up.length - 1) / 2)]) / 2;
};
const byText = new Map(done.map((c) => [hourText(c.t), c]));
for (const entry of facts.hours) {
  const texts = slots.map((slot) => hourText(slot.t)).filter((text) => Number(text.slice(11)) === entry.hour);
  assert.equal(entry.days, texts.length);
  assert.ok(close(entry.median, middle(texts.map((text) => byText.get(text)?.v ?? 0))), `median of ${entry.hour}h`);
}
assert.equal(facts.busiest.median, Math.max(...facts.hours.map((e) => e.median)));
assert.equal(facts.quietest.median, Math.min(...facts.hours.map((e) => e.median)));
assert.equal(facts.largest.volume, Math.max(...traded.map((c) => c.v)));
assert.ok(habitDrawable(facts));

const sizes = tradeSizes(slots);
assert.equal(sizes.values.length, slots.length);
for (const [i, slot] of slots.entries()) {
  const candle = byText.get(hourText(slot.t));
  if (candle && candle.n > 0) assert.ok(close(sizes.values[i], candle.v / candle.n));
  else assert.equal(sizes.values[i], null, "an hour with no trade is a gap");
}
const sum = (list, key) => list.reduce((total, c) => total + c[key], 0);
assert.ok(close(sizes.overall, sum(traded, "v") / sum(traded, "n")));
const last = traded.filter((c) => c.t >= slots.at(-24).t);
assert.ok(close(sizes.lastDay, sum(last, "v") / sum(last, "n")));
assert.equal(sizes.largest.size, Math.max(...traded.map((c) => c.v / c.n)));

// Edges: nothing, one trade, quiet hours, the hour running, a young pair.
const now = Date.UTC(2026, 11, 26, 1, 22);
const candle = (t, v, n) => ({ t, o: 1, h: 1, l: 1, c: 1, v, n });
assert.deepEqual(hourSlots([], windowMs, now), []);
assert.deepEqual(hourSlots([candle(now - 5 * HOUR, 0, 0)], windowMs, now), [], "a flat candle with no trade is no trade");
assert.deepEqual(hourSlots([candle(Date.UTC(2026, 11, 26, 1), 5, 1)], windowMs, now), [], "only the running hour: nothing complete");
const young = hourSlots([candle(Date.UTC(2026, 11, 25, 22), 10, 2), candle(Date.UTC(2026, 11, 26, 0), 9, 3), candle(Date.UTC(2026, 11, 26, 1), 99, 1)], windowMs, now);
assert.deepEqual(young.map((s) => s.candle?.v ?? null), [10, null, 9], "starts at the first trade, ends before the running hour");
assert.deepEqual(tradeSizes(young).values, [5, null, 3]);
assert.equal(tradeSizes(young).overall, 19 / 5);
assert.equal(habitDrawable(volumeByHour(young)), false);
assert.ok(tradeSizes(young).traded < TRADE_SIZE_MIN_HOURS);
assert.deepEqual([tradeSizes([]).overall, tradeSizes([]).largest, volumeByHour([]).busiest], [null, null, null]);
// Traded from the start of the window: the quiet hours before the first trade of the day are kept.
const old = hourSlots([candle(Math.ceil((now - windowMs) / HOUR) * HOUR + 3 * HOUR, 1, 1)], windowMs, now);
assert.equal(old[0].t, Math.ceil((now - windowMs) / HOUR) * HOUR);
