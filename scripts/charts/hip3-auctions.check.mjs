// The chart of the HIP-3 Auctions tab (registration attempts by month), checked against the other blocks of the answer.
// hip3-auctions-by-month-derived.json is the recorded default answer of 2026-12-07 with the `registrationsByMonth` block
// of the DEXs answer of the same day added: the auctions route was not recorded again with the field.
import assert from "node:assert/strict";
import { load, answer } from "./load.mjs";

const { attemptsByMonth, dexTimeline, latestMonths, DEX_LANES } = await load("src/components/sections/hip3/auctions/charts-model.ts");
const { parseHip3Auctions } = await load("src/services/hip3/parse.ts");

const made = answer("hip3/hip3-auctions-by-month-derived.json");
const block = parseHip3Auctions(made).registrationsByMonth;
assert.equal(block.status, "ok");
const view = attemptsByMonth(block.data, block.readAt);

// Over all time, the registrations by DEX and the failed causes of the same answer count the same attempts.
assert.equal(made.byDex.data.window, "all");
assert.equal(view.totalRegistered, made.byDex.data.rows.reduce((sum, row) => sum + row.registered, 0));
assert.equal(view.totalFailed, made.causes.data.causes.reduce((sum, cause) => sum + cause.count, 0));
assert.equal(view.failedShare, made.causes.data.failed / (made.causes.data.failed + made.byDex.data.total));
// Every month from the first to the read, none skipped.
const first = new Date(view.firstAt);
const last = new Date(block.readAt);
assert.equal(view.months.length, (last.getUTCFullYear() - first.getUTCFullYear()) * 12 + last.getUTCMonth() - first.getUTCMonth() + 1);
view.months.forEach((month, i) => assert.equal(month, new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i)).toISOString().slice(0, 7)));
assert.deepEqual([view.firstPartial, view.running, view.lastFull], [true, view.months.length - 1, view.months.length - 2]);

// The recorded 30-day window holds the month under way and the end of the month before it: no more failed than the two.
const thirty = answer("hip3/hip3-auctions-window-30d.json").causes.data.failed;
assert.ok(thirty >= view.failed.at(-1) && thirty <= view.failed.at(-1) + view.failed.at(-2), `${thirty} failed over 30 days`);

// Edges: nothing, one month, a month with nothing, and an older back without the block.
assert.equal(attemptsByMonth({ months: [], registered: [], failed: [], byDex: [], firstAt: null }, block.readAt), null);
const one = attemptsByMonth({ months: ["2026-01"], registered: [0], failed: [0], byDex: [], firstAt: null }, null);
assert.deepEqual([one.failedShare, one.running, one.firstPartial, one.lastFull], [null, null, false, 0]);
assert.equal("registrationsByMonth" in parseHip3Auctions(answer("hip3/hip3-auctions-default.json")), false);

// Which DEX registered when, against the counts by DEX of the same answer (all time) and the monthly totals.
const timeline = dexTimeline(block.data, block.readAt);
const registeredBy = new Map(made.byDex.data.rows.map((row) => [row.dex, row.registered]));
assert.equal(timeline.dexes, made.byDex.data.rows.filter((row) => row.dex !== null).length);
for (const lane of timeline.lanes) {
  const expected = lane.others.length > 0 ? lane.others.reduce((sum, dex) => sum + registeredBy.get(dex), 0) : registeredBy.get(lane.dex);
  assert.equal(lane.total, expected, `${lane.dex ?? "others"}: all months`);
}
assert.equal(timeline.lanes.length, Math.min(registeredBy.size, DEX_LANES + 1));
view.months.forEach((month, i) => assert.equal(timeline.lanes.reduce((sum, lane) => sum + lane.counts[i], 0), view.registered[i], `${month}: all DEXs`));
assert.equal(timeline.lastFull, view.lastFull);
const inMonth = block.data.byDex.filter((entry) => entry.registered[view.lastFull] > 0).map((entry) => entry.dex);
assert.deepEqual([...timeline.inLastFull].sort(), inMonth.sort());
const latestOf = latestMonths(block.data);
for (const entry of block.data.byDex) {
  const own = block.data.months.filter((_, i) => entry.registered[i] > 0);
  assert.equal(latestOf.get(entry.dex), own.at(-1), `${entry.dex}: latest month`);
}
assert.equal(dexTimeline({ months: [], registered: [], failed: [], byDex: [], firstAt: null }, null), null);
// One DEX over the lanes keeps its name; two share a lane.
const dexes = (n) => ({ months: ["2026-01"], registered: [n], failed: [0], byDex: Array.from({ length: n }, (_, i) => ({ dex: `d${i}`, registered: [1] })), firstAt: null });
assert.equal(dexTimeline(dexes(DEX_LANES + 1), null).lanes.length, DEX_LANES + 1);
assert.deepEqual(dexTimeline(dexes(DEX_LANES + 1), null).lanes.at(-1).others, []);
assert.equal(dexTimeline(dexes(DEX_LANES + 3), null).lanes.at(-1).total, 3);
