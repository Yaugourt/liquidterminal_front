// The two charts of the Perpetuals Order flow tab, recomputed from the raw recordings another way than the model:
// TWAP money still to come (by the day the order ends) and large takers by market.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { twapEnds, floorWithTakers, largeTakers, MIN_TAKER_MARKETS } = await load("src/components/sections/perpetuals/order-flow/charts-model.ts");
const close = (got, want, what) => assert.ok(Math.abs(got - want) < 0.01, `${what}: ${got} instead of ${want}`);
const sum = (list, of) => list.reduce((total, item) => total + of(item), 0);

for (const name of ["24h", "24h-pnl-off", "1h"]) {
  const recorded = answer(`perps/order-flow-${name}-response-2026-12-06.json`);
  const running = recorded.running.data;
  const now = recorded.updatedAt;
  const got = twapEnds(running, now);
  const perps = running.orders.filter((order) => order.isPerp && order.remainingUsd > 0);
  assert.equal(got.orders, perps.length);
  close(got.listedUsd, sum(perps, (order) => order.remainingUsd), "listed");
  close(got.share, got.listedUsd / running.perp.remainingUsd, "share");
  assert.ok(got.share > 0 && got.share <= 1);
  // The recorded orders reach a week: slots are UTC days, grouped here by the date's text.
  assert.equal(got.slotMs, 86_400_000);
  const day = (ms) => new Date(Math.max(ms, now)).toISOString().slice(0, 10);
  for (const slot of got.slots) {
    const ending = perps.filter((order) => day(order.endsMs) === new Date(slot.t).toISOString().slice(0, 10));
    close(slot.buyUsd, sum(ending.filter((order) => order.side === "B"), (order) => order.remainingUsd), "buys of a day");
    close(slot.sellUsd, sum(ending.filter((order) => order.side === "A"), (order) => order.remainingUsd), "sells of a day");
    assert.equal(slot.buys + slot.sells, ending.length);
    assert.equal(slot.largest?.leftUsd ?? null, ending.length ? Math.max(...ending.map((order) => order.remainingUsd)) : null);
  }
  close(sum(got.slots, (slot) => slot.buyUsd + slot.sellUsd), got.listedUsd, "every order in one slot");
  assert.equal(got.slots[0].t, Date.parse(`${day(now)}T00:00:00Z`));
  assert.equal(new Date(got.slots.at(-1).t).toISOString().slice(0, 10), day(Math.max(...perps.map((order) => order.endsMs))));
  const soon = perps.filter((order) => order.endsMs <= now + 86_400_000);
  assert.equal(got.soonOrders, soon.length);
  close(got.soonUsd, sum(soon, (order) => order.remainingUsd), "ending within 24h");

  for (const entry of recorded.fills.data.classes) {
    const takers = largeTakers(entry);
    assert.equal(takers.rows.length + takers.leftOut, entry.topCoins.length);
    for (const row of takers.rows) {
      const raw = entry.topCoins.find((coin) => coin.coin === row.id);
      assert.deepEqual([row.bought, row.sold, row.trades, row.volumeUsd], [raw.takerBuyUsd, raw.takerSellUsd, raw.count, raw.volumeUsd]);
    }
  }
  // Only the $100,000 class of the recordings has enough markets to be drawn.
  assert.deepEqual(recorded.fills.data.classes.map((entry) => largeTakers(entry).rows.length >= MIN_TAKER_MARKETS), [true, false, false]);
}

// Edges. No order, spot only, no price: nothing to place.
const order = (over) => ({ market: "BTC", isPerp: true, side: "B", endsMs: 3_600_000 * 10 + 1, remainingUsd: 100, ...over });
const block = (orders, total = 1000) => ({ orders, perp: { remainingUsd: total } });
const at = 3_600_000 * 10;
assert.equal(twapEnds(block([]), at), null);
assert.equal(twapEnds(block([order({ isPerp: false }), order({ remainingUsd: null }), order({ remainingUsd: 0 })]), at), null);
// One order: hourly slots, six at least, the others real zeros.
const one = twapEnds(block([order({})]), at);
assert.deepEqual([one.slotMs, one.slots.length, one.slots[0].buyUsd, one.listedUsd, one.share], [3_600_000, 6, 100, 100, 0.1]);
// An end already past counts in the running hour; a total of 0 gives no share.
const past = twapEnds(block([order({ endsMs: at - 5, side: "A" })], 0), at);
assert.deepEqual([past.slots[0].sellUsd, past.slots[0].t, past.share, past.soonOrders], [100, at, null, 1]);
// 48 hours ahead is still hourly, a millisecond more is daily.
assert.equal(twapEnds(block([order({ endsMs: at + 48 * 3_600_000 })]), at).slotMs, 3_600_000);
assert.equal(twapEnds(block([order({ endsMs: at + 48 * 3_600_000 + 1 })]), at).slotMs, 86_400_000);
// The size the takers open on: the one asked when it has five markets, else the largest under it that has, else the one asked.
const klass = (floorUsd, markets) => ({ floorUsd, topCoins: Array.from({ length: markets }, (_, i) => ({ coin: `M${i}`, count: 1, volumeUsd: 1, takerBuyUsd: 1, takerSellUsd: 0 })) });
const opensOn = (markets, asked) => floorWithTakers({ classes: [klass(100_000, markets[0]), klass(500_000, markets[1]), klass(1_000_000, markets[2])] }, asked);
assert.deepEqual([opensOn([9, 6, 5], 1_000_000), opensOn([9, 6, 4], 1_000_000), opensOn([9, 4, 4], 1_000_000), opensOn([4, 4, 4], 1_000_000), opensOn([9, 9, 9], 500_000)], [1_000_000, 500_000, 100_000, 1_000_000, 500_000]);
// A market with no known taker is counted, not drawn.
assert.deepEqual(largeTakers({ topCoins: [{ coin: "BTC", count: 1, volumeUsd: 5, takerBuyUsd: 0, takerSellUsd: 0 }] }), { rows: [], leftOut: 1 });
assert.deepEqual(largeTakers({ topCoins: [] }), { rows: [], leftOut: 0 });
