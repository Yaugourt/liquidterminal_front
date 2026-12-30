// The charts of the HIP-3 DEXs tab (turnover by DEX by day, oracle gap and volume of every live market, markets added by
// month), recomputed from the recorded answers another way.
import assert from "node:assert/strict";
import { load, answer } from "./load.mjs";

const { dexTurnover, TURNOVER_LINES } = await load("src/components/sections/hip3/dexs/charts-model.ts");
const { turnoverOf, turnoverText, medianOf, dayMarks, TURNOVER_OI_FLOOR_USD } = await load("src/components/sections/hip3/shared/turnover.ts");

const ORDER = ["xyz", "io", "para", "mkts"];
const close = (a, b, label) => assert.ok(Math.abs(a - b) <= 1e-6, `${label}: ${a} against ${b}`);
const historyOf = (name) => answer(`hip3/${name}.json`).history.data;

for (const name of ["hip3-history-30d", "hip3-history-90d", "hip3-history-all", "hip3-history-gaps-30d", "hip3-history-table-just-started"]) {
  const data = historyOf(name);
  const view = dexTurnover(data, ORDER);
  // Day by day from the raw series, keyed by date rather than by position.
  const byDay = (series) => new Map(data.days.map((day, i) => [day, { v: series.volumeUsd[i], o: series.oiUsd[i] }]));
  assert.ok(!view.days.includes(data.incomplete.day), `${name}: the day in progress is not drawn`);
  assert.equal(view.days.at(-1), data.days.filter((day) => day !== data.incomplete.day).at(-1), name);
  const halted = data.dexes.filter((dex) => dex.status === "halted" && dex.volumeUsd.some((v, i) => v !== null && data.days[i] !== data.incomplete.day));
  assert.equal(view.halted, halted.length, `${name}: halted DEXs with rows are counted`);
  const drawable = [];
  const never = [];
  const under = new Set();
  for (const series of data.dexes.filter((dex) => dex.status !== "halted" && dex.volumeUsd.length > 0)) {
    const rows = [...byDay(series)].filter(([day, r]) => day !== data.incomplete.day && r.v !== null && r.o !== null);
    const over = rows.filter(([, r]) => r.o >= 1_000_000);
    if (over.length === 0) {
      if (rows.length > 0) never.push(series.dex);
      continue;
    }
    drawable.push(series.dex);
    if (drawable.length <= TURNOVER_LINES) for (const [day, r] of rows) if (r.o < 1_000_000) under.add(day);
  }
  assert.deepEqual(view.lines.map((line) => line.dex), ORDER.filter((dex) => drawable.includes(dex)).slice(0, TURNOVER_LINES), `${name}: lines`);
  assert.deepEqual(view.underFloor, never, `${name}: DEXs under the floor`);
  assert.equal(view.underFloorDays, under.size, `${name}: gap days under the floor`);
  for (const line of view.lines) {
    const raw = byDay(data.dexes.find((dex) => dex.dex === line.dex));
    const ratios = [];
    view.days.forEach((day, i) => {
      const { v, o } = raw.get(day);
      const expected = v === null || o === null || o < 1_000_000 ? null : v / o;
      assert.equal(line.values[i], expected, `${name} ${line.dex} ${day}`);
      if (expected !== null) ratios.push([day, expected]);
    });
    assert.equal(line.points, ratios.length);
    assert.deepEqual(line.last, { day: ratios.at(-1)[0], value: ratios.at(-1)[1] });
    const sorted = ratios.map(([, r]) => r).sort((a, b) => a - b);
    const mid = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    assert.equal(line.median, mid);
  }
}

// The recorded book of `mkts` is a few thousand dollars: it is under the floor and named.
assert.deepEqual(dexTurnover(historyOf("hip3-history-30d"), ORDER).underFloor, ["mkts"]);
// Two DEXs under the floor on the same day make one day, not two.
{
  const dex = (name, oiUsd) => ({ dex: name, status: "active", volumeUsd: [1e6, 1e6, 1e6], oiUsd });
  const data = { ...historyOf("hip3-history-30d"), days: ["2026-12-01", "2026-12-02", "2026-12-03"], dexes: [dex("a", [5e5, 5e5, 2e6]), dex("b", [5e5, 3e6, 2e6])] };
  assert.equal(dexTurnover(data, ["a", "b"]).underFloorDays, 2);
}

// Edges: nothing, one day, a gap, only the day in progress, more DEXs than colours.
const series = (dex, volumeUsd, oiUsd, status = "active") => ({ dex, status, volumeUsd, oiUsd });
const made = (days, dexes, incomplete = null) => ({ days, dexes, incomplete, coverage: { missingDays: 0 } });
assert.deepEqual(dexTurnover(made([], []), []).lines, []);
assert.deepEqual(dexTurnover(made(["2026-01-01"], [series("a", [2e6], [4e6])]), []).lines[0].values, [0.5]);
const gap = dexTurnover(made(["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"], [series("a", [null, 1e6, null, 3e6], [null, 2e6, 2e6, 3e6])]), []);
assert.deepEqual(gap.days, ["2026-01-02", "2026-01-03", "2026-01-04"]);
assert.deepEqual(gap.lines[0].values, [0.5, null, 1]);
assert.deepEqual(dexTurnover(made(["2026-01-01"], [series("a", [1e6], [2e6])], { day: "2026-01-01" }), []).lines, []);
const five = dexTurnover(made(["2026-01-01"], "abcde".split("").map((dex, i) => series(dex, [1e6 * (5 - i)], [2e6]))), []);
assert.deepEqual([five.lines.map((line) => line.dex), five.beyond], [["a", "b", "c", "d"], 1]);
assert.equal(turnoverOf(0, 2e6), 0);
assert.equal(turnoverOf(1, 0), null);
assert.equal(turnoverOf(null, 2e6), null);
assert.equal(turnoverOf(1, TURNOVER_OI_FLOOR_USD - 1, TURNOVER_OI_FLOOR_USD), null);
assert.equal(turnoverText(0), "0.00×");
assert.equal(turnoverText(0.001), "<0.01×");
assert.equal(turnoverText(1.234), "1.23×");
assert.equal(medianOf([]), null);
assert.equal(medianOf([3, 1, 2, 4]), 2.5);
assert.deepEqual(dayMarks(["a", "b", "c"], (d) => d).map((m) => m.index), [0, 1, 2]);

/* ------------------------------------------------------------------ */
/* Every live market by DEX, and the markets added by month            */
/* ------------------------------------------------------------------ */

// hip3-dexs-live-markets.json is the recorded answer of /hip3/dexs with the `liveMarkets` and `registrationsByMonth` blocks.
// The symbol of the collateral that is no longer issued is blanked in it: the site never writes that name.
const { gapLanes, volumeLanes, marketsAdded } = await load("src/components/sections/hip3/dexs/charts-model.ts");
const { monthParts, lastFullMonth, monthName, monthTick } = await load("src/components/sections/hip3/shared/months.ts");
const { parseHip3Dexs } = await load("src/services/hip3/parse.ts");

const recorded = answer("hip3/hip3-dexs-live-markets.json");
const dexes = recorded.liveMarkets.data.dexes;
const flat = dexes.flatMap((entry) => entry.markets.map((market) => ({ ...market, dex: entry.dex })));
// The DEX rows of the same answer count the live markets another way.
for (const entry of dexes) assert.equal(entry.markets.length, recorded.registry.data.rows.find((row) => row.dex === entry.dex).markets.live, entry.dex);
assert.equal(flat.length, recorded.ribbon.data.markets.live);

const middle = (values) => {
  const sorted = Float64Array.from(values).sort();
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
};

const gaps = gapLanes(dexes);
assert.deepEqual(gaps.lanes.map((lane) => lane.dex), dexes.map((entry) => entry.dex));
assert.equal(gaps.drawn + gaps.missing, flat.length);
assert.equal(gaps.above, flat.filter((m) => m.gapBp > 0).length);
assert.equal(gaps.below, flat.filter((m) => m.gapBp !== null && m.gapBp < 0).length);
for (const lane of gaps.lanes) {
  const values = flat.filter((m) => m.dex === lane.dex && m.gapBp !== null).map((m) => m.gapBp);
  assert.equal(lane.points.length, values.length, lane.dex);
  assert.equal(lane.median, middle(values), `${lane.dex} median`);
}
const sizes = flat.filter((m) => m.gapBp !== null).map((m) => Math.abs(m.gapBp));
const edge = gaps.domain[1];
assert.equal(gaps.domain[0], -edge);
assert.equal(gaps.past, sizes.filter((size) => size > edge).length);
assert.ok(gaps.past <= Math.floor(sizes.length / 10), "nine markets in ten are inside the scale");
assert.equal(Math.abs(gaps.widest.value), Math.max(...sizes));

const volumes = volumeLanes(dexes);
assert.equal(volumes.drawn, flat.filter((m) => m.volumeUsd > 0).length);
assert.equal(volumes.noVolume, flat.filter((m) => m.volumeUsd === 0).length);
assert.equal(volumes.unread, flat.filter((m) => m.volumeUsd === null).length);
const traded = flat.filter((m) => m.volumeUsd > 0).map((m) => m.volumeUsd);
assert.ok(10 ** volumes.base <= Math.min(...traded) && 10 ** (volumes.base + 1) > Math.min(...traded), "the scale starts at the power of ten under the smallest");
assert.ok(10 ** (volumes.base + volumes.decades) >= Math.max(...traded));
for (const entry of volumes.largest) {
  const sorted = flat.filter((m) => m.dex === entry.dex && m.volumeUsd > 0).sort((a, b) => b.volumeUsd - a.volumeUsd);
  const total = recorded.registry.data.rows.find((row) => row.dex === entry.dex).volumeUsd;
  assert.equal(entry.market, sorted[0].market);
  // Against the DEX's own volume in the registry, not against the sum the model makes.
  close(entry.share, sorted[0].volumeUsd / total, `${entry.dex} largest share`);
  assert.equal(volumes.lanes.find((lane) => lane.dex === entry.dex).median, middle(sorted.map((m) => m.volumeUsd)));
}

// A market with no volume is counted, never placed at 0; a market with no price has no gap; under 5 there is no chart.
const market = (name, volumeUsd, gapBp = 0) => ({ market: name, volumeUsd, oiUsd: 1, gapBp });
const thin = [{ dex: "a", markets: [1, 2, 3, 4, 5].map((n) => market(`a:${n}`, n * 1000, n - 3)) }, { dex: "b", markets: [market("b:0", 0, null), market("b:n", null, null)] }];
assert.deepEqual([volumeLanes(thin).drawn, volumeLanes(thin).noVolume, volumeLanes(thin).unread], [5, 1, 1]);
assert.deepEqual(volumeLanes(thin).lanes.map((lane) => lane.dex), ["a"], "a DEX with nothing to place has no lane");
assert.deepEqual([volumeLanes(thin).base, volumeLanes(thin).decades], [3, 6]);
assert.deepEqual([gapLanes(thin).drawn, gapLanes(thin).missing, gapLanes(thin).above, gapLanes(thin).below], [5, 2, 2, 2]);
assert.equal(gapLanes([{ dex: "a", markets: [1, 2, 3, 4].map((n) => market(`a:${n}`, 1, n)) }]), null);
assert.equal(volumeLanes([]), null);
assert.equal(gapLanes([]), null);

// Markets added: each DEX's months add up to what the registry and the auction answer count for it over all time.
const months = recorded.registrationsByMonth.data;
const readAt = recorded.registrationsByMonth.readAt;
const added = marketsAdded(months, ORDER, readAt);
const allTime = answer("hip3/hip3-auctions-default.json").byDex.data;
assert.equal(added.total, allTime.total);
for (const row of allTime.rows) {
  const inMonths = added.byMonth.flat().filter((entry) => entry.dex === row.dex).reduce((sum, entry) => sum + entry.count, 0);
  assert.equal(inMonths, row.registered, `${row.dex} registered`);
}
for (const row of recorded.registry.data.rows) {
  const inMonths = added.byMonth.flat().filter((entry) => entry.dex === row.dex).reduce((sum, entry) => sum + entry.count, 0);
  assert.equal(inMonths, row.registrations?.registered ?? 0, `${row.dex} against the registry`);
}
added.months.forEach((month, i) => {
  assert.equal(added.own.reduce((sum, series) => sum + series.values[i], 0) + added.rest[i], added.totals[i], `${month}: the stack is the total`);
});
assert.deepEqual(added.own.map((series) => series.dex), ORDER);
assert.deepEqual([...added.restDexes].sort(), allTime.rows.map((row) => row.dex).filter((dex) => !ORDER.includes(dex)).sort());
// The record starts on 25 Oct 2025 and was read on 7 Dec 2026: both ends are read in part.
assert.deepEqual([added.months[0], added.months.at(-1), added.firstPartial, added.running, added.lastFull], ["2025-10", "2026-12", true, added.months.length - 1, added.months.length - 2]);
assert.equal(new Date(months.firstAt).toISOString().slice(0, 10), "2025-10-25");
assert.equal(marketsAdded({ months: [], registered: [], failed: [], byDex: [], firstAt: null }, ORDER, readAt), null);
const one = marketsAdded({ months: ["2026-01"], registered: [1], failed: [0], byDex: [{ dex: null, registered: [1] }], firstAt: Date.parse("2026-01-01T00:00:00Z") }, [], Date.parse("2026-02-01T00:00:00Z"));
assert.deepEqual([one.own, one.rest, one.restDexes, one.firstPartial, one.running, one.lastFull], [[], [1], [null], false, null, 0]);
assert.equal(lastFullMonth(["2026-01"], monthParts(["2026-01"], Date.parse("2026-01-05T00:00:00Z"), Date.parse("2026-01-20T00:00:00Z"))), null);
assert.deepEqual([monthName("2025-10"), monthTick("2026-01")], ["Oct 2025", "Jan '26"]);

// An older back sends neither block: they stay absent, and the page leaves the panels out.
const older = parseHip3Dexs(answer("hip3/hip3-dexs-full.json"));
assert.equal("liveMarkets" in older, false);
assert.equal("registrationsByMonth" in older, false);
