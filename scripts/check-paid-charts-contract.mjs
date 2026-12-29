// Parses the answers of the charts that need a paid read, off by default (the followers of GET /vaults/hlp/daily, whose daily
// results are free, and /portfolio-margin/funding-vs-loan), with the front's own copy of their contracts, and works their figures out a second time
// from the days. The `*.off.json` files are what the service answers with the switch off. Those and the `*.sample.json` files hold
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

const { HLP_DAILY_REASON, hlpDailySchema } = await load("services/vaults/hlp-daily.ts");
const { FUNDING_LOAN_REASON, fundingLoanSchema } = await load("services/portfolio-margin/funding-loan.ts");
const { changeLines, DAILY_EMPTY, daySpanText, hoursOf, logMarks, resultDots, storedText } = await load("components/sections/vaults/hlp/daily.ts");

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
check("HLP: a day is the hours between two readings, and the words say how many", () => {
  const { dots } = resultDots(daily.results.data);
  const hours = dots.map((dot) => {
    const row = daily.results.data.days.find((one) => one.day === dot.day);
    assert.equal(hoursOf(dot), Math.round((row.to - row.from) / 3_600_000), dot.day);
    return hoursOf(dot);
  });
  assert.equal(daySpanText(dots), `A day runs between two readings of HLP: ${Math.min(...hours)} to ${Math.max(...hours)} hours`);
  assert.equal(daySpanText([{ from: 0, to: 24 * 3_600_000 }]), "A day runs between two readings of HLP: 24 hours");
  assert.equal(daySpanText([]), null);
});
check("the reasons of a source that covers nothing have words", () => {
  assert.equal(DAILY_EMPTY[HLP_DAILY_REASON.NOT_COVERED], "The data source does not cover HLP");
  assert.equal(FUNDING_LOAN_REASON.NOT_COVERED, "PM_FUNDING_LOAN_NOT_COVERED");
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

console.log(failures.length === 0 ? "\nThe two paid charts read their answers." : `\n${failures.length} failed`);
process.exit(failures.length === 0 ? 0 : 1);
