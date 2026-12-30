// The two charts added to the Perpetuals Positioning tab, recomputed from the raw recording another way than the
// model: the size of the cohort's book hour by hour and the long share of each of its wallets.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { bookSeries, memberLean, median, leanRadius } = await load("src/components/sections/perpetuals/positioning/charts-model.ts");
const close = (got, want, what) => assert.ok(Math.abs(got - want) < 1e-6 * Math.max(1, Math.abs(want)), `${what}: ${got} instead of ${want}`);
const sum = (list, of) => list.reduce((total, item) => total + of(item), 0);

const recorded = answer("perps/positioning-168h-response-2026-12-08.json");
const history = recorded.history.data;
const book = bookSeries(history);
const stored = history.times.map((time, i) => [time, history.longNotional[i], history.shortNotional[i]]).filter(([, long, short]) => long !== null && short !== null);
assert.equal(book.hours.length, history.times.length);
assert.equal(book.present, stored.length);
assert.equal(book.present, history.coverage.present);
assert.deepEqual([book.first.time, book.first.longUsd, book.first.shortUsd], stored[0]);
assert.deepEqual([book.last.time, book.last.longUsd, book.last.shortUsd], stored.at(-1));
close(book.longChangeUsd, stored.at(-1)[1] - stored[0][1], "long change");
close(book.shortChangeUsd, stored.at(-1)[2] - stored[0][2], "short change");
// The share the Net bias line draws is this long part of the same book.
for (const hour of book.hours) {
  const i = history.times.indexOf(hour.time);
  if (hour.longUsd !== null) assert.ok(Math.abs(hour.longUsd / (hour.longUsd + hour.shortUsd) - history.longShare[i]) < 1e-3);
}

const members = recorded.members.data.rows;
const lean = memberLean(members);
const held = members.filter((m) => m.grossNotional > 0);
assert.equal(lean.wallets, held.length);
assert.equal(lean.empty, members.length - held.length);
assert.equal(sum(lean.groups, (g) => g.dots.length), lean.wallets);
// Middle wallet counted the other way: half of the others on each side.
const shares = held.map((m) => m.longNotional / m.grossNotional);
assert.ok(shares.filter((s) => s < lean.median).length <= held.length / 2 && shares.filter((s) => s > lean.median).length <= held.length / 2);
assert.equal(lean.moreLong, held.filter((m) => m.longNotional > m.shortNotional).length);
for (const group of lean.groups) {
  const of = held.filter((m) => m.pickedBy === group.id);
  assert.equal(group.dots.length, of.length);
  for (const dot of group.dots) {
    const raw = of.find((m) => m.address === dot.address);
    close(dot.share, raw.longNotional / (raw.longNotional + raw.shortNotional), "a wallet");
    assert.ok(dot.share >= 0 && dot.share <= 1);
  }
}

// Edges. No hour, an hour with one side missing, one hour.
const series = (long, short) => ({ times: long.map((_, i) => i * 3_600_000), longNotional: long, shortNotional: short, cohortSize: long.map(() => null), tradersScanned: long.map(() => 80) });
assert.deepEqual([bookSeries(series([], [])).present, bookSeries(series([], [])).last, bookSeries(series([], [])).longChangeUsd], [0, null, null]);
const holed = bookSeries(series([null, 10, 7], [3, null, 4]));
assert.deepEqual([holed.present, holed.hours[0].longUsd, holed.hours[0].shortUsd, holed.hours[1].shortUsd, holed.longChangeUsd, holed.hours[2].wallets], [1, null, null, null, 0, 80]);
assert.equal(median([3, 1, 2]), 2);
assert.equal(median([4, 1, 2, 3]), 2.5);
const wallet = (long, short, pickedBy = "volume") => ({ address: `0x${long}${short}`, pickedBy, longNotional: long, shortNotional: short, positions: 1 });
assert.equal(memberLean([]), null);
assert.equal(memberLean([wallet(0, 0)]), null);
const single = memberLean([wallet(0, 5, "both"), wallet(0, 0)]);
assert.deepEqual([single.wallets, single.empty, single.median, single.moreLong, single.groups.map((g) => g.id)], [1, 1, 0, 0, ["both"]]);
// Area follows the value: four times the positions, twice the radius.
assert.equal(leanRadius(400, 400), 2 * leanRadius(100, 400));
