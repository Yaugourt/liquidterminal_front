// Checks what the charts of the Traders section compute, on recorded answers (scripts/fixtures/traders and
// traders-portfolio): the day counts and weekday medians of the Activity, the entries of the Exposure, the split of a
// result of the Leaderboard. Every expected figure is recomputed here from the raw recording, another way.
// Run it with `node scripts/check-traders-charts.mjs` (Node 22 strips types).
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = pathToFileURL(path.resolve("src") + path.sep).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`
  import { existsSync } from "node:fs";
  import { fileURLToPath } from "node:url";
  export async function resolve(specifier, context, next) {
    // The portfolio reader imports the browser's HTTP layer: the checks parse recordings and never call it.
    if (specifier === "@/services/explorer/address/api") return { url: "data:text/javascript,export const fetchPortfolio = () => { throw new Error('no network'); };", shortCircuit: true };
    // The price text of the exposure model reads a browser store; nothing checked here writes a price.
    if (specifier === "@/lib/formatters/numberFormatting") return { url: "data:text/javascript,export const formatMarketPrice = String;", shortCircuit: true };
    const base = specifier.startsWith("@/") ? ${JSON.stringify(root)} + specifier.slice(2) : specifier.startsWith(".") && context.parentURL?.startsWith("file:") ? new URL(specifier, context.parentURL).href : null;
    if (base) for (const ext of [".ts", ".tsx", "/index.ts"]) if (existsSync(fileURLToPath(base + ext))) return next(base + ext, context);
    return next(specifier, context);
  }`)
);
const load = (file) => import(pathToFileURL(path.resolve(file)).href);
const json = (file) => JSON.parse(readFileSync(path.resolve("scripts/fixtures", file), "utf8"));
const activity = await load("src/components/sections/traders/activity/model.ts");
const exposure = await load("src/components/sections/traders/exposure/model.ts");
const { parsePortfolio } = await load("src/services/traders/portfolio.ts");

const series = json("traders/activity-all-1h.json").response.body.data.series.data;
const days = activity.dayCounts(series);
const raw = series.points.filter((p) => new Date(p.time).getUTCHours() === 23 && p.time !== series.hourInProgress);
assert.equal(days.length, raw.length);
assert.deepEqual(days.map((d) => new Date(d.day).toISOString().slice(0, 10)), raw.map((p) => new Date(p.time).toISOString().slice(0, 10)));
assert.equal(activity.missingDays(days), 4);
for (const habit of activity.weekdayHabits(days)) {
  const own = raw.filter((p) => (new Date(p.time).getUTCDay() + 6) % 7 === habit.weekday).map((p) => p.value).sort((a, b) => a - b);
  assert.equal(habit.days.length, own.length);
  assert.ok(own.filter((v) => v <= habit.median).length >= own.length / 2 && own.filter((v) => v >= habit.median).length >= own.length / 2);
}
// An hour still being written is never a day.
const last = days[days.length - 1];
assert.equal(activity.dayCounts({ ...series, hourInProgress: last.day + 23 * 3_600_000 }).length, days.length - 1);
assert.equal(activity.lastAgainstUsual(days.slice(0, 5)), null);
console.log(`ok   activity: ${days.length} days, ${activity.missingDays(days)} missing`);

const book = json("traders/exposure-normal.json").response.body.data;
const rows = book.positions.data.rows;
const result = exposure.bookResult(rows);
assert.equal(result.winning, rows.filter((r) => r.unrealizedPnl > 0).length);
// The move since entry has the sign of Hyperliquid's own unrealized result, but for results of a few cents.
for (const row of rows) if (Math.abs(row.unrealizedPnl) > 5) assert.equal(Math.sign(exposure.entryMove(row)), Math.sign(row.unrealizedPnl), `${row.coin} ${row.side}`);
const lanes = exposure.entryLanes(book.markets.data.rows, rows, 8);
for (const lane of lanes) {
  const own = rows.filter((r) => r.coin === lane.coin && r.side === lane.side);
  assert.equal(lane.moves.length, own.length);
  // The average of the side is its unrealized result over the money entered.
  const entered = own.reduce((s, r) => s + r.size * r.entryPx, 0);
  assert.ok(Math.abs(lane.average - lane.pnl / entered) < 0.002, `${lane.coin} ${lane.side}: ${lane.average} ${lane.pnl / entered}`);
}
assert.equal(exposure.entryMove({ ...rows[0], entryPx: null }), null);
console.log(`ok   exposure: ${lanes.length} lanes, scale ${exposure.entryReach(lanes)}, ${result.winning} of ${result.read} in profit`);

for (const [address, answer] of Object.entries(json("traders-portfolio/top5.json").answers)) {
  const read = parsePortfolio(address, answer, 0);
  const at = Object.fromEntries(answer);
  for (const [window, all, perps] of [["day", "day", "perpDay"], ["week", "week", "perpWeek"], ["month", "month", "perpMonth"], ["allTime", "allTime", "perpAllTime"]]) {
    const origin = read.windows[window];
    assert.equal(origin.total, Number(at[all].pnlHistory.at(-1)[1]));
    assert.equal(origin.perps, Number(at[perps].pnlHistory.at(-1)[1]));
    assert.ok(Math.abs(origin.perps + origin.outside - origin.total) < 1e-6);
    // The history of a window starts at zero: the last point is the result of the window.
    assert.equal(origin.path[0].value, 0, `${address} ${window}`);
  }
}
assert.equal(parsePortfolio("0x0", [], 0).windows.week, null);
assert.throws(() => parsePortfolio("0x0", { error: "x" }, 0));
console.log("ok   portfolio: 5 accounts, four windows");
