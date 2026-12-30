// The charts of /hip4/markets (collateral by closing day, contracts by strike, every ladder), worked out again from the
// recordings.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { collateralDays, collateralFacts, isPartDay, strikeFacts, orderedLadders } = await load("src/components/sections/hip4/markets/charts-model.ts");

/* Collateral by closing day. */
const recorded = answer("hip4/markets-collateral.json");
const raw = recorded.schedule.data.days;
const days = collateralDays(raw);
assert.equal(days.length, 14);
assert.deepEqual(
  days.map((day) => day.usdc),
  raw.map((day) => day.collateralUsdc)
);
let total = 0;
for (const day of raw) total += day.collateralUsdc;
const byValue = [...raw].sort((a, b) => b.collateralUsdc - a.collateralUsdc);
const facts = collateralFacts(days);
assert.equal(facts.total, total);
assert.equal(total, 728245);
assert.equal(facts.largest.at, byValue[0].at);
assert.equal(facts.largest.usdc, 409085);
assert.equal(facts.markets, raw.reduce((sum, day) => sum + Object.values(day.byCategory).reduce((a, b) => a + b, 0), 0));
assert.equal(facts.known, facts.markets);
assert.ok(!days.some(isPartDay));
// The 14 days are a part of the live collateral of the ribbon (the rest closes later or gives no time).
assert.ok(total <= recorded.glance.data.collateralUsdc.live);
// Another source in the same answer: the listed rows of a day never hold more than the day.
for (const day of days) {
  const listed = recorded.table.data.rows.filter((row) => row.status === "live" && row.closesAt !== null && row.closesAt >= day.at && row.closesAt < day.at + 86_400_000);
  assert.ok(listed.reduce((sum, row) => sum + (row.collateralUsdc ?? 0), 0) <= day.usdc, `listed rows of ${day.at}`);
}

// A part of a day, a day with no figure at all, a true 0, and an answer from before the field.
const base = { total: 10, byCategory: {} };
const [part, none, zero] = collateralDays([
  { ...base, at: 1, collateralUsdc: 500, collateralUnknown: 3 },
  { ...base, at: 2, collateralUsdc: 0, collateralUnknown: 10 },
  { at: 3, total: 0, byCategory: {}, collateralUsdc: 0, collateralUnknown: 0 },
]);
assert.deepEqual(part, { at: 1, usdc: 500, markets: 10, known: 7 });
assert.ok(isPartDay(part));
assert.equal(none.usdc, null, "no figure is not a 0");
assert.ok(!isPartDay(none));
assert.equal(zero.usdc, 0);
assert.deepEqual(collateralFacts([part, none, zero]), { total: 500, largest: part, markets: 20, known: 7 });
// Days with no market beside days whose markets are all unread: no total, never a 0.
assert.equal(collateralFacts([none, { at: 0, usdc: 0, markets: 0, known: 0 }]).total, null);
assert.deepEqual(collateralFacts([none]), { total: null, largest: null, markets: 10, known: 0 });
assert.equal(collateralFacts([zero]).largest, null);
assert.deepEqual(collateralFacts([]), { total: null, largest: null, markets: 0, known: 0 });
assert.equal(collateralDays([{ ...base, at: 1, collateralUsdc: null, collateralUnknown: 10 }])[0].usdc, null);
assert.equal(collateralDays(answer("hip4/markets-normal.json").schedule.data.days), null);
assert.equal(collateralDays([]), null);

/* Contracts by strike. */
const ladders = answer("hip4/markets-odds.json").odds.data.rows;
assert.equal(ladders.length, 9);
for (const ladder of ladders) {
  const read = ladder.points.map((point) => point.contracts24h).filter((value) => value !== null);
  const sum = read.reduce((a, b) => a + b, 0);
  const max = Math.max(...read);
  const got = strikeFacts(ladder);
  assert.equal(got.total, sum);
  assert.equal(got.traded, read.filter(Boolean).length);
  assert.equal(got.unread, ladder.points.length - read.length);
  if (max === 0) assert.equal(got.top, null);
  else assert.deepEqual(got.top, { strike: ladder.points.find((point) => point.contracts24h === max).strike, contracts: max, share: max / sum });
  assert.ok(ladder.points.length >= 5);
}
assert.deepEqual(strikeFacts({ points: [] }), { total: null, traded: 0, unread: 0, top: null });
assert.deepEqual(strikeFacts({ points: [{ strike: 1, contracts24h: null }, { strike: 2, contracts24h: 0 }] }), { total: 0, traded: 0, unread: 1, top: null });
assert.deepEqual(strikeFacts({ points: [{ strike: 7, contracts24h: 4 }] }).top, { strike: 7, contracts: 4, share: 1 });

/* Every ladder: none lost, one asset's ladders side by side, the next to close first. */
const ordered = orderedLadders(ladders);
assert.equal(ordered.length, ladders.length);
assert.deepEqual(new Set(ordered), new Set(ladders));
const assets = ordered.map((ladder) => ladder.asset);
assert.deepEqual([...new Set(assets)].flatMap((asset) => assets.filter((value) => value === asset)), assets);
assert.equal(assets[0], "BTC");
for (let i = 1; i < ordered.length; i += 1) if (ordered[i].asset === ordered[i - 1].asset) assert.ok(ordered[i].closesAt >= ordered[i - 1].closesAt);
assert.deepEqual(orderedLadders([]), []);
