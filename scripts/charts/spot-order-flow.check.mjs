// The two charts of the Spot Order flow tab: what the running TWAP orders have left by the time they end, and the size of
// each order against its length. The expected figures are those the back wrote in the summary of the same recording, or
// are worked out here from the times of each order.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { runOff, runOffStep, sizeByLength, walletLeft, LENGTHS, TOP_WALLETS } = await load("src/components/sections/spot/order-flow/charts-model.ts");

const close = (a, b) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(b));
const HOUR = 3_600_000;
const data = answer("spot/order-flow.json");
const served = data.orders.data.rows;
const summary = data.summary.data;
const at = data.asOf;
// The rows as the page hands them on: the orders still running, what is left of each at the instant of the answer.
const live = served.filter((o) => o.endsAt > at).map((o) => ({ ...o, leftUsd: o.priceUsd === null ? null : o.sz * ((o.endsAt - at) / (o.endsAt - o.startedAt)) * o.priceUsd }));
const facts = runOff(live, at);

// What is left, another way: ordered dollars times the share of the length still to run.
const left = (o) => (o.orderedUsd * Math.max(0, o.endsAt - at)) / (o.endsAt - o.startedAt);
const total = (rows) => rows.reduce((sum, o) => sum + left(o), 0);
const buys = served.filter((o) => o.side === "B");
const sells = served.filter((o) => o.side === "A");
assert.equal(facts.orders, summary.orders);
assert.ok(close(facts.buy, total(buys)) && close(facts.buy, summary.leftUsd.buy), "buy side");
assert.ok(close(facts.sell, total(sells)) && close(facts.sell, summary.leftUsd.sell), "sell side");
assert.equal(facts.stepMs, 4 * HOUR, "the last order ends within 8 days: blocks of 4 hours");
assert.ok(facts.blocks.every((block, index) => block.t % facts.stepMs === 0 && (index === 0 || block.t - facts.blocks[index - 1].t === facts.stepMs)), "every block of the UTC day, none skipped");
assert.equal(facts.blocks[0].t, at - (at % facts.stepMs));
for (const block of facts.blocks) {
  const own = served.filter((o) => o.endsAt > block.t && o.endsAt <= block.t + facts.stepMs);
  assert.ok(close(block.buy, total(own.filter((o) => o.side === "B"))), `buy ${block.t}`);
  assert.ok(close(block.sell, total(own.filter((o) => o.side === "A"))), `sell ${block.t}`);
  assert.equal(block.buys + block.sells, own.length);
}
const soon = served.filter((o) => o.endsAt - at <= 24 * HOUR);
assert.ok(close(facts.soonBuy + facts.soonSell, total(soon)));
assert.ok(close(facts.largest.leftUsd, Math.max(...served.map(left))));

const sizes = sizeByLength(live);
assert.equal(sizes.drawn, served.length);
assert.deepEqual([sizes.buys, sizes.sells], [summary.buys, summary.sells]);
assert.equal(sizes.lanes.reduce((sum, lane) => sum + lane.orders.length, 0), served.length, "every order is in one length");
const middle = (list) => {
  const up = [...list].sort((a, b) => a - b);
  return (up[Math.floor((up.length - 1) / 2)] + up[Math.ceil((up.length - 1) / 2)]) / 2;
};
const laneOf = (o) => (o.minutes <= 1440 ? "day" : o.minutes <= 4320 ? "three" : o.minutes <= 7200 ? "five" : "more");
for (const lane of sizes.lanes) {
  const own = served.filter((o) => laneOf(o) === lane.id);
  assert.equal(lane.orders.length, own.length, lane.id);
  assert.ok(close(lane.median, middle(own.map((o) => o.orderedUsd))), `median ${lane.id}`);
}
assert.equal(sizes.high, Math.max(...served.map((o) => o.orderedUsd)));
assert.equal(sizes.low, Math.min(...served.map((o) => o.orderedUsd)));

// Edges: no order, one, an order with no price, one that ends on a block's start, the length of the bars.
const now = Date.UTC(2026, 11, 7, 1, 30);
assert.deepEqual(runOff([], now).blocks, []);
assert.deepEqual([sizeByLength([]).drawn, sizeByLength([]).lanes.length], [0, 0]);
const order = (over) => ({ side: "B", startedAt: now - HOUR, endsAt: now + HOUR, minutes: 120, orderedUsd: 100, leftUsd: 50, ...over });
const one = runOff([order({ endsAt: Date.UTC(2026, 11, 7, 4) })], now);
assert.deepEqual([one.stepMs, one.blocks.length, one.blocks[0].t, one.blocks[2].buy], [HOUR, 3, Date.UTC(2026, 11, 7, 1), 50], "an end at 04:00 is in the 03:00 bar");
const unpriced = runOff([order({ leftUsd: null }), order({ side: "A" }), order({ endsAt: now })], now);
assert.deepEqual([unpriced.orders, unpriced.unpriced, unpriced.buy, unpriced.sell], [1, 1, 0, 50], "no price and already ended are in no bar");
assert.deepEqual([runOffStep(48 * HOUR), runOffStep(49 * HOUR), runOffStep(8 * 24 * HOUR), runOffStep(9 * 24 * HOUR)], [HOUR, 4 * HOUR, 4 * HOUR, 24 * HOUR]);
const bounds = sizeByLength([order({ minutes: 1440 }), order({ minutes: 1441 }), order({ orderedUsd: null }), order({ orderedUsd: 0 })]);
assert.deepEqual([bounds.lanes.map((lane) => lane.id), bounds.unpriced], [["day", "three"], 2]);
assert.deepEqual(LENGTHS.map((l) => l.min).slice(1), LENGTHS.map((l) => l.max).slice(0, -1), "the classes of length leave no gap");

// Left by wallet, another way: one pass of filters a wallet over the ordered dollars.
const held = walletLeft(live);
const wallets = [...new Set(served.map((o) => o.wallet))];
assert.equal(held.wallets, wallets.length);
assert.ok(close(held.total, total(served)) && close(held.total, summary.leftUsd.total), "all that is left");
const ranked = wallets.map((wallet) => ({ wallet, left: total(served.filter((o) => o.wallet === wallet)) })).sort((a, b) => b.left - a.left);
assert.deepEqual(held.top.map((row) => row.wallet), ranked.slice(0, TOP_WALLETS).map((row) => row.wallet));
for (const row of held.top) {
  const own = served.filter((o) => o.wallet === row.wallet);
  assert.ok(close(row.buy, total(own.filter((o) => o.side === "B"))) && close(row.sell, total(own.filter((o) => o.side === "A"))), row.wallet);
  assert.equal(row.orders, own.length);
  assert.equal(row.pairs.length, new Set(own.map((o) => o.pair.coin)).size);
}
assert.ok(close(held.topShare, ranked.slice(0, TOP_WALLETS).reduce((sum, row) => sum + row.left, 0) / total(served)));
assert.equal(walletLeft([]), null);
assert.equal(walletLeft([order({ leftUsd: null, wallet: "a", pair: { coin: "@1" } })]), null);
