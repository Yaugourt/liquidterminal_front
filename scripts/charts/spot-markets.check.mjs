// The two charts of the Spot Markets tab: the 24 hour moves by bracket of volume, and the cost to buy against the cost to
// sell. The expected counts are those the back itself wrote in other blocks of the same recording, or worked out here.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { movesByVolume, bookSides, moveWay, MOVE_BRACKETS } = await load("src/components/sections/spot/markets/charts-model.ts");

const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
const middle = (list) => {
  const up = [...list].sort((a, b) => a - b);
  const low = up.find((value, index) => index + 1 >= up.length / 2);
  const high = [...up].reverse().find((value, index) => index + 1 >= up.length / 2);
  return (low + high) / 2;
};

const data = answer("spot/markets.json");
const pairs = data.pairs.data.rows;
const facts = movesByVolume(pairs, data.brackets.data.rows);

// The back's own block "brackets" counts the traded pairs of each bracket: another computation of the same lanes.
assert.deepEqual(facts.lanes.map((lane) => [lane.minUsd, lane.moves.length]), data.brackets.data.rows.map((row) => [row.minUsd, row.pairs]));
assert.deepEqual(MOVE_BRACKETS.map((b) => [b.minUsd, b.maxUsd]), data.brackets.data.rows.map((row) => [row.minUsd, row.maxUsd]), "the fallback is the back's brackets");
assert.equal(facts.drawn, data.glance.data.pairs.traded);
assert.equal(facts.drawn + facts.idle + facts.unread + facts.noChange + facts.noVolume, pairs.length, "every pair is drawn or counted");
for (const lane of facts.lanes) {
  const own = pairs.filter((p) => p.traded === true && p.volume24h >= lane.minUsd && (lane.maxUsd === null || p.volume24h < lane.maxUsd));
  assert.ok(close(lane.median, middle(own.map((p) => p.change24h))), `median of ${lane.minUsd}`);
}
const changes = pairs.filter((p) => p.traded === true).map((p) => p.change24h);
assert.equal(facts.up, changes.filter((c) => c >= 0.0005).length);
assert.equal(facts.down, changes.filter((c) => c <= -0.0005).length);
assert.equal(facts.up + facts.down + facts.flat, facts.drawn);
assert.equal(facts.beyond, changes.filter((c) => c < -0.2 || c > 0.2).length);

const books = data.books.data;
const sides = bookSides(books);
const read = books.rows.filter((row) => row.reason === null);
assert.equal(sides.rows.length, read.length);
assert.equal(sides.unread, books.rows.length - read.length);
assert.equal(sides.both + sides.noBuy + sides.noSell + sides.neither, read.length);
// A book that fills both sides has a cost, the worse of the two: the back's `costBp`.
assert.equal(sides.both, read.filter((row) => row.costBp !== null).length);
assert.equal(sides.noBuy + sides.noSell + sides.neither, books.summary.cannotAbsorb);
assert.equal(sides.dearerBuy, read.filter((row) => row.costBp !== null && row.costBp === row.buyBp && row.buyBp - row.sellBp >= 0.005).length);
assert.equal(sides.dearerSell, read.filter((row) => row.costBp !== null && row.costBp === row.sellBp && row.sellBp - row.buyBp >= 0.005).length);
assert.ok(sides.rows.every((row, index) => index === 0 || sides.rows[index - 1].volume24h >= row.volume24h));

// Edges: nothing, one pair, a pair left out for each reason, a bracket's own bound, a book not read.
assert.deepEqual(movesByVolume([], MOVE_BRACKETS).lanes, []);
const pair = (over) => ({ coin: "@1", traded: true, change24h: 0.01, volume24h: 10_000, ...over });
const one = movesByVolume([pair({})], MOVE_BRACKETS);
assert.deepEqual(one.lanes.map((lane) => [lane.minUsd, lane.median]), [[10_000, 0.01]], "a pair at a bound is in the bracket above");
const left = movesByVolume([pair({ traded: false }), pair({ traded: null }), pair({ change24h: null }), pair({ volume24h: null })], MOVE_BRACKETS);
assert.deepEqual([left.drawn, left.idle, left.unread, left.noChange, left.noVolume], [0, 1, 1, 1, 1]);
assert.equal(moveWay(0), "flat");
assert.equal(moveWay(-0.0004), "flat");
const book = (over) => ({ reason: null, volume24h: 1, buyBp: 2, sellBp: 2, ...over });
const made = bookSides({ rows: [book({}), book({ buyBp: null }), book({ sellBp: null }), book({ buyBp: null, sellBp: null }), book({ reason: "not_read", buyBp: null, sellBp: null })] });
assert.deepEqual([made.unread, made.both, made.same, made.noBuy, made.noSell, made.neither], [1, 1, 1, 1, 1, 1]);
assert.equal(bookSides({ rows: [] }).rows.length, 0);
