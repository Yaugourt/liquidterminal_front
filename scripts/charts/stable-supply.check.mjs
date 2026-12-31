// The charts of the Stablecoins overview, supply and reserve yield pages: the change of the spot balances day by day, the
// dollars within 0.2% of $1, the ERC-20 supply held or free, the payments as bars. The expected figures are those the back
// wrote in another block of the same recording, or worked out here another way.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const at = (name) => `src/components/sections/stablecoins/shared/${name}`;
const { dayChanges, depthRows } = await load(at("charts-model.ts"));
const { changeFacts } = await load(at("day-change-model.ts"));
const { erc20Split } = await load(at("erc20-model.ts"));
const close = (a, b, within = 1e-6) => Math.abs(a - b) <= within * Math.max(1, Math.abs(b));
const DAY = 86_400_000;

const overview = answer("stable/overview.ok.json");
for (const [name, history] of Object.entries(overview.history.data)) {
  for (const days of [30, 90, 365]) {
    const label = `${name} ${days}d`;
    const changes = dayChanges(history, days);
    const facts = changeFacts(changes);
    assert.equal(changes.length, days, label);
    assert.ok(changes.every((one, i) => i === 0 || one.at - changes[i - 1].at === DAY), `${label}: one a day`);
    assert.equal(changes.filter((one) => one.running).length, 1, `${label}: the last day is running`);
    assert.ok(changes.at(-1).running, label);
    // Worked out again from the values: full days only, both readings there.
    const values = history.values;
    const byHand = [];
    for (let i = values.length - days; i < values.length - 1; i++) if (values[i] !== null && values[i - 1] !== null) byHand.push(values[i] - values[i - 1]);
    assert.equal(facts.read, byHand.length, `${label}: days read`);
    assert.equal(facts.read + facts.missing, days - 1, `${label}: the running day is out of the counts`);
    assert.equal(facts.up, byHand.filter((change) => change > 0).length, `${label}: up`);
    assert.equal(facts.down, byHand.filter((change) => change < 0).length, `${label}: down`);
    assert.equal(facts.rise.change, Math.max(...byHand), `${label}: rise`);
    assert.equal(facts.fall.change, Math.min(...byHand), `${label}: fall`);
    assert.equal(facts.last.change, byHand.at(-1), `${label}: last`);
  }
}
// With no day missing, the changes add up to what the window gained: the back's own figure for 30 days.
const usdc = overview.history.data.usdc;
const d30 = usdc.windows.d30;
assert.equal(d30.daysWithoutReading, 0);
const span = Math.round((Date.parse(d30.to.day) - Date.parse(d30.from.day)) / DAY);
assert.ok(close(dayChanges(usdc, span).reduce((sum, one) => sum + one.change, 0), d30.change), "the changes add up to the window");

// A day next to a missing one has no change: never a change over two days.
const holed = { from: "2026-12-01", values: [10, null, 14, 13], lastAt: Date.parse("2026-12-04T10:00:00Z") };
assert.deepEqual(dayChanges(holed, 9).map((one) => one.change), [null, null, -1]);
assert.deepEqual(changeFacts(dayChanges(holed, 9)), { read: 0, up: 0, down: 0, missing: 2, last: null, rise: null, fall: null });

for (const row of depthRows(overview.books.data.rows)) {
  for (const side of [row.bid, row.ask]) if (!side.floor) assert.equal(side.requirement === "met", side.usd >= row.requiredUsd, `${row.symbol}: the dashed line says what the tag says`);
}

const supply = answer("stable/supply.ok.json");
const split = erc20Split(supply.reserve.data, supply.realSupply.data.rows);
assert.deepEqual(split.map((row) => row.symbol), ["USDC", "USDT0", "USDE"]);
for (const row of split) {
  assert.ok(Math.abs(row.held + row.free - row.supply) <= 0.02, `${row.symbol}: the two parts are the whole supply, to the cent`);
  assert.ok(Math.abs(row.heldShare + row.freeShare - 1) < 1e-5, `${row.symbol}: the two shares`);
  assert.ok(Math.abs(row.held / row.supply - row.heldShare) < 1e-5, `${row.symbol}: the drawn share is the written one`);
  // What is held is what is counted as dollars, within the tolerance of the check.
  const counted = supply.counted.data.parts.find((part) => part.symbol === row.symbol);
  assert.ok(Math.abs(row.held - counted.usd) <= 10, `${row.symbol}: held against counted`);
}
assert.deepEqual(erc20Split(null, supply.realSupply.data.rows).map((row) => row.symbol), ["USDT0", "USDE"]);

// One bar a payment: together they are what was paid in all.
const paid = answer("stable/reserve-yield.ok.json").yield.data;
assert.ok(close(paid.payments.reduce((sum, row) => sum + row.usd, 0), paid.paidInAllUsd, 1e-9));
