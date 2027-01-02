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

/* Overview: who holds the stake, and the net delegation day by day. */
const { netBySlot, groupOfName, stakeHolders } = await load("src/components/sections/validators/overview/charts-model.ts");

for (const id of ["day", "week", "month"]) {
  const window = windows.data.windows[id];
  const slots = netBySlot(window);
  assert.equal(slots.length, window.buckets.length);
  // The back adds the same window up on its own.
  assert.ok(close(slots.at(-1).total, window.netHype), `${id}: the last total is the back's net`);
  const half = window.buckets.slice(0, slots.length >> 1);
  assert.ok(close(slots[half.length - 1].total, total(half, (one) => one.delegatedHype) - total(half, (one) => one.undelegatedHype)), `${id}: halfway`);
}

const overview = answer("validators/overview.ok.json");
const { groups } = overview.concentration.data;
const holders = stakeHolders(overview.largest.data.rows, groups);
// The set answer writes the group of each validator: the same names must come out.
const written = new Set(set.table.data.rows.filter((row) => row.group !== null).map((row) => row.validator.address));
for (const row of overview.largest.data.rows) assert.equal(groupOfName(row.validator.name, groups) !== null, written.has(row.validator.address), `group of ${row.validator.name}`);
assert.equal(holders.grouped.validators, total(groups, (group) => group.validators), "the whole group is among the ten largest of this recording");
assert.ok(Math.abs(holders.grouped.share - total(groups, (group) => group.share)) < 1e-6);
assert.ok(Math.abs(holders.grouped.share + holders.single.share - overview.concentration.data.topTen.share) < 1e-6, "the ten largest");
assert.ok(Math.abs(holders.restShare - overview.concentration.data.others.share) < 1e-6, "the others");
assert.deepEqual(holders.rows.map((one) => one.grouped), [...holders.rows.map((one) => one.grouped)].sort((a, b) => b - a), "the group first");
assert.equal(groupOfName(null, groups), null, "a withheld name is in no group");

/* The Validators tab: stake by commission class, own stake, time away. */
const { commissionLanes, ownSummary, awayRows, durationText, MINIMUM_OWN_HYPE } = await load("src/components/sections/validators/set/charts-model.ts");
const registered = set.table.data.rows;

const lanes = commissionLanes(registered, set.commissions.data.classes);
assert.deepEqual(lanes.map((lane) => lane.key), set.commissions.data.classes.filter((one) => one.validators > 0).map((one) => one.key));
for (const lane of lanes) {
  const own = set.commissions.data.classes.find((one) => one.key === lane.key);
  assert.equal(lane.rows.length, own.validators, `${lane.key}: the back's own count`);
  assert.ok(close(total(lane.rows, (row) => row.hype), own.hype), `${lane.key}: the back's own stake`);
  const half = lane.rows.length / 2;
  assert.ok(lane.rows.filter((row) => row.hype < lane.medianHype).length <= half && lane.rows.filter((row) => row.hype > lane.medianHype).length <= half, `${lane.key}: as many on each side of the median`);
}

const mine = ownSummary(registered);
assert.equal(mine.active + mine.outside + mine.notRead, registered.length);
assert.equal(mine.active, set.glance.data.counts.active);
assert.equal(mine.activeUnder, 0, "every active validator of the recording holds the minimum");
assert.equal(mine.outsideUnder, registered.filter((row) => row.status !== "active" && row.ownHype !== null && row.ownHype < MINIMUM_OWN_HYPE).length);
assert.equal(mine.largest.ownHype, Math.max(...registered.map((row) => row.ownHype ?? 0)));
const unread = ownSummary(answer("validators/set.partial.json").table.data.rows);
assert.equal(unread.notRead, registered.length, "not read is not zero");
assert.equal(unread.active + unread.activeUnder + unread.outsideUnder, 0);

const gone = awayRows(registered);
assert.equal(gone.away.length, set.glance.data.uptime.month.under100);
assert.equal(gone.read, set.glance.data.counts.active);
assert.equal(gone.whole + gone.away.length, gone.read);
// The longest away is the lowest uptime the back gives, over the 43,200 minutes of 30 days.
assert.ok(Math.abs(gone.away[0].minutes - (1 - set.glance.data.uptime.month.lowest) * 43_200) < 1e-6);
for (const one of gone.away) assert.ok(Math.abs(one.minutes - Math.round(one.minutes)) < 0.01, "the recorded uptimes are whole minutes");
assert.deepEqual([durationText(200), durationText(58), durationText(120), durationText(0.2)], ["3h 20m", "58m", "2h", "<1m"]);
