// The chart of the HIP-3 DEXs tab (turnover by DEX by day), recomputed from the recorded history another way.
import assert from "node:assert/strict";
import { load, answer } from "./load.mjs";

const { dexTurnover, TURNOVER_LINES } = await load("src/components/sections/hip3/dexs/charts-model.ts");
const { turnoverOf, turnoverText, medianOf, dayMarks, TURNOVER_OI_FLOOR_USD } = await load("src/components/sections/hip3/shared/turnover.ts");

const ORDER = ["xyz", "io", "para", "mkts"];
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
  let under = 0;
  for (const series of data.dexes.filter((dex) => dex.status !== "halted" && dex.volumeUsd.length > 0)) {
    const rows = [...byDay(series)].filter(([day, r]) => day !== data.incomplete.day && r.v !== null && r.o !== null);
    const over = rows.filter(([, r]) => r.o >= 1_000_000);
    if (over.length === 0) {
      if (rows.length > 0) never.push(series.dex);
      continue;
    }
    drawable.push(series.dex);
    under += rows.length - over.length;
  }
  assert.deepEqual(view.lines.map((line) => line.dex), ORDER.filter((dex) => drawable.includes(dex)).slice(0, TURNOVER_LINES), `${name}: lines`);
  assert.deepEqual(view.underFloor, never, `${name}: DEXs under the floor`);
  assert.equal(view.underFloorDays, under, `${name}: gap days under the floor`);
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
