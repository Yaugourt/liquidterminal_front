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
