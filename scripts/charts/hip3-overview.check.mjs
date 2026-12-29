// The two charts of the HIP-3 Overview (turnover by day, the DEXs after the largest), recomputed from the recorded
// history another way.
import assert from "node:assert/strict";
import { load, answer } from "./load.mjs";

const { wholeTurnover, afterLargest } = await load("src/components/sections/hip3/overview/charts-model.ts");
const { paletteFor } = await load("src/components/sections/hip3/overview/model.ts");

const ORDER = ["xyz", "io", "para", "mkts"];
const close = (a, b, label) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${label}: ${a} against ${b}`);

for (const name of ["hip3-history-30d", "hip3-history-90d", "hip3-history-gaps-30d", "hip3-history-table-just-started", "hip3-history-7d"]) {
  const data = answer(`hip3/${name}.json`).history.data;
  const full = data.days.map((day, i) => ({ day, i })).filter(({ day }) => day !== data.incomplete.day);

  // Turnover of the whole, rebuilt from the DEX rows rather than from the total the model reads.
  const view = wholeTurnover(data);
  const sum = (field, i) => {
    const values = data.dexes.map((dex) => dex[field][i]).filter((value) => value !== undefined && value !== null);
    return values.length === 0 ? null : values.reduce((a, b) => a + b, 0);
  };
  let present = 0;
  const ratios = [];
  for (const { day, i } of full) {
    const volume = sum("volumeUsd", i);
    const oi = sum("oiUsd", i);
    const at = view.days.indexOf(day);
    if (volume === null) {
      assert.ok(at < 0 || view.values[at] === null, `${name} ${day}: no row, no point`);
      continue;
    }
    close(view.values[at], volume / oi, `${name} ${day}`);
    ratios.push(volume / oi);
    present += 1;
  }
  assert.equal(view.points, present, name);
  assert.ok(!view.days.includes(data.incomplete.day), name);
  assert.equal(view.missing, view.days.length - present, name);
  close(view.high.value, Math.max(...ratios), `${name} high`);
  close(view.last.value, ratios.at(-1), `${name} last`);

  // The DEXs after the largest: everything minus the leader, day by day, against the sum of the stacks.
  const rest = afterLargest(data, paletteFor(ORDER, data));
  const totals = new Map(data.dexes.map((dex) => [dex.dex, full.reduce((a, { i }) => a + (dex.volumeUsd[i] ?? 0), 0)]));
  const all = [...totals.values()].reduce((a, b) => a + b, 0);
  const [leader] = [...totals].sort((a, b) => b[1] - a[1]);
  assert.equal(rest.leader.dex, leader[0], name);
  close(rest.leader.share, leader[1] / all, `${name} share`);
  close(rest.totalUsd, all - leader[1], `${name} others`);
  const second = [...totals].filter(([dex]) => dex !== leader[0]).sort((a, b) => b[1] - a[1])[0];
  assert.equal(rest.top.dex, second[0], name);
  close(rest.top.share, second[1] / (all - leader[1]), `${name} top`);
  assert.ok(!rest.legend.some((item) => item.key === leader[0]), `${name}: the leader is in no stack`);
  rest.days.forEach((day, at) => {
    const i = data.days.indexOf(day);
    const stacked = rest.stacks.reduce((a, stack) => a + (stack.values[at] ?? 0), 0);
    const expected = data.dexes.filter((dex) => dex.dex !== leader[0]).reduce((a, dex) => a + (dex.volumeUsd[i] ?? 0), 0);
    close(stacked, expected, `${name} ${day} stacks`);
  });
  assert.equal(rest.running, rest.days.indexOf(data.incomplete.day), name);
}

// Edges: one day, a day in progress alone, a gap, no leader, nobody else.
const dex = (name, volumeUsd) => ({ dex: name, status: "active", volumeUsd, oiUsd: volumeUsd });
const made = (days, dexes, incomplete = null) => {
  const sum = (i) => (dexes.every((d) => d.volumeUsd[i] === null) ? null : dexes.reduce((a, d) => a + (d.volumeUsd[i] ?? 0), 0));
  const volumeUsd = days.map((_, i) => sum(i));
  return { days, dexes, incomplete, coverage: { missingDays: 0 }, total: { volumeUsd, oiUsd: volumeUsd.map((v) => (v === null ? null : v * 2)), markets: days.map(() => 1) } };
};
const palette = paletteFor(["a", "b"], null);
assert.equal(wholeTurnover(made([], [])).points, 0);
assert.equal(wholeTurnover(made([], [])).last, null);
assert.deepEqual(wholeTurnover(made(["2026-01-01"], [dex("a", [4])])).values, [0.5]);
assert.equal(wholeTurnover(made(["2026-01-01"], [dex("a", [4])], { day: "2026-01-01" })).points, 0);
const gap = wholeTurnover(made(["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"], [dex("a", [null, 4, null, 4])]));
assert.deepEqual([gap.values, gap.missing, gap.days[0]], [[0.5, null, 0.5], 1, "2026-01-02"]);
assert.equal(afterLargest(made([], []), palette), null);
assert.equal(afterLargest(made(["2026-01-01"], [dex("a", [10])]), palette), null, "nobody else traded");
assert.equal(afterLargest(made(["2026-01-01"], [dex("a", [4]), dex("b", [3]), dex("c", [3])]), palette), null, "no DEX holds half");
const half = afterLargest(made(["2026-01-01"], [dex("a", [5]), dex("b", [5])]), palette);
assert.deepEqual([half.leader.share, half.totalUsd, half.points], [0.5, 5, 1], "exactly half is dominant enough");
