// HIP-4 Deployers, "Listed against traded": every share recomputed from the recorded `table` block, not the `shares` one.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { listedByDeployer } = await load("src/components/sections/hip4/deployers/charts-model.ts");
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} is not ${b}`);

for (const file of ["deployers-normal", "deployers-four-entries", "deployers-copy-stale"]) {
  const data = answer(`hip4/${file}.json`);
  const table = data.table.data.rows;
  const model = listedByDeployer(data.shares.data);
  const markets = table.reduce((sum, row) => sum + row.marketsOpen, 0);
  const contracts = table.reduce((sum, row) => sum + row.contracts24h, 0);
  assert.equal(model.verdict, "ok", file);
  assert.equal(model.rows.length, table.length, file);
  assert.equal(model.markets, markets, file);
  assert.equal(model.contracts, contracts, file);
  for (const row of model.rows) {
    const raw = table.find((entry) => entry.deployer === row.id);
    near(row.marketsShare, raw.marketsOpen / markets, `${file} ${row.id} markets`);
    near(row.contractsShare, raw.contracts24h / contracts, `${file} ${row.id} contracts`);
  }
  // A deployer with nothing open stays, at a true 0 on both sides.
  for (const raw of table.filter((entry) => entry.marketsOpen === 0 && entry.contracts24h === 0)) {
    const row = model.rows.find((entry) => entry.id === raw.deployer);
    assert.deepEqual([row.marketsShare, row.contractsShare], [0, 0], `${file} ${raw.deployer}`);
  }
}

const missing = listedByDeployer(answer("hip4/deployers-contexts-missing.json").shares.data);
assert.equal(missing.verdict, "no-contracts");
assert.equal(missing.contracts, null);

const measure = (parts) => ({ total: null, largest: null, parts });
assert.equal(listedByDeployer({ markets: measure([]), contracts24h: measure([]) }).verdict, "no-market");

// Contracts per USDC locked: from the `table` block, against the totals of the `shares` block.
const { perLocked, tradedOfOpen } = await load("src/components/sections/hip4/deployers/charts-model.ts");
for (const file of ["deployers-normal", "deployers-four-entries"]) {
  const data = answer(`hip4/${file}.json`);
  const model = perLocked(data.table.data.rows);
  const value = (measure, deployer) => data.shares.data[measure].parts.find((part) => part.deployer === deployer).value;
  for (const row of model.rows) assert.equal(row.ratio, value("contracts24h", row.deployer) / value("collateralUsdc", row.deployer), `${file} ${row.deployer}`);
  assert.equal(model.rows.length + model.empty.length + model.unread.length, data.table.data.rows.length, file);
  for (const deployer of model.empty) assert.equal(value("collateralUsdc", deployer), 0);
  assert.equal(model.overall, data.shares.data.contracts24h.total / data.shares.data.collateralUsdc.total, `${file} overall`);
  assert.ok(model.rows.every((row, i) => i === 0 || row.ratio <= model.rows[i - 1].ratio));
}
assert.deepEqual(perLocked(answer("hip4/deployers-normal.json").table.data.rows).empty, ["port", "txyz"]);
const unread = perLocked(answer("hip4/deployers-contexts-missing.json").table.data.rows);
assert.deepEqual([unread.rows.length, unread.overall, unread.unread.length], [0, null, 5]);

// Open markets that traded, from the Activity tab's recording: the totals are those of its `where` block.
const where = answer("hip4/activity-normal.json").where.data;
const traded = tradedOfOpen(where.byDeployer);
assert.equal(traded.open, where.marketsOpen);
assert.equal(traded.traded, where.marketsTraded);
assert.ok(traded.rows.every((row) => row.open > 0 && row.idle + row.traded === row.open));
assert.deepEqual(traded.none, ["txyz"]);
// A count not read for one deployer says nothing of the whole.
assert.equal(tradedOfOpen(answer("hip4/activity-contexts-missing.json").where.data.byDeployer), null);
assert.deepEqual(tradedOfOpen([]), { rows: [], none: [], open: 0, traded: 0 });
