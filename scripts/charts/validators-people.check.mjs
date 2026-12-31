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

// The queue by day, from our own record: one slot a UTC day, a day without a reading stays a hole.
const { queueByDay } = await load("src/components/sections/validators/flows/charts-model.ts");
const { parseQueueHistory } = await load("src/services/validators/parse.ts");
const recorded = (name) => answer(`history/queue-history.SYNTHETIC.${name}.json`);
for (const name of ["ok", "empty", "off", "down"]) assert.deepEqual(JSON.parse(JSON.stringify(parseQueueHistory(recorded(name)))), recorded(name), `${name}: read whole`);
assert.equal(parseQueueHistory({ ...recorded("ok"), data: { since: 3 } }).data, null, "an unknown shape is unavailable");
const queueDays = recorded("ok").data;
const byDays = queueByDay(queueDays);
const at = (day) => Date.parse(`${day}T00:00:00Z`);
assert.equal(byDays.values.length, (at(queueDays.days.at(-1).day) - at(queueDays.since)) / 86_400_000 + 1);
assert.equal(byDays.values.filter((value) => value !== null).length, queueDays.days.length);
for (const row of queueDays.days) assert.equal(byDays.values[(at(row.day) - byDays.from) / 86_400_000], row.queuedHype);
assert.deepEqual(queueByDay(recorded("empty").data).values, []);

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

/* ---- one validator ---- */

const { origin, isSplit, neighbours, againstGroup, commissionSlots, eventDays } = await load("src/components/sections/validators/validator/charts-model.ts");
const set = answer("validators/set.ok.json");
const rows = set.table.data.rows;
for (const name of ["ok", "jailed", "inactive", "signer", "withheld", "description", "partial"]) {
  const { identity, delegators, own, glance, events } = answer(`validators/validator.${name}.json`);
  const { address } = identity.data.validator;
  const stake = glance.data.hype;
  const parts = origin(delegators.data, own.data, stake, address);
  assert.ok(isSplit(parts), `${name}: something is read`);
  assert.ok(close(total(parts, (part) => part.share), 1, 1e-4), `${name}: the parts are the whole stake`);
  const ownPart = parts.find((part) => part.kind === "own");
  assert.equal(ownPart?.hype, own.data?.hype, `${name}: its own stake, when read`);
  const others = delegators.data.rows.filter((row) => row.address !== address);
  assert.ok(close(total(parts.filter((part) => part.kind === "address" || part.kind === "otherKnown"), (part) => part.hype), total(others, (row) => row.hype)), `${name}: the addresses read`);
  assert.ok(close(total(parts, (part) => part.hype), stake, 1e-4), `${name}: what is not read is the rest`);

  const around = neighbours(rows, address, glance.data.againstLastActive.rank);
  const self = around.find((one) => one.self);
  assert.equal(self.row.rank, glance.data.rank, `${name}: the same rank in the register of the Set tab`);
  assert.ok(around.some((one) => one.lastActive), `${name}: the edge is listed`);
  // The back writes the gap to the last active validator in the glance block.
  if (glance.data.againstLastActive.hype !== 0) assert.ok(close(-around.find((one) => one.lastActive).gap, glance.data.againstLastActive.hype, 1e-5), `${name}: the back's own gap`);

  const measures = againstGroup(rows, address);
  const commission = measures.find((one) => one.id === "commission");
  assert.equal(commission.own, glance.data.commission, `${name}: commission`);
  assert.deepEqual([commission.median, commission.lowest, commission.highest], [set.glance.data.commission.median, set.glance.data.commission.lowest, set.glance.data.commission.highest], `${name}: the back's own commission figures`);
  const rate = measures.find((one) => one.id === "rate");
  assert.deepEqual([rate.lowest, rate.highest], [set.glance.data.rates.day.lowest, set.glance.data.rates.day.highest]);
  assert.equal(measures.find((one) => one.id === "uptime").lowest, set.glance.data.uptime.month.lowest);
  assert.equal(rate.own, glance.data.rates?.day.net ?? null, `${name}: no rate outside the active group`);
  const slots = commissionSlots(commission);
  assert.equal(total(slots, (slot) => slot.validators), set.glance.data.counts.active);
  assert.equal(slots.filter((slot) => slot.own).length, 1, `${name}: its commission has a slot`);

  const days = eventDays(events.data, address);
  assert.ok(close(total(days, (day) => day.delegatedHype), events.data.delegated.hype), `${name}: delegated, day by day`);
  assert.ok(close(total(days, (day) => day.undelegatedHype), events.data.undelegated.hype), `${name}: undelegated, day by day`);
  assert.equal(eventDays({ ...events.data, total: events.data.total + 1 }, address), null);
}
// An address among the largest stakers that is the validator's own is counted once.
const self = { address: "0x1", hype: 40, shareOfItsStake: 0.4, shareOfTheirs: 1, rank: 1 };
const once = origin({ rows: [self, { ...self, address: "0x2", hype: 10 }], hype: 50, shareOfItsStake: 0.5 }, { hype: 40 }, 100, "0x1");
assert.deepEqual(once.map((part) => [part.kind, part.hype]), [["own", 40], ["address", 10], ["notRead", 50]]);
assert.equal(origin({ rows: [], hype: 0, shareOfItsStake: null }, null, 0, "0x1"), null);

// What each address delegates against the validators it uses: every address that delegates is in one lane, once.
const { sizeLanes } = await load("src/components/sections/validators/stakers/charts-model.ts");
const bySize = sizeLanes(listed);
const delegating = listed.filter((row) => row.hype > 0 && row.validators > 0);
assert.equal(new Set(bySize.flatMap((lane) => lane.rows.map((row) => row.address))).size, delegating.length);
assert.equal(bySize[0].rows.length, listed.filter((row) => row.validators === 1 && row.hype > 0).length);
for (const lane of bySize) {
  const under = lane.rows.filter((row) => row.hype < lane.medianHype).length;
  const over = lane.rows.filter((row) => row.hype > lane.medianHype).length;
  assert.equal(under, over, `${lane.id}: as many under the median as over it`);
}
assert.deepEqual(sizeLanes([]), []);

// The axis of the net: two marks never read the same, and a half million is not written "-0M".
const { netTicks } = await load("src/components/sections/validators/overview/charts-model.ts");
const { amountAxis } = await load("src/components/sections/validators/shared/format.ts");
for (const values of [[0, -480_123.4, -1_520_000.7, -2_263_912.18], [0, 12.4, 31], [0, 0, 0], [0, 7_000_001, -350]]) {
  const marks = netTicks(values);
  const written = marks.map(amountAxis(marks));
  assert.equal(new Set(written).size, marks.length, written.join(" "));
}
assert.ok(netTicks([0, -480_123.4, -2_263_912.18]).map(amountAxis(netTicks([0, -480_123.4, -2_263_912.18]))).includes("-1.5M"));

// Every staker by size: nobody is lost between the drawing and the sentence, and a tier is where the back says it starts.
const { sizeFacts } = await load("src/components/sections/validators/stakers/charts-model.ts");
for (const file of ["stakers.ok", "stakers.sizes-2026-12-30"]) {
  const { sizes } = answer(`validators/${file}.json`);
  const facts = sizeFacts(sizes.data);
  assert.equal(facts.dust + total(facts.steps, (step) => step.addresses), sizes.data.stakers);
  assert.deepEqual(facts.steps.filter((step) => step.tier).map((step) => step.fromHype), [10, 100, 1_000, 10_000, 100_000], "Diamond has no step of its own");
  assert.equal(facts.over + facts.under, total(sizes.data.near, (tier) => tier.under + tier.exact + tier.over));
  // Just over a tier is part of the step that starts there, which is wider.
  for (const step of facts.steps.filter((one) => one.tier)) assert.ok(sizes.data.near.find((tier) => tier.label === step.tier).over <= step.addresses);
}
