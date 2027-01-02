// Checks what the charts of the Traders section compute, on recorded answers (scripts/fixtures/traders and
// traders-portfolio): the day counts and weekday medians of the Activity, the shares of the
// Distribution, the dots of the Leaderboard, the books by wallet and the liquidation curve of the Exposure, the entries of the Exposure, the split of a
// result of the Leaderboard. Every expected figure is recomputed here from the raw recording, another way.
// Run it with `node scripts/check-traders-charts.mjs` (the hook below compiles the TypeScript).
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
    const base = specifier.startsWith("@/") ? ${JSON.stringify(root)} + specifier.slice(2) : specifier.startsWith(".") && context.parentURL?.startsWith("file:") ? new URL(specifier, context.parentURL).href : null;
    if (base) for (const ext of [".ts", ".tsx", "/index.ts"]) if (existsSync(fileURLToPath(base + ext))) return next(base + ext, context);
    return next(specifier, context);
  }
  // Compiled rather than stripped: some shared formatters import types without the \`type\` word.
  import { readFileSync } from "node:fs";
  import ts from ${JSON.stringify(import.meta.resolve("typescript"))};
  export async function load(url, context, next) {
    if (!url.endsWith(".ts")) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: outputText, shortCircuit: true };
  }`)
);
const load = (file) => import(pathToFileURL(path.resolve(file)).href);
const json = (file) => JSON.parse(readFileSync(path.resolve("scripts/fixtures", file), "utf8"));
const activity = await load("src/components/sections/traders/activity/model.ts");
const exposure = await load("src/components/sections/traders/exposure/model.ts");
const distribution = await load("src/components/sections/traders/distribution/model.ts");
const leaderboard = await load("src/components/sections/traders/leaderboard/model.ts");
const overview = await load("src/components/sections/traders/overview/model.ts");
const { parsePortfolio } = await load("src/services/traders/portfolio.ts");
const labels = await load("src/components/sections/traders/shared/labels.ts");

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
// The funding of the hour: each position's value times the rate of its market, the longs paying when the rate is above 0.
const funding = book.funding.data;
const rate = new Map(funding.rows.map((r) => [r.coin, r.rate]));
const hour = rows.map((r) => (r.side === "long" ? -1 : 1) * r.value * rate.get(r.coin));
assert.ok(Math.abs(hour.reduce((s, usd) => s + usd, 0) - funding.net) < 1e-6);
assert.ok(Math.abs(hour.reduce((s, usd) => s + Math.max(0, usd), 0) - funding.received) < 1e-6);
const lines = exposure.fundingLines(funding);
assert.equal(lines.length, 11);
for (const key of ["received", "paid", "net"]) assert.ok(Math.abs(lines.reduce((s, line) => s + line[key], 0) - funding[key]) < 1e-6, key);
assert.equal(lines.reduce((s, line) => s + line.markets, 0), funding.rows.length);
assert.deepEqual([exposure.hourText(funding.received), exposure.hourText(-funding.paid), exposure.hourText(funding.net, true)], ["$2.09K", "$1.58K", "+$509"]);
assert.deepEqual([exposure.hourText(0, true), exposure.hourText(-0.4, true), exposure.hourText(999.4), exposure.hourText(-0.004)], ["$0", "-$0.40", "$999", "<$0.01"]);
assert.deepEqual([exposure.fundingLines(funding, 9).length, exposure.fundingLines(funding, 9).at(-1).markets], [10, funding.rows.length - 9]);
console.log(`ok   funding of the hour: ${funding.rows.length} markets, ${lines.length} lines`);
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

const middle = (values) => {
  const v = [...values].sort((a, b) => a - b);
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
};
const close = (a, b, what) => assert.ok(Math.abs(a - b) <= Math.max(1, Math.abs(b)) * 1e-9, `${what}: ${a} ${b}`);

// A day is judged against the same weekday before it, never after.
const DAY = 86_400_000;
const judged = activity.judgedDays(days);
for (const day of judged) {
  const before = raw.map((p) => ({ at: Math.floor(Date.parse(new Date(p.time).toISOString()) / DAY) * DAY, value: p.value })).filter((p) => p.at < day.day && (day.day - p.at) % (7 * DAY) === 0);
  assert.equal(day.over, before.length);
  if (day.usual === null) assert.equal(day.against, null);
  else close(day.against, (day.value - middle(before.map((p) => p.value))) / middle(before.map((p) => p.value)), "a normal day");
}
assert.ok(judged.some((day) => day.against !== null) && judged[0].against === null);
// Two closes in a row are needed; a gap gives no move.
const at = (n) => 1_700_006_400_000 + n * DAY;
const moves = activity.moveDays([0, 1, 2, 3].map((n) => ({ day: at(n), count: 100 + n })), [{ day: at(0), close: 100 }, { day: at(1), close: 110 }, { day: at(3), close: 99 }]);
assert.deepEqual(moves.map((m) => [m.day, m.count]), [[at(1), 101]]);
close(moves[0].move, 0.1, "move");
// The fees of a day are never divided by the count of another day.
assert.deepEqual(overview.feesPerTrader([{ day: at(0), usd: 1000 }, { day: at(1), usd: 500 }], [{ day: at(1), count: 50 }]), [{ day: at(1), fees: 500, count: 50, each: 10 }]);
console.log(`ok   days: ${judged.filter((day) => day.against !== null).length} judged against their weekday`);

const spread = json("traders/distribution-normal.json").response.body.data;
const shares = distribution.winShares(spread.resultBySize.data);
for (const [window, table] of Object.entries(spread.resultBySize.data.windows))
  for (const row of table.classes) {
    if (row.traded > 0) close(shares[window][row.key] * row.traded, row.inGain, `${window} ${row.key}`);
    else assert.equal(shares[window][row.key], null);
  }
const table = json("traders/leaderboard-normal.json").response.body.data.table.data.rows;
for (const against of ["volume", "account"]) {
  const { dots, left } = leaderboard.resultDots(table, against);
  assert.equal(dots.length + left, table.length);
  assert.ok(dots.every((dot) => dot.x > 0 && dot.size > 0 && dot.gain === dot.row.result > 0));
}
console.log("ok   distribution and leaderboard: shares of winners, dots");

// By wallet, by market and by leverage, the same positions add up to the same value.
const held = rows.reduce((sum, row) => sum + row.value, 0);
const books = exposure.walletBooks(book.positions.data);
close(books.reduce((sum, own) => sum + own.long + own.short, 0), held, "wallets");
assert.equal(books.reduce((sum, own) => sum + own.positions, 0), rows.length);
for (const own of books) close(own.result, rows.filter((row) => book.positions.data.wallets[row.wallet].address === own.wallet.address).reduce((sum, row) => sum + row.unrealizedPnl, 0), "result of a wallet");
const markets = exposure.foldSides(exposure.marketSides(book.markets.data.rows), "markets");
assert.equal(markets.length, 11);
assert.equal(markets.reduce((sum, line) => sum + line.count, 0), book.markets.data.rows.length);
assert.ok(Math.abs(markets.reduce((sum, line) => sum + line.long + line.short, 0) - held) < 1);
const byLeverage = exposure.leverageSides(book.leverage.data.buckets, rows);
byLeverage.forEach((line, index) => {
  assert.equal(line.count, book.leverage.data.buckets[index].positions, line.id);
  assert.ok(Math.abs(line.long + line.short - book.leverage.data.buckets[index].value) < 1, line.id);
});
const results = exposure.marketResults(rows);
close([...results.best, ...results.worst].reduce((sum, row) => sum + row.result, results.others.result), rows.reduce((sum, row) => sum + (row.unrealizedPnl ?? 0), 0), "results by market");
assert.ok(results.best[0].result >= results.best.at(-1).result && results.worst.at(-1).result <= results.worst[0].result);
for (const side of ["long", "short"]) {
  const curve = exposure.liquidationCurve(rows, side);
  assert.ok(curve.every((point, index) => index === 0 || (point.x >= curve[index - 1].x && point.y >= curve[index - 1].y)));
  for (const move of [0.1, 0.2, 0.5]) close(exposure.curveAt(curve, move), rows.filter((row) => row.side === side && row.distance !== null && row.distance >= 0 && row.distance <= move).reduce((sum, row) => sum + row.value, 0), `${side} within ${move}`);
}
// The distance table adds up to every position read: the buckets, then what they leave out.
const distance = book.distance.data;
const outside = Object.fromEntries(exposure.outsideBuckets(rows).map((row) => [row.key, row.positions]));
assert.deepEqual([outside.above ?? 0, outside.past ?? 0, outside.none ?? 0], [distance.above, distance.pastMark, distance.noPrice]);
console.log(`ok   exposure: ${books.length} wallets, ${markets.length} market lines, liquidation curves`);

// The closed days that did not come back are never said to be "not collected", and a read on its way is not one that failed.
const closed = json("traders/days-normal.json").response.body.data;
assert.deepEqual([overview.noLiquidationDays(null, false), overview.noLiquidationDays(null, true)], ["loading", "unread"]);
assert.deepEqual(closed.liquidated.reasons, ["TRADERS_LIQUIDATED_DAYS_EMPTY"]);
assert.equal(overview.noLiquidationDays(closed, false), "none");
assert.equal(overview.noLiquidationDays({ ...closed, liquidated: { ...closed.liquidated, reasons: [] } }, false), "unread");
// The 24 hour figures date the panel, however many days are kept under them.
assert.equal(overview.liquidatedStandsOn(true, 30, true), "figures");
assert.equal(overview.liquidatedStandsOn(false, 30, false), "days");
assert.equal(overview.liquidatedStandsOn(false, 0, true), "days");
assert.equal(overview.liquidatedStandsOn(false, 0, false), "figures");
console.log("ok   liquidated: what the days part says, and which read dates the panel");

// The median result keeps its sign: over a table of losses it is a loss.
const losses = json("traders/leaderboard-losses-day.json").response.body.data.table.data.rows;
for (const against of ["volume", "account"]) {
  const { dots } = leaderboard.resultDots(losses, against);
  const share = leaderboard.medianShare(dots);
  close(share, middle(losses.flatMap((row) => { const x = against === "volume" ? row.volume : row.account; return x > 0 && row.result !== 0 ? [row.result / x] : []; })), `median of the ${against}`);
  assert.ok(share < 0 && labels.signedShareText(share).startsWith("-"), `${against}: ${labels.signedShareText(share)}`);
}
assert.deepEqual([labels.signedShareText(-0.02), labels.signedShareText(0.02), labels.signedShareText(-0.0001), labels.signedShareText(null)], ["-2.0%", "+2.0%", "-<0.1%", ""]);
console.log("ok   leaderboard: the median result keeps its sign");
// Each dashed line is named by the share it stands for.
assert.deepEqual([0.0001, 0.001, 0.01, 0.1, 1, 10].map(labels.ratioText), ["0.01%", "0.1%", "1%", "10%", "100%", "1000%"]);
console.log("ok   leaderboard: the lines are named by their share");
// Two halves are compared from 14 days, on the screen and in the Report alike.
const some = (length) => Array.from({ length }, (_, n) => ({ day: at(n), move: (n % 2 ? -1 : 1) * n * 0.001, count: 100 + n }));
assert.deepEqual([activity.moveHalves(some(2)), activity.moveHalves(some(13))], [null, null]);
assert.deepEqual([activity.moveHalves(some(14)).calm.days, activity.moveHalves(some(14)).moving.days], [7, 7]);
console.log("ok   activity: halves of the BTC moves only from 14 days");
// "BTC moves against traders" is credited to both its sources and dated by the older of its two reads.
const counted = { status: "stale", readAt: 1_000, source: ["liquidterminal", "hypedexer"], reasons: ["TRADERS_DAYS_STALE"], data: { rows: [] } };
const closes = { status: "ok", readAt: 2_000, source: ["hyperliquid"], reasons: [], data: { rows: [] } };
const moved = activity.movesBlock(counted, closes);
assert.deepEqual([moved.status, moved.readAt, moved.source, moved.data], ["stale", 1_000, ["liquidterminal", "hypedexer", "hyperliquid"], closes.data]);
assert.equal(activity.movesBlock({ ...counted, status: "unavailable", readAt: null, data: null }, closes).data, null);
console.log("ok   activity: the BTC moves panel stands on both its reads");
// Daily samples that could not be read are not days that are not stored.
assert.equal(labels.reasonText(["TRADERS_SAMPLES_NOT_READ"]), "Our stored samples could not be read");
const unread = { status: "unavailable", readAt: null, source: [], reasons: ["TRADERS_SAMPLES_NOT_READ"], data: null };
assert.deepEqual([overview.samplesUnread(closed), overview.samplesUnread(null), overview.samplesUnread({ ...closed, active: unread, fees: unread })], [false, false, true]);
console.log("ok   days: unread samples are said to be unread");
// The same words in a Report: none stored yet is not a read that failed, and figures out of date say of when.
assert.equal(labels.missingText("The hourly samples", { ...unread, reasons: ["TRADERS_SERIES_EMPTY"] }), "No hourly sample is stored yet.");
assert.equal(labels.missingText("The hourly samples", unread), "The hourly samples could not be read for this Report.");
assert.equal(labels.missingText("The hourly samples", null), "The hourly samples could not be read for this Report.");
assert.equal(labels.oldText(counted, null), "");
assert.equal(labels.oldText(counted, 0), ` Out of date: these figures are of ${labels.stampText(0)}.`);
assert.equal(labels.oldText(closes), "");
assert.equal(exposure.historyMissingText(null), "The hourly history could not be read for this Report.");
assert.equal(exposure.historyMissingText({ ...unread, reasons: ["POSITIONING_HISTORY_WARMING"] }), "No hour of this group is stored yet.");
assert.deepEqual([labels.shortCountText({ hours: 24, emptyHours: 0 }), labels.shortCountText({ hours: 24, emptyHours: null }), labels.shortCountText({ hours: 24 })], [null, null, null]);
assert.ok(labels.shortCountText({ hours: 24, emptyHours: 5 }).startsWith("5 of the 24 hours hold no liquidation"));
console.log("ok   reports: unread, not stored and out of date are three different things");
// Dollars: trillions are written as such, and nothing is $0.
assert.deepEqual([12_772_540_000_000, 999_990_000_000, 999_999_000_000, -2e12, 0, -0.001, 1234].map(labels.usdText), ["$12.77T", "$999.99B", "$1.00T", "-$2.00T", "$0", "$0.00", "$1.2K"]);
assert.deepEqual([0, 2e12, -2e12, 1500, -1500, null].map(labels.signedUsdText), ["$0", "+$2.00T", "-$2.00T", "+$1.5K", "-$1.5K", ""]);
console.log("ok   labels: trillions and zero");
// Without the accounts that never traded: taken out of each class and of both totals, and no reading from an older back.
const sizes = await load("src/components/sections/traders/shared/sizes.ts");
const classes = [
  { key: "under1k", accounts: 10, value: 100, neverTraded: { accounts: 4, value: 40 } },
  { key: "10mPlus", accounts: 2, value: 900, neverTraded: { accounts: 1, value: 800 } },
];
assert.deepEqual(sizes.neverTradedOf(classes), { accounts: 5, value: 840 });
assert.deepEqual(sizes.classesOf(classes, "traded").rows.map(({ accounts, value, accountShare, valueShare }) => [accounts, value, accountShare, valueShare]), [[6, 60, 6 / 7, 0.375], [1, 100, 1 / 7, 0.625]]);
assert.deepEqual([sizes.classesOf(classes, "listed").accounts, sizes.classesOf(classes, "listed").value], [12, 1000]);
assert.equal(sizes.neverTradedOf(classes.map((row) => ({ ...row, neverTraded: undefined }))), null);
assert.equal(sizes.neverTradedText({ accounts: 5, value: 840 }, 1000), "5 accounts that never traded hold 84.0% of the value");
const whole = json("traders/distribution-never-traded.json").response.body.data;
const real = whole.sizes.data.classes;
const never = sizes.neverTradedOf(real);
assert.equal(sizes.neverTradedOf(spread.sizes.data.classes), null);
{
  const total = real.reduce((sum, row) => sum + row.value, 0);
  close(sizes.classesOf(real, "traded").value + never.value, total, "both parts of the value");
  close(never.accounts, whole.glance.data.neverTraded.accounts, "never traded");
  close(total - never.value, whole.concentration.data.valueTraded.total, "the value of the accounts that have traded");
  assert.ok(whole.concentration.data.valueTraded.half > whole.concentration.data.value.half, "the value is less concentrated without them");
  assert.deepEqual([distribution.valueMeasure(whole.concentration.data).traded, distribution.valueMeasure(spread.concentration.data).traded], [true, false]);
}
console.log(`ok   sizes: the accounts that have traded, ${never.accounts} without a trade`);
// The liquidation curves say how many positions they hold and where the others are: the parts add up to the read.
const parts = exposure.drawnPositions(rows);
assert.equal(parts.drawn + parts.above + parts.none + parts.past + parts.further, rows.length);
assert.deepEqual([parts.above, parts.none, parts.past, parts.drawn + parts.further], [distance.above, distance.noPrice, distance.pastMark, distance.counted]);
assert.equal(parts.within("long", 0.5) + parts.within("short", 0.5), parts.drawn);
assert.deepEqual(exposure.walletsReadRange([null, 30, 12, null]), { least: 12, most: 30 });
assert.equal(exposure.walletsReadRange([null]), null);
console.log(`ok   liquidation curves: ${parts.drawn} of ${parts.read} positions. ${exposure.notDrawnText(parts)}`);
// A record shorter than its window is dated by its first hour; a whole one is not.
const HOUR = 3_600_000;
const hoursOf = (count) => ({ hourInProgress: at(0), points: Array.from({ length: count }, (_, n) => ({ time: at(0) - (count - 1 - n) * HOUR, value: 100 + n })) });
assert.equal(overview.seriesView(hoursOf(720), 720).startsAt, null);
assert.equal(overview.seriesView(hoursOf(200), 720).startsAt, at(0) - 199 * HOUR);
assert.equal(overview.seriesView(hoursOf(200), 168).startsAt, null);
// The order by account value ranks accounts that traded: its title says so, and the others are another question.
assert.deepEqual([leaderboard.rankQuestion({ sort: "value", noVolume: false }), leaderboard.rankQuestion({ sort: "value", noVolume: true }), leaderboard.rankQuestion({ sort: "gains", noVolume: true })], ["Who trades with the largest account?", "Who holds the most without trading?", "Who won the most?"]);
assert.deepEqual([leaderboard.populationText({ source: "listed", noVolume: false }), leaderboard.populationText({ source: "ranked", noVolume: false })], ["listed accounts that traded", "all addresses"]);
console.log("ok   overview and leaderboard: a short record and a ranking are named for what they are");
