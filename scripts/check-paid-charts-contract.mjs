// Parses the answers of the charts that need a paid read, off by default (the followers of GET /vaults/hlp/daily, whose daily
// results are free, /portfolio-margin/funding-vs-loan, /hip4/calibration and /perps/stop-book), with the front's own copy of
// their contracts, and works their figures out a second time from the rows. The `*.off.json` files are what the service
// answers with the switch off. Those and the `*.sample.json` files hold
// SAMPLE DATA: invented figures in the shape of the answer, for this check and local screenshots, never shown as real.
// No test runner in the repo: run it with `pnpm run check:paid-charts-contract`.
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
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
    // Next resolves its own entry points without their extension; Node does not.
    return next(/^next\\/[a-z]+$/.test(specifier) ? specifier + ".js" : specifier, context);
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

// The modules read their environment when they load; nothing here calls the API.
process.env.NEXT_PUBLIC_API ??= "http://localhost";
process.env.NEXT_PUBLIC_PRIVY_AUDIENCE ??= "contract-check";

const { hlpDailySchema } = await load("services/vaults/hlp-daily.ts");
const { fundingLoanSchema } = await load("services/portfolio-margin/funding-loan.ts");
const { changeLines, DAILY_EMPTY, logMarks, resultDots, storedText } = await load("components/sections/vaults/hlp/daily.ts");

const { calibrationSchema } = await load("services/hip4/calibration.ts");
const { stopBookSchema, stopBookOf } = await load("services/perps/stop-book.ts");
const calibrationWords = await load("components/sections/hip4/settled/calibration.ts");
const stopWords = await load("components/sections/perpetuals/liquidity/stop-book.ts");

const DAY = 86_400_000;
const body = (file) => JSON.parse(readFileSync(path.resolve("scripts/fixtures/paid-a", file), "utf8"));
const near = (a, b, within, what) => assert.ok(Math.abs(a - b) <= within, `${what}: ${a} against ${b}`);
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
/** The middle value found by taking the two ends away in turn: not the way the service does it. */
const middle = (values) => {
  const left = [...values];
  while (left.length > 2) {
    left.splice(left.indexOf(Math.max(...left)), 1);
    left.splice(left.indexOf(Math.min(...left)), 1);
  }
  return left.reduce((a, b) => a + b, 0) / left.length;
};

check("a sample says it is one", () => {
  for (const file of ["hlp-daily.sample.json", "hlp-daily.off.json", "hlp-daily.not-stored.json", "hlp-daily.not-covered.json", "funding-loan.sample.json"]) assert.match(body(file).comment, /SAMPLE DATA/);
});

check("switched off: no figure, and words for it", () => {
  const { results, followers } = hlpDailySchema.parse(body("hlp-daily.off.json").data);
  assert.equal(followers.data, null);
  assert.equal(DAILY_EMPTY[followers.reasons[0]], "Not collected yet");
  // The results of HLP are free: they do not wait for the switch.
  assert.equal(results.status, "ok");
  assert.ok(resultDots(results.data).dots.length > 20);
  const loan = fundingLoanSchema.parse(body("funding-loan.off.json").data);
  assert.equal(loan.block.data, null);
  assert.deepEqual(loan.block.reasons, ["PM_FUNDING_LOAN_OFF"]);
});

const daily = hlpDailySchema.parse(body("hlp-daily.sample.json").data);
check("HLP: the quarter with most liquidations against the others", () => {
  const { days, compare, daysWithoutLiquidations, daysMissing } = daily.results.data;
  const both = days.filter((row) => row.liquidatedUsd !== null);
  assert.equal(days.length - both.length, daysWithoutLiquidations);
  assert.equal((Date.parse(days.at(-1).day) - Date.parse(days[0].day)) / DAY + 1 - days.length, daysMissing);
  // A day is heavy when fewer than a quarter of the days had more liquidated.
  const quarter = Math.floor(both.length / 4);
  const heavy = both.filter((row) => both.filter((other) => other.liquidatedUsd > row.liquidatedUsd).length < quarter);
  const others = both.filter((row) => !heavy.includes(row));
  for (const [rows, group] of [[heavy, compare.heavy], [others, compare.others]]) {
    assert.equal(rows.length, group.days);
    assert.equal(rows.filter((row) => row.resultUsd > 0).length, group.up);
    near(middle(rows.map((row) => row.resultUsd)), group.medianUsd, 0.011, "median");
  }
  assert.equal(Math.min(...heavy.map((row) => row.liquidatedUsd)), compare.heavy.fromUsd);
});
check("HLP: how far back the stored liquidations go, or that none is stored", () => {
  assert.equal(storedText(daily.results.data), "Stored liquidations go back to 31 Oct 2026");
  const { data } = hlpDailySchema.parse(body("hlp-daily.not-stored.json").data).results;
  assert.equal(storedText(data), "Liquidations: not stored");
  assert.equal(resultDots(data).dots.length, 0);
  assert.equal(storedText({ ...data, liquidationsSince: null }), "Stored liquidations: not read yet");
});
check("HLP: every day with both figures is a dot, and only days past the scale are held", () => {
  const { dots, bound } = resultDots(daily.results.data);
  assert.equal(dots.length, daily.results.data.days.filter((row) => row.liquidatedUsd !== null).length);
  assert.equal(dots.filter((dot) => dot.heavy).length, daily.results.data.compare.heavy.days);
  assert.ok(dots.some((dot) => dot.held), "the sample has a day past the scale");
  for (const dot of dots) assert.equal(dot.held, Math.abs(dot.resultUsd) > bound);
  assert.ok(dots.filter((dot) => dot.held).length <= Math.ceil(dots.length * 0.1));
  for (const [low, high] of [[2e7, 3e9], [4e7, 6e7], [1.1e6, 1.9e6]]) for (const most of [2, 4, 9]) assert.ok(logMarks(low, high, most).length <= most);
});
check("HLP: both lines start at no change and end at the change given", () => {
  const { change } = daily.followers.data;
  const lines = changeLines(daily.followers.data);
  assert.equal(lines.value[0].value, 0);
  near(lines.value.at(-1).usd, change.valueUsd[1], 0.01, "value");
  near((1 + lines.value.at(-1).value) * change.valueUsd[0], change.valueUsd[1], 0.01, "change of the value");
  const last = lines.followers.reduce((best, row) => (Math.abs(row.at - change.to) < Math.abs(best.at - change.to) ? row : best));
  assert.equal(last.count, change.followers[1]);
});

const loan = fundingLoanSchema.parse(body("funding-loan.sample.json").data);
check("funding against loan: the summary from the days, one row per closed day", () => {
  const { days, summary, daysMissing } = loan.block.data;
  let [n, paid, funding, rate] = [0, 0, 0, 0];
  for (const [i, row] of days.entries()) {
    if (i > 0) assert.equal(Date.parse(row.day) - Date.parse(days[i - 1].day), DAY);
    if (row.funding === null || row.loan === null) continue;
    n++;
    if (row.funding - row.loan >= 0) paid++;
    funding += (row.funding - funding) / n;
    rate += (row.loan - rate) / n;
  }
  assert.deepEqual([n, paid], [summary.days, summary.paid]);
  near(funding, summary.funding, 2e-6, "funding");
  near(rate, summary.loan, 2e-6, "loan");
  assert.equal(days.length - n, daysMissing);
  assert.ok(Date.parse(days.at(-1).day) + DAY <= loan.block.readAt, "the last day is over");
  assert.ok(days.some((row) => row.funding < 0), "the sample has a day the short pays");
});

const lotC = (file) => JSON.parse(readFileSync(path.resolve("scripts/fixtures/paid-c", file), "utf8"));

check("odds and stops: a sample says it is one, and off gives no figure", () => {
  for (const file of ["calibration.sample.json", "calibration.few.json", "stop-book.sample.json", "stop-book.few.json"]) assert.match(lotC(file).comment, /^SAMPLE DATA/);
  const odds = calibrationSchema.parse(lotC("calibration.off.json").data);
  assert.equal(odds.block.data, null);
  assert.deepEqual(odds.block.reasons, ["HIP4_CALIBRATION_OFF"]);
  const stops = stopBookSchema.parse(lotC("stop-book.off.json").data);
  assert.deepEqual(stops.markets.map((market) => [market.coin, market.block.data, market.block.reasons]), ["BTC", "ETH", "HYPE"].map((coin) => [coin, null, ["PERPS_STOP_BOOK_OFF"]]));
});

check("odds against results: the bands add up, each mean is in its band, the shares are those of the counts", () => {
  const { data } = calibrationSchema.parse(lotC("calibration.sample.json").data).block;
  assert.equal(data.buckets.length, 10);
  assert.equal(data.buckets.reduce((sum, band) => sum + band.questions, 0), data.questions);
  for (const [i, band] of data.buckets.entries()) {
    near(band.from, i / 10, 1e-9, "from");
    assert.ok(band.cameTrue <= band.questions);
    if (band.questions > 0) assert.ok(band.meanOdds >= band.from && band.meanOdds <= band.to, "mean in its band");
  }
  assert.ok(data.buckets.some((band) => band.questions > 0 && band.questions < data.minPerPoint), "the sample has a band that is not firm");
  const asked = data.buckets[7];
  assert.equal(calibrationWords.askedBand(data), asked);
  assert.equal(calibrationWords.leadBand(data), asked);
  assert.equal(calibrationWords.bandText(asked), "70 to 80%");
  assert.equal(calibrationWords.leftOut(data), Object.values(data.left).reduce((a, b) => a + b, 0));
});

check("odds against results: too few questions, and a backend without the route", () => {
  const { data } = calibrationSchema.parse(lotC("calibration.few.json").data).block;
  assert.ok(data.questions < data.minPerPoint);
  assert.equal(calibrationWords.leadBand(data), null);
  assert.equal(calibrationWords.calibrationData({ route: false }), null);
});

check("stops by price level: every stop is in a level, beyond them or without a size", () => {
  const answer = { ...stopBookSchema.parse(lotC("stop-book.sample.json").data), route: true };
  for (const coin of ["BTC", "ETH", "HYPE"]) {
    const { data } = stopBookOf(answer, coin);
    assert.equal(data.levels.length, 41);
    data.levels.forEach((level, i) => near(level.offset, (i - 20) / 100, 1e-9, "offset"));
    let [count, sell, buy] = [data.noSize + data.beyond.sell.count + data.beyond.buy.count, 0, 0];
    for (const level of data.levels) {
      count += level.sell.count + level.buy.count;
      sell += level.sell.usd;
      buy += level.buy.usd;
    }
    assert.equal(count, data.stops);
    near(stopWords.withinUsd(data, "sell"), sell, 0.01, "sell");
    near(stopWords.withinUsd(data, "buy"), buy, 0.01, "buy");
    assert.equal(stopWords.reachText(data), "20%");
    const top = stopWords.largestLevel(data);
    assert.ok(data.levels.every((level) => level.sell.usd + level.buy.usd <= top.sell.usd + top.buy.usd));
    assert.ok(stopWords.drawable(data));
  }
  assert.equal(stopWords.readBooks(answer).length, 3);
});

check("stops by price level: too few to draw, and a backend without the route", () => {
  const answer = { ...stopBookSchema.parse(lotC("stop-book.few.json").data), route: true };
  assert.deepEqual(stopWords.readBooks(answer), []);
  assert.deepEqual(stopWords.readBooks({ route: false }), []);
  assert.equal(stopBookOf({ route: false }, "BTC").data, null);
});

console.log(failures.length === 0 ? "\nThe paid charts read their answers." : `\n${failures.length} failed`);
process.exit(failures.length === 0 ? 0 : 1);
