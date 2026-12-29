// HIP-4 Overview, "Listed against traded": every share recomputed from the recorded answer another way than the model.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { listedByCategory } = await load("src/components/sections/hip4/overview/charts-model.ts");
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} is not ${b}`);

const data = answer("hip4/overview-normal.json");
const rows = data.byCategory.data.rows;
const model = listedByCategory(rows);
assert.equal(model.verdict, "ok");
assert.equal(model.rows.length, rows.length);
// The totals come from the ribbon, another block of the same answer.
const glance = data.glance.data;
assert.equal(model.markets, glance.marketsOpen.total);
assert.equal(model.contracts, glance.contracts24h);
for (const row of model.rows) {
  const raw = rows.find((entry) => entry.category === row.id);
  near(row.marketsShare, raw.marketsOpen / glance.marketsOpen.total, `${row.id} markets`);
  // The back's share against the same figure divided by the ribbon's total.
  near(row.contractsShare, raw.contracts24h / glance.contracts24h, `${row.id} contracts`);
}
near(model.rows.reduce((sum, row) => sum + row.marketsShare, 0), 1, "markets add up");
near(model.rows.reduce((sum, row) => sum + row.contractsShare, 0), 1, "contracts add up");
assert.deepEqual(model.rows.map((row) => row.id), [...rows].sort((a, b) => b.contracts24h - a.contracts24h).map((row) => row.category));

// Volumes not read: no comparison, never zeros.
const missing = listedByCategory(answer("hip4/overview-contexts-missing.json").byCategory.data.rows);
assert.equal(missing.verdict, "no-contracts");
assert.equal(missing.contracts, null);
assert.ok(missing.rows.every((row) => row.contractsShare === null));

const group = (category, marketsOpen, contracts24h, shareOfContracts) => ({ category, marketsOpen, contracts24h, shareOfContracts, outcomesOpen: marketsOpen });
assert.equal(listedByCategory([]).verdict, "no-market");
assert.equal(listedByCategory([group("price", 3, 9, 1)]).verdict, "one-group");
assert.equal(listedByCategory([group("price", 3, 0, null), group("sports", 1, 0, null)]).verdict, "nothing-traded");
// A true 0 stays a row and stays 0.
const zero = listedByCategory([group("price", 3, 0, 0), group("sports", 1, 5, 1)]);
assert.deepEqual(zero.rows.map((row) => [row.id, row.marketsShare, row.contractsShare]), [["sports", 0.25, 1], ["price", 0.75, 0]]);
// One volume unread: its share is null and the total is not a partial sum.
const part = listedByCategory([group("price", 3, null, null), group("sports", 1, 5, 1)]);
assert.equal(part.contracts, null);
assert.equal(part.rows[1].contractsShare, null);
