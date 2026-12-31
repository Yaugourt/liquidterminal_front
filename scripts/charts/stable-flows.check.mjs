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

// The kept flows: a whole number of slots, holes left as holes, and the sums added up another way.
const { slotsOf, stepsOf, flowsKept, keptWords } = await load("src/components/sections/stablecoins/flows/history-model.ts");
const { parseFlowsHistory } = await load("src/services/stable/parse.ts");
const recorded = (name) => answer(`history/flows-history.SYNTHETIC.${name}.json`);
for (const name of ["ok", "empty", "off", "down"]) assert.deepEqual(JSON.parse(JSON.stringify(parseFlowsHistory(recorded(name)))), recorded(name), `${name}: read whole`);
assert.equal(parseFlowsHistory({ ...recorded("ok"), data: { since: 3 } }).data, null, "an unknown shape is unavailable");
const history = recorded("ok");
const byDay = slotsOf(history.data, "day");
const byHour = slotsOf(history.data, "hour");
const span = (Date.parse(history.data.days.at(-1).day) - Date.parse(history.data.since)) / 86_400_000 + 1;
assert.equal(byDay.slots.length, span);
assert.equal(byDay.slots.filter((slot) => slot === null).length, span - history.data.days.length, "a day without a row is a hole");
assert.equal(byHour.slots.filter((slot) => slot !== null).length, history.data.hours.length);
byHour.slots.forEach((slot, i) => slot && assert.equal(slot.at, byHour.from + i * 3_600_000));
const kept = flowsKept(history.data, history.readAt);
assert.equal(history.data.days.reduce((sum, one) => sum + one.hours, 0), history.data.keptHours);
assert.equal(kept.missingHours, 29, "one whole day, and 5 hours of another");
assert.equal(kept.wholeDays, 8);
assert.match(keptWords(kept), /^The first and the last day are part of a day\. 29 hours were not read$/);
// Past the days the service answers, the first one is any day: whole, or with a hole that counts as one.
const cut = { ...history.data, days: history.data.days.slice(2) };
const later = flowsKept(cut, history.readAt);
assert.equal(later.from, Date.parse(`${cut.days[0].day}T00:00:00Z`));
assert.equal(later.firstIsPart, false);
const holed = flowsKept({ ...cut, days: [{ ...cut.days[0], hours: 20 }, ...cut.days.slice(1)] }, history.readAt);
assert.equal(holed.missingHours, later.missingHours + 4);
assert.match(keptWords(later), /^The last day is part of a day/);
assert.ok(close(kept.netUsd, history.data.days.reduce((sum, one) => sum + one.inUsd - one.outUsd, 0)));
assert.deepEqual(stepsOf(history.data), ["day", "hour"]);
assert.deepEqual(stepsOf({ ...history.data, days: history.data.days.slice(0, 3) }), ["hour"]);
assert.deepEqual(stepsOf(recorded("empty").data), []);
assert.deepEqual(slotsOf(recorded("empty").data, "day").slots, []);
