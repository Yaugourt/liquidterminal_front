// The charts of the Stablecoins peg, supply and overview pages: how often the closes sit how far from $1, the dollars
// traded by day, the cost of an order, the change from one day to the next. The expected figures are those the back wrote
// in another block of the same recording, or worked out here another way.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { gapBands, tradedDays, orderCosts, depthRows, dayChanges, FAR_BP } = await load("src/components/sections/stablecoins/shared/charts-model.ts");
const close = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const DAY = 86_400_000;

for (const file of ["peg.ok.json", "peg.90d.json", "peg.all.json"]) {
  for (const row of answer(`stable/${file}`).deviation.data.rows) {
    const window = row.windows[row.series.range];
    const facts = gapBands(row);
    const name = `${file} ${row.symbol}`;
    // The back counts the same closes in its own window.
    assert.equal(facts.counted, window.counted, `${name}: counted`);
    assert.equal(facts.thin, window.traded - window.counted, `${name}: thin`);
    // For the back an hour without a trade is "not counted" too.
    assert.equal(facts.thin + facts.withoutTrade, window.notCounted, `${name}: not counted`);
    assert.equal(facts.withoutTrade, window.withoutTrade, `${name}: without a trade`);
    assert.equal(facts.above + facts.at + facts.under, facts.counted, name);
    assert.equal(facts.bands.reduce((sum, band) => sum + band.closes, 0), facts.counted, `${name}: every counted close is in one band`);
    facts.bands.forEach((band, i) => i > 0 && assert.equal(band.fromBp, facts.bands[i - 1].toBp, `${name}: bands touch`));
    assert.ok(facts.bands.some((band) => band.fromBp === 0), `${name}: $1 is on the axis`);
    const over = facts.bands.filter((band) => band.fromBp !== null && band.fromBp >= 0).reduce((sum, band) => sum + band.closes, 0);
    assert.equal(over, facts.above + facts.at, `${name}: the bands from $1 up`);

    const days = tradedDays(row);
    assert.ok(close(days.reduce((sum, day) => sum + day.usd, 0), window.volumeUsd), `${name}: the days add up to the window`);
    assert.equal(days.reduce((sum, day) => sum + day.trades, 0), window.trades, `${name}: trades`);
    days.forEach((day, i) => i > 0 && assert.equal(day.at - days[i - 1].at, DAY));
    assert.ok(days.slice(1, -1).every((day) => !day.partial), `${name}: only the ends are partial`);
    assert.equal(days[0].partial, window.from % DAY !== 0, name);
  }
}
// "How often is it really worth $1?": the answer in one sentence, counted by hand on the 90 day recording.
const usdt0 = gapBands(answer("stable/peg.90d.json").deviation.data.rows.find((row) => row.symbol === "USDT0"));
assert.deepEqual([usdt0.counted, usdt0.above, usdt0.at, usdt0.medianBp], [1904, 6, 9, -9.4]);

// A made-up hour far from $1 goes to the end band, and an uncounted one to none.
const odd = { symbol: "USDE", countedFrom: { trades: 3, usd: 1000 }, windows: { "7d": { slots: 5 } }, series: { range: "7d", step: "hour", points: [[0, -400, 5000, 9], [1, 0, 5000, 9], [2, -2, 5000, 9], [3, 90, 5, 1]] } };
const facts = gapBands(odd);
assert.deepEqual([facts.bands[0].fromBp, facts.bands[0].toBp, facts.bands[0].closes], [null, -FAR_BP, 1]);
assert.equal(facts.bands.at(-1).toBp, 2, "an uncounted hour does not stretch the axis");
assert.deepEqual([facts.counted, facts.thin, facts.withoutTrade], [3, 1, 1]);
assert.equal(gapBands({ ...odd, series: { ...odd.series, points: [[3, 90, 5, 1]] } }), null);

const books = answer("stable/peg.ok.json").books.data.rows.filter((row) => !row.thin);
const costs = orderCosts(books);
assert.equal(costs.length, books.reduce((sum, book) => sum + book.sell.length, 0));
for (const cost of costs) {
  const book = books.find((one) => one.symbol === cost.symbol);
  for (const side of ["sell", "buy"]) {
    const own = book[side].find((one) => one.orderUsd === cost.orderUsd);
    assert.equal(cost[side], own.bp);
    assert.equal(cost[side] === null, own.reason !== null, "no cost has a reason, and never reads 0");
    assert.equal(cost[`${side}Why`], own.bp !== null ? null : own.reason === "STABLE_BOOK_TOO_SHORT" ? "notFilled" : "noMid");
  }
}
assert.ok(costs.some((cost) => cost.sell === null), "the recording holds an order the book does not fill");

for (const row of depthRows(answer("stable/overview.ok.json").books.data.rows)) assert.ok(row.requiredUsd > 0 && row.bid.usd > 0 && row.ask.usd > 0, row.symbol);

const { usdc, others } = answer("stable/overview.ok.json").history.data;
for (const history of [usdc, others]) {
  const last = dayChanges(history, 30);
  assert.equal(last.length, 30);
  assert.deepEqual(last.filter((day) => day.running).map((day) => day.at), [last.at(-1).at], "only the last day is running");
  assert.ok(close(last.at(-1).change, history.sincePreviousDay.change), "the back gives the last change too");
  // Without a gap the changes add up to the change of the back's own 30 day window.
  if (history.windows.d30.daysWithoutReading === 0) assert.ok(close(last.reduce((sum, day) => sum + day.change, 0), history.windows.d30.change), "30 days");
  const all = dayChanges(history, history.values.length);
  assert.equal(all.length, history.values.length - 1);
  all.forEach((day, i) => assert.equal(day.change === null, history.values[i] === null || history.values[i + 1] === null));
}

// A book with no mid prices no order, whatever its depth: the two causes are never mixed up.
const wide = orderCosts([{ symbol: "X", sell: [{ orderUsd: 10_000, bp: null, reason: "STABLE_WIDE_SPREAD" }], buy: [{ orderUsd: 10_000, bp: null, reason: "STABLE_BOOK_TOO_SHORT" }] }]);
assert.deepEqual([wide[0].sellWhy, wide[0].buyWhy], ["noMid", "notFilled"]);
