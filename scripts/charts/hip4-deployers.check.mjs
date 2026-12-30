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
