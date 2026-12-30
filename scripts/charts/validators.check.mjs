// The new charts of the Validators section: where a validator's stake comes from, tiers by address and by HYPE, validators
// per address, moves by validator, uptime. The expected figures are those the back wrote in another block of the same
// recording, or worked out here another way.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { stakeOrigin, tierSplit, validatorsPerAddress, movesByValidator, uptimeFacts } = await load("src/components/sections/validators/shared/charts-model.ts");
const close = (a, b, by = 1e-6) => Math.abs(a - b) <= by * Math.max(1, Math.abs(b));
const total = (list, value) => list.reduce((sum, one) => sum + value(one), 0);

for (const name of ["ok", "jailed", "inactive", "signer", "withheld", "description"]) {
  const { delegators, glance } = answer(`validators/validator.${name}.json`);
  const parts = stakeOrigin(delegators.data, glance.data.hype);
  assert.ok(close(total(parts, (part) => part.share), 1), `${name}: the parts are the whole stake`);
  assert.ok(close(total(parts.filter((part) => part.kind !== "notRead"), (part) => part.hype), delegators.data.hype), `${name}: known`);
  assert.equal(total(parts.filter((part) => part.kind !== "notRead"), (part) => part.addresses), delegators.data.rows.length);
  // The back rounds the share it gives; ours is worked out from the HYPE.
  assert.ok(Math.abs(1 - (parts.find((part) => part.kind === "notRead")?.share ?? 0) - delegators.data.shareOfItsStake) < 1e-4, `${name}: the back's own share`);
}
assert.equal(stakeOrigin({ rows: [], hype: 0, shareOfItsStake: null }, 5), null);

const { list, tiers, all, glance } = answer("validators/stakers.ok.json");
const split = tierSplit(tiers.data.rows, all.data.underLowestTier);
assert.equal(split.length, tiers.data.rows.length + 1);
assert.equal(total(split, (row) => row.addresses), all.data.stakers, "every staker is in one tier or in none");
assert.ok(close(total(split, (row) => row.hype), all.data.hype), "and all their HYPE");
assert.ok(close(total(split, (row) => row.shareOfHype), 1) && close(total(split, (row) => row.shareOfAddresses), 1));
assert.equal(tierSplit(answer("validators/stakers.partial.json").tiers.data.rows, null), null);

const slots = validatorsPerAddress(list.data.rows);
assert.equal(total(slots, (n) => n), list.data.rows.filter((row) => row.validators > 0).length);
assert.equal(slots[0], list.data.rows.filter((row) => row.validators === 1).length);
assert.equal(slots.at(-1), list.data.rows.filter((row) => row.validators >= 8).length);
assert.ok(glance.data.scope.addresses >= list.data.rows.length);

const { events, windows } = answer("validators/flows.ok.json");
const moves = movesByValidator(events.data);
assert.ok(close(total(moves.rows, (row) => row.netHype), 0), "what one loses another gains");
assert.ok(close(total(moves.rows, (row) => row.inHype), moves.hype) && close(total(moves.rows, (row) => row.outHype), moves.hype));
assert.equal(moves.moves, events.data.rows.filter((row) => row.kind === "moved").length);
// The back adds the same moves up in its own window, when it covers the same time.
const window = Object.values(windows.data.windows).find((one) => one.from === events.data.from && one.to === events.data.to);
if (window) assert.deepEqual([moves.moves, close(moves.hype, window.moved.hype)], [window.moved.moves, true], "the back's own moves");
assert.equal(movesByValidator({ ...events.data, total: events.data.total + 1 }), null, "a cut list is not added up");

const set = answer("validators/set.ok.json");
for (const id of ["day", "week", "month"]) {
  const facts = uptimeFacts(set.table.data.rows, id);
  const own = set.glance.data.uptime[id];
  assert.equal(facts.rows.length - facts.whole, own.under100, `${id}: under 100%`);
  assert.equal(facts.rows[0].uptime, own.lowest, `${id}: the lowest`);
  assert.equal(facts.rows.length + facts.without, set.table.data.rows.length);
}
