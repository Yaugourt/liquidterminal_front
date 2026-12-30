// What the Flows, Stakers and One validator tabs draw beyond `validators.check.mjs`: the weight of the largest
// withdrawals, the spread of the addresses over validators, the backing by number of addresses, who is behind a
// validator and where it stands. The expected figures are worked out here from the recorded answers, another way than
// the models do, or are those the back wrote in another block of the same recording.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const close = (a, b, by = 1e-6) => Math.abs(a - b) <= by * Math.max(1, Math.abs(b));
const total = (list, value) => list.reduce((sum, one) => sum + value(one), 0);

/* ---- flows ---- */

const { queueWeight } = await load("src/components/sections/validators/flows/charts-model.ts");
const flows = answer("validators/flows.ok.json");
for (const id of ["queueAll", "queue"]) {
  const queue = flows[id].data;
  const weight = queueWeight(queue);
  const largest = queue.rows.map((row) => row.hype).sort((a, b) => b - a);
  assert.equal(weight.ranks.length, queue.rows.length);
  assert.ok(weight.ranks.every((row, i) => row.hype === largest[i]), `${id}: the largest first`);
  assert.ok(close(weight.ranks[0].share, largest[0] / queue.hype));
  assert.ok(close(weight.ranks.at(-1).cumulative, Math.min(1, total(largest, (hype) => hype) / queue.hype)), `${id}: the listed`);
  for (const step of weight.tops) assert.ok(close(step.hype, total(largest.slice(0, step.top), (hype) => hype)), `${id}: top ${step.top}`);
  assert.equal(weight.tops.at(-1).top, queue.rows.length);
  assert.equal(weight.rest?.withdrawals ?? 0, queue.withdrawals - queue.rows.length, `${id}: not listed`);
  if (weight.rest) assert.ok(close(weight.rest.share + weight.tops.at(-1).share, 1), `${id}: listed and not listed are the queue`);
  // The release days, a table of their own, hold the whole queue.
  assert.equal(total(queue.days, (day) => day.withdrawals), queue.withdrawals, `${id}: withdrawals by day`);
  assert.ok(close(total(queue.days, (day) => day.hype), queue.hype), `${id}: HYPE by day`);
}
assert.equal(queueWeight({ rows: [], hype: 0, withdrawals: 0 }), null);

/* ---- stakers ---- */

const { spread, backingLanes } = await load("src/components/sections/validators/stakers/charts-model.ts");
const stakers = answer("validators/stakers.ok.json");
const listed = stakers.list.data.rows;
const of = spread(listed);
assert.equal(of.delegating + of.none, listed.length);
assert.equal(of.none, listed.filter((row) => row.validators === 0).length);
assert.equal(of.slots[0].addresses, listed.filter((row) => row.validators === 1).length);
assert.ok(close(of.slots[0].hype, total(listed.filter((row) => row.validators === 1), (row) => row.hype)));
assert.ok(close(of.slots.at(-1).hype, total(listed.filter((row) => row.validators >= 8), (row) => row.hype)));
assert.ok(close(total(of.slots, (slot) => slot.shareOfHype), 1));
// The back adds what the same addresses delegate.
assert.ok(close(total(of.slots, (slot) => slot.hype), stakers.glance.data.delegatedHype, 1e-5), "the HYPE of the slots is what they delegate");
assert.equal(spread([]), null);

for (const name of ["ok", "partial"]) {
  const { backing } = answer(`validators/stakers.${name}.json`);
  const lanes = backingLanes(backing.data.rows);
  assert.equal(total(lanes, (lane) => lane.rows.length), backing.data.rows.length, `${name}: every active validator in one lane`);
  const bounds = { none: [0, 0], few: [1, 5], some: [6, 10], more: [11, 20], many: [21, Infinity] };
  for (const lane of lanes) {
    assert.ok(lane.rows.every((row) => row.addresses >= bounds[lane.id][0] && row.addresses <= bounds[lane.id][1]), `${name}: ${lane.id}`);
    const shares = lane.rows.map((row) => row.shareOfItsStake);
    assert.ok(shares.filter((share) => share < lane.median).length <= shares.length / 2 && shares.filter((share) => share > lane.median).length <= shares.length / 2, `${name}: ${lane.id} median`);
  }
  assert.equal(total(lanes, (lane) => lane.rows.filter((row) => row.shareOfItsStake > 0.5).length), backing.data.overHalf, `${name}: the back's own count over half`);
}
