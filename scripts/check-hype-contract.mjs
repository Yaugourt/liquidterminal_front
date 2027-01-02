// Parses the answers the backend recorded for the four routes of the HYPE section (scripts/fixtures/hype/*.json, copied from
// the API repo's tests/fixtures/hype; index.json says what each one is and what was altered) with the front's own copy of
// the contract (src/services/hype/types.ts), so a drift between the two repos fails loudly.
// No test runner in the repo: run it with `pnpm run check:hype-contract`.
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = pathToFileURL(path.resolve("src") + path.sep).href;
const hooks = `
  import { existsSync } from "node:fs";
  import { fileURLToPath } from "node:url";
  export async function resolve(specifier, context, next) {
    const base = specifier.startsWith("@/")
      ? ${JSON.stringify(root)} + specifier.slice(2)
      : specifier.startsWith(".") && context.parentURL ? new URL(specifier, context.parentURL).href : null;
    if (base) {
      for (const ext of [".ts", ".tsx", "/index.ts"]) {
        if (existsSync(fileURLToPath(base + ext))) return next(base + ext, context);
      }
    }
    return next(specifier, context);
  }
  // Compiled rather than stripped: some shared formatters import types without the \`type\` word.
  import { readFileSync } from "node:fs";
  import ts from ${JSON.stringify(import.meta.resolve("typescript"))};
  export async function load(url, context, next) {
    if (!/\\.tsx?$/.test(url)) return next(url, context);
    const source = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    return { format: "module", source, shortCircuit: true };
  }`;
register("data:text/javascript," + encodeURIComponent(hooks));
const load = (file) => import(pathToFileURL(path.resolve("src", file)).href);

const types = await load("services/hype/types.ts");
const parse = await load("services/hype/parse.ts");
const { buybackSlots, halvesText, hoursOfDay, paceFigures, paceHours, shareSlots } = await load("components/sections/hype/buybacks/model.ts");
const { circulatingParts, cohortRange, concentrationSummary, concentrationText, keptWallets, launchRows, shareAtRank, walkSteps } = await load("components/sections/hype/supply/model.ts");
const { btcFalls, overviewFundSlots } = await load("components/sections/hype/overview/model.ts");
const { dailyRows, feesStart, feesStartIn, heldTop, hypeRange, incomeHypeQuarters, incomeHypeSummary, incomeInHype, quarterLacks } = await load("components/sections/hype/revenue/model.ts");
const { correlation, dayRanges, drawdown, monthsUpText, priceMonths, volatility, wholeMonths } = await load("components/sections/hype/overview/trends.ts");
const { dips, placeInRange, priceBins, runningTotal } = await load("components/sections/hype/buybacks/prices.ts");
const { atSameAge, incomeMonths, lastMonthText, newSourcesNotRead, noWholeDayText, partMonthsText, sourceStarts, twoYears, whyNoIncomeInHype, whyNoNewSources, whyNoTwoYears, whyNoWeekdays, whyNoWildDays, wildDays } = await load("components/sections/hype/revenue/trends.ts");
const { byWeekday } = await load("components/sections/hype/shared/weekdays.ts");
const { nextPayment } = await load("components/sections/hype/shared/reserve.ts");
const { freshnessReading, mayClaimFresh } = await load("components/sections/hype/shared/freshness.ts");
const { chartCap, markedSlots } = await load("components/sections/hype/shared/scale.ts");
const { rangeMarks } = await load("components/socle/charts/measured-axis.ts");
const { formatUsdFigure } = await load("lib/formatters/numberFormatting.ts");

const dir = path.resolve("scripts/fixtures/hype");
const body = (file) => JSON.parse(readFileSync(path.join(dir, file), "utf8"));
const failures = [];
const check = (label, fn) => {
  try {
    fn();
    console.log(`ok   ${label}`);
  } catch (error) {
    failures.push(label);
    console.log(`FAIL ${label}\n     ${String(error?.message ?? error).split("\n").slice(0, 12).join("\n     ")}`);
  }
};

const PAGES = {
  overview: { schemas: types.HYPE_OVERVIEW_BLOCKS, parse: parse.parseHypeOverview },
  supply: { schemas: types.HYPE_SUPPLY_BLOCKS, parse: parse.parseHypeSupply },
  buybacks: { schemas: types.HYPE_BUYBACKS_BLOCKS, parse: parse.parseHypeBuybacks },
  revenue: { schemas: types.HYPE_REVENUE_BLOCKS, parse: parse.parseHypeRevenue },
};
const answers = readdirSync(dir).filter((file) => /^(overview|supply|buybacks|revenue)\./.test(file)).sort();
check("every page has recorded answers", () => assert.equal(answers.length, 12));

for (const file of answers) {
  const { schemas, parse: read } = PAGES[file.split(".")[0]];
  const raw = body(file).data;
  check(`${file}: the page and every block fit, and nothing is dropped`, () => {
    assert.deepEqual(Object.keys(raw).sort(), ["page", ...Object.keys(schemas)].sort(), "blocks");
    for (const [name, schema] of Object.entries(schemas)) {
      const parsed = schema.safeParse(raw[name]);
      assert.ok(parsed.success, `${name}: ${JSON.stringify(parsed.error?.issues?.slice(0, 3))}`);
    }
    assert.deepEqual(JSON.parse(JSON.stringify(read(raw))), raw);
  });
  check(`${file}: the page names its unavailable blocks`, () => {
    const down = Object.keys(schemas).filter((name) => raw[name].data === null);
    assert.deepEqual([...raw.page.unavailableBlocks].sort(), down.sort());
  });
}

check("a block in an unknown shape becomes unavailable alone, and the page says so", () => {
  const raw = structuredClone(body("overview.ok.json").data);
  raw.income.data.windows[0].totalUsd = "a lot";
  const parsed = parse.parseHypeOverview(raw);
  assert.deepEqual(parsed.income.reasons, [parse.CONTRACT_MISMATCH]);
  assert.ok(parsed.page.unavailableBlocks.includes("income"));
  assert.notEqual(parsed.price.data, null);
});
check("the two 503 bodies carry no page: the parser throws", () => {
  for (const file of ["down.503.json", "off.503.json"]) assert.throws(() => parse.parseHypeOverview(body(file).data), file);
});

check("buybacks: every day the back gives is drawn, in order, and today is marked in progress", () => {
  const { days, glance } = body("buybacks.partial.json").data;
  const slots = buybackSlots(days.data, glance.data.today);
  assert.equal(slots.filter((slot) => slot.read && !slot.running).length, days.data.days.length);
  assert.deepEqual(slots.map((slot) => slot.day), [...slots.map((slot) => slot.day)].sort());
  assert.equal(slots.at(-1).running, true);
});
check("buybacks: a missing range is not read, with its reason, never 0", () => {
  const { days } = structuredClone(body("buybacks.partial.json").data);
  const [gone] = days.data.days.splice(5, 1);
  days.data.missing = [{ from: gone.day, to: gone.day, days: 1, reason: "HYPE_DAY_INCOMPLETE" }];
  const slot = buybackSlots(days.data, null).find((row) => row.day === gone.day);
  assert.equal(slot.read, null);
  assert.equal(slot.reason, "Read in part only");
});
check("buybacks: the hours not read are the ones the back counts, give or take the closed hour", () => {
  const { pace } = body("buybacks.partial.json").data;
  for (const window of pace.data.windows) assert.equal(paceHours(pace.data, window.from).filter((slot) => slot.hour === null).length, window.hoursNotRead, window.key);
});
check("overview: the fund's days not read keep their place", () => {
  const b = body("overview.ok.json").data.fund.data.buybacks;
  const slots = overviewFundSlots(b);
  assert.equal(slots.length, b.daysExpected + 1);
  assert.deepEqual(slots.filter((slot) => slot.read === null).map((slot) => slot.day), b.missingDays);
});
check("supply: the walk ends on Hyperliquid's circulating figure", () => {
  for (const file of ["supply.ok.json", "supply.stale.json"]) {
    const steps = walkSteps(body(file).data.walk.data);
    assert.ok(Math.abs(steps.at(-2).left - steps.at(-1).hype) < 1, file);
  }
});
check("revenue: the 30 days drawn are complete and end on the last day; the columns do not stack more than the total", () => {
  const raw = body("revenue.ok.json").data;
  const rows = dailyRows(raw.daily.data, "30d", feesStart(raw.windows.data.origins));
  assert.equal(rows.length, 30);
  assert.equal(rows.at(-1).day, raw.windows.data.lastDay);
  for (const row of rows) assert.ok(Math.abs(Object.values(row.byOrigin).reduce((s, v) => s + (v ?? 0), 0) - row.totalUsd) < 0.05, row.day);
});

// The figures of the two charts below are worked out again here from the raw answer, by another way than the page's.
const near = (a, b, message) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-9 + 1e-9, `${message ?? ""} ${a} vs ${b}`);
const middle = (values) => {
  const rest = [...values];
  while (rest.length > 2) {
    rest.splice(rest.indexOf(Math.max(...rest)), 1);
    rest.splice(rest.indexOf(Math.min(...rest)), 1);
  }
  return rest.reduce((sum, value) => sum + value, 0) / rest.length;
};
check("income in HYPE: every day is its income without the reserve over its own close, and a missing one stays empty", () => {
  const { data } = body("revenue.ok.json").data.daily;
  const rows = incomeInHype(data);
  let drawn = 0;
  data.days.forEach((day, i) => {
    const row = rows.find((one) => one.day === day);
    const known = data.totalExcludingReserve[i] !== null && data.closeUsd[i] !== null;
    if (!known) return assert.ok(!row || row.hype === null, day);
    drawn += 1;
    near(row.hype * data.closeUsd[i], data.totalExcludingReserve[i], day);
  });
  assert.equal(drawn, 738);
  rows.forEach((row, i) => assert.ok(i === 0 || Date.parse(row.day) - Date.parse(rows[i - 1].day) === 86_400_000, row.day));
  for (const i of [29, 400, rows.length - 1]) near(rows[i].median, middle(rows.slice(i - 29, i + 1).map((row) => row.hype)), rows[i].day);
});
check("income in HYPE: the figures of the panel, and the days held on the top edge", () => {
  const rows = incomeInHype(body("revenue.ok.json").data.daily.data);
  const s = incomeHypeSummary(rows, rows);
  near(s.last.median, middle(rows.filter((row) => row.day > "2026-11-06").map((row) => row.hype)));
  near(s.yearBefore.median, middle(rows.filter((row) => row.day > "2025-11-06" && row.day <= "2025-12-06").map((row) => row.hype)));
  assert.deepEqual([s.highest.day, Math.round(s.highest.hype), s.lowest.day, Math.round(s.lowest.hype)], ["2025-10-10", 541605, "2026-08-15", 6750]);
  for (const range of ["90d", "52w", "all"]) {
    const values = hypeRange(rows, range).map((row) => row.hype);
    const held = heldTop(values);
    assert.equal(values.filter((value) => value > (held?.cap ?? Infinity)).length, held?.held ?? 0, range);
  }
  const quarter = incomeHypeQuarters(rows).find((row) => row.quarter === "2026-Q3");
  near(quarter.medianHype, middle(rows.filter((row) => row.day >= "2026-07-01" && row.day <= "2026-09-30").map((row) => row.hype)));
  assert.equal(incomeHypeQuarters(rows).reduce((sum, row) => sum + row.days, 0), 738);
});
check("income in HYPE: without a total no day is drawn and there is no figure", () => {
  const rows = incomeInHype(body("revenue.partial.json").data.daily.data);
  assert.equal(incomeHypeSummary(rows, rows), null);
});
check("share of the volume: each day is the fund's stored buys over the volume, the total is not a mean of the days", () => {
  const { shareOfVolume, days } = body("buybacks.partial.json").data;
  const v = shareOfVolume.data;
  const bought = new Map(days.data.days.map((row) => [row.day, row.hype]));
  for (const row of v.days) near(row.share, bought.get(row.day) / row.volumeHype, row.day);
  near(v.totals.share, v.days.reduce((sum, row) => sum + row.boughtHype, 0) / v.days.reduce((sum, row) => sum + row.volumeHype, 0));
  near(v.medianShare, middle(v.days.map((row) => row.share)));
  assert.equal(shareSlots(v).length, 28);
});
check("share of the volume: a day left out keeps its place and has no value", () => {
  const v = structuredClone(body("buybacks.partial.json").data.shareOfVolume.data);
  const [gone] = v.days.splice(4, 1);
  v.daysLeftOut.push(gone.day);
  const slots = shareSlots(v);
  assert.deepEqual([slots.length, slots[4]], [28, { day: gone.day, read: null }]);
});
check("hour of the day: the medians are those of the raw hours, the running hour is out, and the first hour holds in both halves", () => {
  const { data } = body("buybacks.partial.json").data.pace;
  const view = hoursOfDay(data);
  const closed = data.hours.filter((row) => !row.inProgress);
  assert.deepEqual([view.dots.length, data.hours.length - closed.length], [442, 1]);
  const usdAt = (hour, rows = closed) => rows.filter((row) => new Date(row.at).toISOString().slice(11, 13) === String(hour).padStart(2, "0")).map((row) => row.usd);
  for (const row of view.hours) {
    near(row.median, middle(usdAt(row.hour)), `hour ${row.hour}`);
    assert.equal(row.noPurchase, usdAt(row.hour).filter((usd) => usd === 0).length);
  }
  assert.equal(view.hours.reduce((sum, row) => sum + row.noPurchase, 0), 35);
  near(view.median, middle(closed.map((row) => row.usd)));
  assert.deepEqual([view.busiest.hour, view.quietest.hour], [14, 12]);
  // 4 to 12 December, then 13 to 22 December.
  const first = (rows) => view.hours.map((row) => [middle(usdAt(row.hour, rows)), row.hour]).sort((a, b) => b[0] - a[0])[0][1];
  const cut = Date.parse("2026-12-13T00:00:00Z");
  assert.deepEqual(view.halves, [first(closed.filter((row) => row.at < cut)), first(closed.filter((row) => row.at >= cut))]);
  assert.equal(halvesText(view), "14:00 is also first in each half of the days");
  assert.equal(closed.filter((row) => row.usd > view.top.cap).length, view.top.held);
  assert.ok(view.top.held <= closed.length / 20 && view.dots.every((dot) => dot.place >= 0 && dot.place <= 1));
  console.log(`     14:00 ${formatUsdFigure(view.busiest.median)}, 12:00 ${formatUsdFigure(view.quietest.median)}, all hours ${formatUsdFigure(view.median)}, ${view.top.held} held above ${formatUsdFigure(view.top.cap)}`);
});
check("hour of the day: nothing is ranked until every hour of the day has five readings", () => {
  const { data } = body("buybacks.partial.json").data.pace;
  assert.equal(hoursOfDay({ ...data, hours: data.hours.slice(0, 24 * 5 - 1) }), null);
  assert.equal(hoursOfDay({ ...data, hours: [] }), null);
});
check("HYPE when BTC falls: the counts and medians from the raw closes, and a day without a close is left out", () => {
  const price = body("overview.ok.json").data.price.data;
  const { days, btc, hype } = price.closes;
  for (const [range, n] of [["90d", 90], ["52w", 364], ["all", 737]]) {
    const view = btcFalls(price, range);
    assert.equal(view.pairs.length, n, range);
    let [fell, more, rose, big, bigMore] = [0, 0, 0, 0, 0];
    const [b, h] = [[], []];
    for (let i = days.length - n; i < days.length; i += 1) {
      const [db, dh] = [(btc[i] - btc[i - 1]) / btc[i - 1], (hype[i] - hype[i - 1]) / hype[i - 1]];
      if (db >= 0) continue;
      fell += 1;
      b.push(db);
      h.push(dh);
      more += Number(dh < db);
      rose += Number(dh > 0);
      big += Number(db <= -0.03);
      bigMore += Number(db <= -0.03 && dh < db);
    }
    assert.deepEqual([view.falls.days, view.falls.more, view.falls.rose, view.big.days, view.big.more], [fell, more, rose, big, bigMore], range);
    near(view.falls.btc, middle(b));
    near(view.falls.hype, middle(h));
    assert.equal(view.pairs.filter((pair) => Math.abs(pair.btc) > view.scale.btc || Math.abs(pair.hype) > view.scale.hype).length, view.scale.held, range);
    console.log(`     ${range}: ${more} of ${fell} days, HYPE rose on ${rose}, big falls ${bigMore} of ${big}, ${view.scale.held} held`);
  }
  const gap = structuredClone(price);
  gap.closes.hype[days.length - 10] = null;
  const view = btcFalls(gap, "90d");
  assert.deepEqual([view.pairs.length, view.notKnown], [88, 2]);
});
check("freshness: the launch wallets, read once a day, do not age the page until the back calls them stale", () => {
  const answer = structuredClone(body("supply.ok.json").data);
  const morning = Date.parse("2026-12-08T00:30:00Z");
  for (const [name, block] of Object.entries(answer)) if (name !== "page") block.readAt = morning - 600_000 + 3_600_000;
  answer.launch.readAt = morning - 86_400_000;
  Object.assign(answer.page, { oldestBlock: "launch", oldestReadAt: answer.launch.readAt });
  const now = morning + 7_200_000;
  assert.equal(mayClaimFresh(answer, false, now), true);
  assert.equal(freshnessReading(answer).at, morning + 3_000_000);
  answer.launch.status = "stale";
  assert.equal(freshnessReading(answer).block, "launch");
  assert.equal(mayClaimFresh(answer, false, now), false);
  answer.launch.status = "ok";
  answer.walk.readAt = morning - 3_600_000;
  assert.equal(freshnessReading(answer).block, "walk");
  assert.equal(mayClaimFresh(answer, false, now), false);
});
check("reserve yield: a date past with no payment says not received yet, never a negative count", () => {
  const { data, readAt } = body("revenue.ok.json").data.reserveYield;
  assert.match(nextPayment(data, readAt).note, /after this reading$/);
  assert.equal(nextPayment(data, Date.parse("2027-01-05T10:00:00Z")).note, "not received yet");
});
check("charts: a day apart from the rest breaks the scale, an even series does not", () => {
  const usd = body("buybacks.partial.json").data.days.data.days.map((row) => row.usd);
  assert.equal(chartCap(usd).broken, true);
  assert.ok(chartCap(usd).cap < Math.max(...usd), formatUsdFigure(chartCap(usd).cap));
  assert.equal(chartCap([5, 5.2, 4.9, 5.1, 6]).broken, false);
});

check("price paid in the day: the ranges get thinner as the days come closer, so two days do not touch", () => {
  const days = (n) => Array.from({ length: n }, (_, i) => (i * 440) / n);
  assert.deepEqual(rangeMarks(days(28), 7, 4), { width: 7, radius: 4 });
  for (const n of [75, 150, 250]) {
    const marks = rangeMarks(days(n), 7, 4);
    assert.ok(marks.width < 440 / n && marks.radius <= 4, `${n} days: ${JSON.stringify(marks)}`);
  }
  assert.deepEqual(rangeMarks([], 7, 3.5), { width: 7, radius: 3.5 });
});

const total = (values) => values.reduce((sum, value) => sum + value, 0);
const moves = (closes) => closes.map((close, i) => (i === 0 ? null : (close - closes[i - 1]) / closes[i - 1]));
check("supply: the launch wallets add up, class by class and in all, and the ones not checked are named", () => {
  const launch = body("supply.ok.json").data.launch.data;
  assert.equal(launch.checked + launch.leftOut.length, launch.recipients);
  for (const key of ["launchHype", "hype", "stakedHype"]) near(total(launch.classes.map((row) => row[key])), launch.totals[key]);
  for (const row of launch.classes) assert.equal(total(Object.values(row.states).map((state) => state.wallets)), row.wallets);
  assert.equal(total(Object.values(launch.totals.states).map((state) => state.wallets)), launch.checked);
  assert.equal(keptWallets(launch.totals.states), launch.totals.states.same.wallets + launch.totals.states.more.wallets);
  assert.deepEqual(launchRows(launch).slice(0, 2).map((row) => row.range), ["1M and over", "100K to 1M"]);
  console.log(`     ${launch.checked} of ${launch.recipients} checked, ${Math.round(launch.totals.hype)} of ${Math.round(launch.totals.launchHype)} HYPE left`);
});
check("supply: the concentration curves only rise, stay under the whole, and leaving the three addresses out lowers them", () => {
  const curves = body("supply.ok.json").data.concentration.data;
  for (const id of ["all", "others"]) curves[id].points.forEach((point, i, all) => assert.ok(point.share <= 1 && (i === 0 || (point.share >= all[i - 1].share && point.rank > all[i - 1].rank)), id));
  near(curves.all.hype - total(curves.leftOut.map((row) => row.hype)), curves.others.hype);
  assert.ok(shareAtRank(curves.others, 10) < shareAtRank(curves.all, 10));
  assert.equal(shareAtRank(curves.all, 7), null);
});
check("supply: the folded line of the concentration says the figure the panel leads with", () => {
  const curves = body("supply.ok.json").data.concentration.data;
  assert.equal(concentrationSummary(curves), "38.7% at the 10 largest, three left out");
});
check("supply: past the end of the list without the three, the rank says the list stops, never an empty share", () => {
  const curves = body("supply.ok.json").data.concentration.data;
  assert.equal(shareAtRank(curves.others, 10000), null);
  assert.equal(concentrationText(curves, 10000), "The largest 10,000 addresses: 99.4% of the HYPE held, without the three left out, the list read stops before this rank");
  assert.match(concentrationText(curves, 10), /74\.7% of the HYPE held, 38\.7% without the three left out$/);
});
check("supply: the parts of the circulating HYPE add up to it, and a missing reading gives no part", () => {
  const { glance, staking } = body("supply.ok.json").data;
  const parts = circulatingParts(glance.data, staking.data);
  near(total(parts.map((part) => part.hype)), glance.data.circulatingHype);
  near(total(parts.map((part) => part.share)), 1);
  assert.equal(circulatingParts({ ...glance.data, systemAddress: null }, staking.data), null);
});
check("supply: the average buy is that of the days read, and the rewards are the active stake at the yearly rate over 365", () => {
  const buys = body("supply.ok.json").data.buysVsRewards.data;
  near(total(buys.days.map((row) => row.boughtHype)) / buys.days.length, buys.meanBoughtHype);
  near((buys.rewards.activeStakeHype * buys.rewards.rewardYearEstimate) / 365, buys.rewards.perDayHype);
  assert.ok(buys.missingDays.every((day) => !buys.days.some((row) => row.day === day)));
});
check("overview: months, falls and distance to the peak from the raw closes", () => {
  const price = body("overview.ok.json").data.price.data;
  const { days, hype } = price.closes;
  const last = (month) => hype[days.findLastIndex((day) => day.startsWith(month))];
  const months = priceMonths(price);
  assert.equal(months[0].change, null);
  months.slice(1).forEach((row, i) => near(row.change, last(row.month) / last(months[i].month) - 1));
  near(total(months.map((row) => row.volumeHype)), total(price.candles.volumeHype));
  const view = drawdown(price);
  let peak = 0;
  hype.forEach((close, i) => {
    peak = Math.max(peak, close);
    near(view.under[i], close / peak - 1);
  });
  near(view.now, price.lastCloseUsd / price.highestClose.usd - 1);
  for (const fall of view.falls) {
    assert.ok(fall.depth <= -0.2);
    const [from, low] = [days.indexOf(fall.peakDay), days.indexOf(fall.lowDay)];
    const to = fall.backDay ? days.indexOf(fall.backDay) : days.length;
    assert.equal(Math.min(...hype.slice(from, to)), hype[low]);
    assert.ok(hype.slice(from + 1, to).every((close) => close < fall.peakUsd));
  }
  console.log(`     ${months.filter((row) => row.change > 0).length} of ${months.length - 1} months up, ${view.falls.length} falls, ${(view.now * 100).toFixed(1)}% now`);
});
check("overview: months up, best and worst count whole months, so the month under way is none of them", () => {
  const months = priceMonths(body("overview.ok.json").data.price.data);
  const last = months.at(-1);
  assert.ok(last.days < last.of, "the recorded answer ends inside a month");
  const whole = wholeMonths(months);
  assert.ok(whole.every((row) => row.month !== last.month));
  assert.equal(whole.length, 24);
  assert.equal(monthsUpText(months), "Up in 15 of 24 whole months");
});
check("overview: correlation, volatility and day ranges from the raw closes and candles", () => {
  const price = body("overview.ok.json").data.price.data;
  const [h, b] = [moves(price.closes.hype).slice(-60), moves(price.closes.btc).slice(-60)];
  const [sumH, sumB] = [total(h), total(b)];
  const pearson = (60 * total(h.map((v, i) => v * b[i])) - sumH * sumB) / Math.sqrt((60 * total(h.map((v) => v * v)) - sumH ** 2) * (60 * total(b.map((v) => v * v)) - sumB ** 2));
  near(correlation(price).now, pearson);
  const spread = (values) => Math.sqrt((total(values.map((v) => v * v)) - total(values) ** 2 / values.length) / (values.length - 1)) * Math.sqrt(365);
  near(volatility(price).now.hype, spread(h.slice(-30)));
  near(volatility(price).now.btc, spread(b.slice(-30)));
  const ranges = price.candles.high.map((high, i) => high / price.candles.low[i] - 1).slice(-365);
  const view = dayRanges(price);
  assert.deepEqual([view.days, total(view.classes.map((row) => row.days)), view.over10], [365, 365, ranges.filter((range) => range >= 0.1).length]);
  near(view.median, middle(ranges));
  assert.equal(dayRanges({ ...price, candles: undefined }), null);
  console.log(`     correlation ${pearson.toFixed(2)}, volatility ${volatility(price).now.hype.toFixed(2)} against ${volatility(price).now.btc.toFixed(2)}, median day ${(view.median * 100).toFixed(1)}%`);
});
check("buybacks: the price paid is inside the day, the bins hold every HYPE bought, and the running total ends on the sum", () => {
  const { prices, days } = body("buybacks.partial.json").data;
  const rows = prices.data.days;
  // The amounts are stored with two decimals: the average holds to a thousandth of a dollar.
  for (const row of rows) assert.ok(Math.abs(row.boughtUsd / row.boughtHype - row.averagePriceUsd) < 1e-3, row.day);
  near(total(rows.map(placeInRange)) / rows.length, prices.data.meanPlaceInRange);
  const bins = priceBins(rows);
  near(total(bins.map((bin) => bin.hype)), total(rows.map((row) => row.boughtHype)));
  assert.equal(total(bins.map((bin) => bin.days)), rows.length);
  for (const row of rows) assert.ok(bins.some((bin) => row.averagePriceUsd >= bin.from && row.averagePriceUsd < bin.to));
  assert.deepEqual(priceBins(rows.slice(0, 4)), []);
  const run = runningTotal(days.data.days);
  near(run.totalHype, total(days.data.days.map((row) => row.hype)));
  assert.equal(run.days.length - run.notRead, days.data.days.length);
  const view = dips(prices.data);
  near(view.fell.hype, middle(rows.filter((row) => row.change < 0).map((row) => row.boughtHype)));
  near(view.rose.hype, middle(rows.filter((row) => row.change >= 0).map((row) => row.boughtHype)));
  console.log(`     ${rows.length} days, ${rows.filter((row) => placeInRange(row) < 0 || placeInRange(row) > 1).length} outside the range of the day`);
});
check("revenue: wild days, the two years, the months and the newer sources from the raw days", () => {
  const daily = body("revenue.ok.json").data.daily.data;
  const income = daily.totalExcludingReserve;
  const view = wildDays(daily);
  const rows = income.map((usd, i) => ({ usd, range: daily.btcRange[i] })).filter((row) => row.usd !== null).slice(-365).filter((row) => row.range > 0 && row.usd > 0).sort((a, b) => a.range - b.range);
  const size = Math.floor(rows.length / 3);
  near(view.calm.medianUsd, middle(rows.slice(0, size).map((row) => row.usd)));
  near(view.wild.medianUsd, middle(rows.slice(-size).map((row) => row.usd)));
  assert.equal(view.calm.days + view.middle.days + view.wild.days, rows.length);
  const years = twoYears(daily);
  near(years.lastTotal, total(income.slice(-365)));
  near(years.beforeTotal, total(income.slice(-730, -365)));
  near(total(incomeMonths(daily).map((row) => row.usd)), total(income.filter((usd) => usd !== null)));
  for (const source of sourceStarts(daily)) near(source.totalUsd, total(daily.usd[source.id].filter((usd) => usd !== null)));
  console.log(`     wildest ${Math.round(view.wild.medianUsd)}, calmest ${Math.round(view.calm.medianUsd)}, last year ${Math.round(years.lastTotal)}, before ${Math.round(years.beforeTotal)}`);
});
check("revenue: every month that lacks days is named, the first one as well as the one under way", () => {
  const months = incomeMonths(body("revenue.ok.json").data.daily.data);
  assert.equal(partMonthsText(months), "Nov 2024 (13 of 30 days), Dec 2026 (6 of 31 days)");
  assert.match(lastMonthText(months), /^Dec 2026, so far: \$/);
  assert.equal(partMonthsText(months.slice(1, -1)), "");
  assert.match(lastMonthText(months.slice(0, -1)), /^Nov 2026: \$/);
});
check("weekdays: each day sits in its own lane, Monday first, and too few of them give nothing", () => {
  const readings = Array.from({ length: 70 }, (_, i) => ({ day: new Date(Date.UTC(2026, 9, 5 + i)).toISOString().slice(0, 10), value: i % 7 }));
  const lanes = byWeekday(readings);
  assert.deepEqual(lanes.map((lane) => [lane.weekday, lane.median, lane.days.length]), ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((name, i) => [name, i, 10]));
  assert.equal(byWeekday(readings.slice(0, 30)), null);
});
check("revenue: an empty panel names the origins never read, and never asks for days that are there", () => {
  const daily = body("revenue.partial.json").data.daily.data;
  const never = "No day has its whole income: HIP-3 auctions and priority fees were never read";
  assert.ok(daily.days.length > 730);
  assert.equal(noWholeDayText(daily), never);
  for (const why of [whyNoTwoYears, whyNoWeekdays, whyNoWildDays, whyNoIncomeInHype]) assert.equal(why(daily), never, why.name);
  assert.deepEqual(newSourcesNotRead(daily), ["hip3", "priority"]);
  const three = { ...daily, usd: { ...daily.usd, hip4: daily.days.map(() => null) }, incompleteDays: daily.days.map((day) => ({ day, missing: ["hip4", "hip3", "priority"] })) };
  assert.equal(noWholeDayText(three), "No day has its whole income: HIP-4 fees, HIP-3 auctions and priority fees were never read");
  assert.equal(whyNoNewSources(three), "HIP-4 fees, HIP-3 auctions and priority fees were never read");
});
check("revenue: with whole days, an empty panel says how many it needs and what it has", () => {
  const daily = body("revenue.ok.json").data.daily.data;
  assert.equal(noWholeDayText(daily), null);
  const last = (count) => ({ ...daily, totalExcludingReserve: daily.totalExcludingReserve.map((usd, i) => (i >= daily.days.length - count ? usd : null)) });
  const few = last(12);
  assert.equal(twoYears(few), null);
  assert.equal(whyNoTwoYears(few), "Two years of whole days are needed, the first known is 25 Nov 2026");
  assert.equal(whyNoWeekdays(few), "Five of each day of the week are needed, 12 whole days known");
  assert.equal(whyNoWildDays(few), "30 days with an income and a range of BTC are needed, 12 are known");
  assert.equal(whyNoWildDays({ ...daily, btcRange: daily.days.map(() => null) }), "The highest and lowest prices of BTC were not read");
  assert.equal(whyNoIncomeInHype(few), "Under 20 of the last 30 days have their whole income and a close");
  assert.equal(whyNoIncomeInHype({ ...daily, closeUsd: daily.days.map(() => null) }), "The closes of HYPE were not read");
});
check("revenue: a quarter that is over is not complete without all its origins", () => {
  const notRead = (data) => data.windows.data.origins.filter((meta) => meta.state === "not_read").map((meta) => meta.origin);
  const partial = body("revenue.partial.json").data;
  const whole = partial.quarters.data.quarters.filter((q) => q.whole).at(-1);
  assert.deepEqual(quarterLacks(whole, notRead(partial)), { short: "2 origins not read", names: "HIP-3 auctions and priority fees" });
  const ok = body("revenue.ok.json").data;
  const good = ok.quarters.data.quarters.filter((q) => q.whole).at(-1);
  assert.equal(quarterLacks(good, notRead(ok)), null);
  assert.deepEqual(quarterLacks({ ...good, completeDays: good.days - 2 }, []), { short: `2 of ${good.days} days lack an origin`, names: null });
  const start = feesStart(ok.windows.data.origins);
  assert.deepEqual(ok.quarters.data.quarters.filter((q) => feesStartIn(q, start)).map((q) => q.quarter), ["2024-Q4"]);
});
check("revenue: the newer sources are ranked at the same age, whatever their totals", () => {
  const source = (id, running) => ({ id, firstDay: "2026-01-01", running, totalUsd: running.filter((usd) => usd !== null).at(-1) });
  const view = atSameAge([source("hip3", [1, 2, 3, 4, 5, 6, 700]), source("hip4", [10, 20, 30, 40, 50, null]), source("priority", [900])]);
  assert.equal(view.age, 6);
  assert.deepEqual(view.rows.map((row) => [row.source.id, row.usd]), [["hip4", 50], ["hip3", 6]]);
  assert.equal(atSameAge([source("priority", [900])]), null);
});
check("buybacks: the figures of the pace are those of the bars, in the unit chosen", () => {
  const { pace } = body("buybacks.partial.json").data;
  for (const window of pace.data.windows) {
    const hours = paceHours(pace.data, window.from);
    const usd = paceFigures(hours, "usd");
    if (window.closedHours === 0) {
      assert.equal(usd, null);
      continue;
    }
    assert.equal(usd.closed, window.closedHours, window.key);
    assert.ok(Math.abs(usd.mean - window.meanHourUsd) < 0.02, `${usd.mean} ${window.meanHourUsd}`);
    near(usd.busiest.value, window.busiestHour.usd);
    const closed = hours.flatMap(({ hour }) => (hour && !hour.inProgress ? [hour.hype] : []));
    near(paceFigures(hours, "hype").mean, total(closed) / closed.length);
    near(paceFigures(hours, "fills").busiest.value, Math.max(...hours.flatMap(({ hour }) => (hour && !hour.inProgress ? [hour.fills] : []))));
  }
});
check("supply: a class of holders between two others has two ends", () => {
  const classes = [100000, 10000, 1000, 100, 0].map((minHype) => ({ minHype }));
  assert.deepEqual(classes.map((_, i) => cohortRange(classes, i)), ["100K and over", "10K to 100K", "1K to 10K", "100 to 1K", "under 100"]);
});
check("axis: a month written under days is written once, and marks that differ stay evenly spaced", () => {
  const months = Array.from({ length: 400 }, (_, i) => new Date(Date.UTC(2025, 10, 27 + i)).toISOString().slice(0, 7));
  const shown = [...markedSlots(months, 2.5, 82)].map((i) => months[i]);
  assert.equal(new Set(shown).size, shown.length);
  assert.ok(shown.length > 5);
  assert.deepEqual([...markedSlots(["a", "b", "c", "d", "e", "f", "g"], 10, 25)], [6, 3, 0]);
  assert.equal(markedSlots(["a", "b"], 0, 25).size, 0);
});

if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  process.exit(1);
}
console.log("\nall checks passed");
