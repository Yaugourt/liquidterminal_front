// The chart of the HIP-3 Auctions tab (registration attempts by month), checked against the other blocks of the answer.
// hip3-auctions-by-month-derived.json is the recorded default answer of 2026-12-07 with the `registrationsByMonth` block
// of the DEXs answer of the same day added: the auctions route was not recorded again with the field.
import assert from "node:assert/strict";
import { load, answer } from "./load.mjs";

const { attemptsByMonth } = await load("src/components/sections/hip3/auctions/charts-model.ts");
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
