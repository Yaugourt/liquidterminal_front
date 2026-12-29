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
const { buybackSlots, halvesText, hoursOfDay, paceHours, shareSlots } = await load("components/sections/hype/buybacks/model.ts");
const { walkSteps } = await load("components/sections/hype/supply/model.ts");
const { btcFalls, overviewFundSlots } = await load("components/sections/hype/overview/model.ts");
const { dailyRows, feesStart, heldTop, hypeRange, incomeHypeQuarters, incomeHypeSummary, incomeInHype } = await load("components/sections/hype/revenue/model.ts");
const { nextPayment } = await load("components/sections/hype/shared/reserve.ts");
const { chartCap } = await load("components/sections/hype/shared/scale.ts");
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

if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  process.exit(1);
}
console.log("\nall checks passed");
