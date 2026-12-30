// The charts of the Stablecoins flows page: the net of the HyperEVM route added up by hour, and the large credits.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { runningNet, largeCredits, receiverRows } = await load("src/components/sections/stablecoins/flows/charts-model.ts");
const close = (a, b) => Math.abs(a - b) <= 0.01;

const { glance, hours, largest } = answer("stable/flows.ok.json");
const net = runningNet(hours.data.rows);
assert.equal(net.length, glance.data.window.hours);
assert.ok(close(net.at(-1).netUsd, glance.data.netUsd), "the last hour is the net of the page's head");
assert.ok(close(net.at(-1).netUsd, glance.data.usd - glance.data.out.usd));
net.forEach((point, i) => assert.ok(close(point.netUsd, hours.data.rows.slice(0, i + 1).reduce((sum, hour) => sum + hour.usd - hour.outUsd, 0))));

const credits = largeCredits(largest.data);
assert.equal(credits.lanes.reduce((sum, lane) => sum + lane.rows.length, 0) + credits.notShown, largest.data.total);
if (credits.notShown === 0) assert.ok(close(credits.lanes.reduce((sum, lane) => sum + lane.usd, 0), largest.data.usd));
for (const lane of credits.lanes) {
  assert.ok(lane.rows.every((row) => row.usd >= credits.fromUsd && row.linkedContract === (lane.id === "linked")));
  if (lane.medianUsd !== null) assert.ok(lane.rows.filter((row) => row.usd <= lane.medianUsd).length >= lane.rows.length / 2);
}
assert.ok(credits.lanes.find((lane) => lane.id === "linked").usd <= glance.data.toLinkedContract.usd + 0.01, "part of what the linked contract received");
assert.equal(largeCredits({ ...largest.data, total: 70 }).notShown, 70 - largest.data.rows.length);
assert.equal(largeCredits({ ...largest.data, rows: [], total: 0 }).lanes[0].medianUsd, null);

// Who was credited: the two rows are the whole window, and the large ones are counted by hand on the recording.
const [linked, others] = receiverRows(glance.data, largest.data);
assert.ok(close(linked.usd + others.usd, glance.data.usd));
assert.equal(linked.credits + others.credits, glance.data.credits);
assert.equal(linked.accounts + others.accounts, glance.data.receivingAccounts);
assert.ok(close(others.averageUsd, others.usd / others.credits));
assert.equal(linked.large.credits, largest.data.rows.filter((row) => row.linkedContract).length);
assert.equal(linked.large.credits + others.large.credits, largest.data.total);
assert.equal(receiverRows(glance.data, { ...largest.data, total: 70 })[0].large, null, "a part of the list gives no count");
assert.equal(receiverRows(glance.data)[1].large, null);
