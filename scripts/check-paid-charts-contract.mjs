// Parses the answers of the charts that need a paid read, off by default (the followers of GET /vaults/hlp/daily, whose daily
// results are free, /portfolio-margin/funding-vs-loan, /priority-fees/payers/daily, and the days of the validators from before
// our own record), and two that cost nothing and wait for days (/traders/win-rate, /priority-fees/gossip/daily), with the front's own copy of their contracts, and works their figures out a second time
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
const { changeLines, DAILY_EMPTY, daySpanText, hoursOf, logMarks, noDays, noLiquidationDays, resultDots, storedText } = await load("components/sections/vaults/hlp/daily.ts");

const { payersDailySchema } = await load("services/priority-fees/payers-daily.ts");
const { payersDailyLine, noShareReason, withoutShare } = await load("components/sections/priority-fees/overview/payers-daily.ts");
const { gossipDailySchema } = await load("services/priority-fees/gossip-daily.ts");
const { GOSSIP_ENOUGH_DAYS, gossipDailyLine } = await load("components/sections/priority-fees/overview/gossip-daily.ts");
const { tradersWinRateSchema } = await load("services/traders/win-rate.ts");
const { winRateClaim, winRateDots } = await load("components/sections/traders/leaderboard/win-rate.ts");
const { parseOverview, parseValidator } = await load("services/validators/parse.ts");
const { byDay, pastDays, pastText } = await load("components/sections/validators/shared/days.ts");

const DAY = 86_400_000;
const body = (file, folder = "paid-a") => JSON.parse(readFileSync(path.resolve("scripts/fixtures", folder, file), "utf8"));
const later = (file) => body(file, "paid-d");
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
  for (const file of ["payers.sample.json", "payers.few.json", "win-rate.sample.json", "validators-overview.sample.json", "validators-overview.weekly.json", "validators-overview.own.json", "validators-validator.sample.json"]) assert.match(later(file).comment, /SAMPLE DATA/);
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
check("HLP: a panel with nothing to draw says why, one that waits or failed says nothing", () => {
  const empty = hlpDailySchema.parse(body("hlp-daily.not-stored.json").data).results;
  assert.deepEqual([noDays(empty), noLiquidationDays(empty)], [null, "Liquidations: not stored"]);
  assert.deepEqual([noDays(daily.results), noLiquidationDays(daily.results)], [null, null]);
  assert.deepEqual([noDays(undefined), noLiquidationDays(undefined)], [null, null]);
  const gone = (reason) => ({ ...empty, status: "unavailable", reasons: [reason], data: null });
  assert.equal(noDays(gone(HLP_DAILY_REASON.WAITING)), "The first reading is not made yet");
  assert.equal(noLiquidationDays(gone("SOMETHING_FAILED")), null);
  assert.equal(noDays({ ...empty, data: { ...empty.data, days: [] } }), "No closed day yet");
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

check("the gossip burn by day: a line until 14 whole days are recorded, and it says which case it is", () => {
  const waiting = gossipDailySchema.parse(body("gossip-daily.waiting.json", "priority-fees").data);
  assert.match(gossipDailyLine(waiting), /^No whole day recorded yet/);
  const because = (reason, collecting) => gossipDailySchema.parse({ collecting, block: { ...waiting.block, reasons: [reason] } });
  assert.equal(gossipDailyLine(because("PRIORITY_FEES_GOSSIP_DAILY_OFF", false)), "Not collected yet.");
  assert.equal(gossipDailyLine(because("PRIORITY_FEES_GOSSIP_DAILY_NO_DATA", true)), null, "a failed read is an error, not a wait");
  assert.equal(gossipDailyLine(null), null);
  // SAMPLE DATA: the number of days only.
  const after = (whole, collecting = true) =>
    gossipDailySchema.parse({ collecting, block: { status: "ok", readAt: 1, source: ["hyperliquid"], reasons: [], data: { slots: [0], expected: 480, summary: { days: whole, median: 1 }, days: Array.from({ length: whole }, (_, i) => ({ day: new Date(i * DAY).toISOString().slice(0, 10), hype: [1], total: 1, read: 480, sold: 480, whole: true })) } } });
  assert.match(gossipDailyLine(after(1)), /^1 whole day recorded\. The chart is drawn from 14 days on\.$/);
  assert.match(gossipDailyLine(after(GOSSIP_ENOUGH_DAYS - 1, false)), /^13 whole days recorded.*The record is stopped\.$/);
  assert.equal(gossipDailyLine(after(GOSSIP_ENOUGH_DAYS)), null);
});

const payers = payersDailySchema.parse(later("payers.sample.json").data);
check("payers: switched off, or with too few days, a line and no chart", () => {
  const off = payersDailySchema.parse(later("payers.off.json").data);
  assert.equal(off.collecting, false);
  assert.equal(off.block.data, null);
  assert.match(payersDailyLine(off), /^Not collected: this reading is switched off/);
  assert.match(payersDailyLine(payersDailySchema.parse(later("payers.few.json").data)), /^Not collected every day yet: 3 days kept, the last one 17 Dec/);
  assert.equal(payersDailyLine(payers), null);
  assert.equal(payersDailyLine(null), null);
});
check("payers: a day kept without the total of the day is kept, and what is missing is said", () => {
  // The totals are another read: without them no share can be given, and the back counts no day in its summary.
  const bare = structuredClone(payers);
  bare.block.status = "partial";
  bare.block.data.days.forEach((day) => Object.assign(day, { hype: null, payers: null, first: null, topTen: null }));
  Object.assign(bare.block.data.summary, { days: 0, first: null, topTen: null });
  const held = bare.block.data.days.filter((day) => day.readAt !== null).length;
  assert.ok(held > 7);
  const line = payersDailyLine(bare);
  assert.ok(line.includes(`${held} days kept with no share`), line);
  assert.ok(!/\b0 days/.test(line), line);
  assert.equal(withoutShare(bare.block.data), held);
  // Few days, and one of them has its share.
  const few = structuredClone(bare);
  few.block.data.days = few.block.data.days.filter((day) => day.readAt !== null).slice(-3);
  Object.assign(few.block.data.days[0], { first: 0.2, topTen: 0.6 });
  few.block.data.summary.days = 1;
  assert.match(payersDailyLine(few), /3 days kept, 1 with a share: the total HYPE of the others/);
  // One day without its total among the others: a gap in the line, not a day that was lost.
  const one = payers.block.data.days.find((day) => day.topTen !== null);
  assert.equal(noShareReason(one), null);
  assert.match(noShareReason({ ...one, hype: null, first: null, topTen: null }), /^Payers kept, total HYPE of the day missing/);
  assert.match(noShareReason({ ...one, topTen: null }), /more HYPE than the total/);
  assert.match(noShareReason({ ...one, readAt: null, topTen: null }), /not kept$/);
});
check("payers: one entry a day, a day not kept has no figure, and the medians come from the days", () => {
  const { days, summary, daysMissing, limit } = payers.block.data;
  for (const [i, row] of days.entries()) {
    if (i > 0) assert.equal(Date.parse(row.day) - Date.parse(days[i - 1].day), DAY);
    if (row.readAt === null) for (const key of ["first", "topTen", "fresh", "ranked"]) assert.equal(row[key], null, `${row.day} ${key}`);
    else {
      // Read once the day is over, within the hour.
      const after = row.readAt - Date.parse(row.day) - DAY;
      assert.ok(after >= 0 && after <= 3_600_000, `${row.day} read ${after} ms after its end`);
      assert.ok(row.first > 0 && row.first <= row.topTen && row.topTen <= 1 && row.ranked <= limit && row.ranked <= Math.max(limit, row.payers));
    }
    // New against at least seven days kept of the thirty before, counted here from the days themselves.
    const before = days.slice(Math.max(0, i - 30), i).filter((one) => one.readAt !== null).length;
    assert.equal(row.comparedDays, before, row.day);
    assert.equal(row.fresh !== null, row.readAt !== null && before >= 7, row.day);
  }
  const kept = days.filter((row) => row.topTen !== null);
  assert.deepEqual([kept.length, days.length - kept.length], [summary.days, daysMissing]);
  near(middle(kept.map((row) => row.topTen)), summary.topTen, 1e-6, "ten largest");
  near(middle(kept.map((row) => row.first)), summary.first, 1e-6, "largest");
  near(middle(kept.flatMap((row) => row.fresh ?? [])), summary.fresh, 1e-6, "new");
});

const winRate = tradersWinRateSchema.parse(later("win-rate.sample.json").data).block.data;
check("win rate: both groups counted again from the dots", () => {
  const { dots, bound } = winRateDots(winRate);
  assert.equal(dots.length + winRate.tooFewTrades, winRate.listed);
  assert.equal(new Set(dots.map((dot) => dot.address)).size, dots.length);
  for (const [group, side] of [[dots.filter((dot) => dot.winRate > 0.5), winRate.often], [dots.filter((dot) => !(dot.winRate > 0.5)), winRate.others]]) {
    assert.deepEqual([group.length, group.filter((dot) => dot.result > 0).length], [side.traders, side.gained]);
    near(middle(group.map((dot) => dot.result)), side.medianResult, 0.011, "median result");
  }
  for (const dot of dots) {
    assert.ok(dot.trades >= winRate.minTrades);
    assert.equal(dot.held, Math.abs(dot.result) > bound);
  }
  assert.ok(dots.filter((dot) => dot.held).length <= Math.ceil(dots.length * 0.1));
  assert.match(winRateClaim(winRate), new RegExp(`^${winRate.often.gained} of the ${winRate.often.traders} `));
  assert.equal(winRateClaim({ ...winRate, often: { traders: 0, gained: 0, medianResult: null } }), null);
});

check("validators: the past from the data source has no status, and joins our own days without hiding a hole", () => {
  for (const [file, step] of [["validators-overview.sample.json", 1], ["validators-overview.weekly.json", 7]]) {
    const { history, concentrationByDay } = parseOverview(later(file).data);
    const past = (point) => point.active === null;
    assert.equal(history.data.points.filter(past).length, history.data.backfilled, file);
    assert.equal(concentrationByDay.data.points.filter((point) => point.backfilled).length, concentrationByDay.data.backfilled, file);
    const { points } = concentrationByDay.data;
    assert.deepEqual(points.map((point) => point.at), history.data.points.map((point) => point.at));
    const { between, count, step: pace } = pastDays(points, (point) => point.backfilled);
    assert.deepEqual([pace, count], [step, concentrationByDay.data.backfilled]);
    const days = byDay(points, (point) => point.groupShare);
    assert.ok(days.values.some((value, index) => value === null && !between(index)), "the sample has a hole, and it shows");
    for (const [i, point] of points.entries()) {
      assert.ok(point.groupShare > 0 && point.groupShare < 1 && point.third >= 1 && point.third < point.validators);
      if (i > 0 && point.at - points[i - 1].at > (step + 0.9) * DAY) {
        const slot = Math.floor(point.at / DAY) - Math.floor(points[0].at / DAY) - 1;
        assert.equal(between(slot), false, `the hole before ${new Date(point.at).toISOString()}`);
      }
    }
    assert.match(pastText(points, (point) => point.backfilled), step === 1 ? /^Before 3 Dec: each day, from the data source$/ : /^Before 3 Dec: one day in 7, from the data source$/);
  }
  const own = parseOverview(later("validators-overview.own.json").data).concentrationByDay.data;
  assert.match(pastText(own.points, (point) => point.backfilled), /The days before are not collected yet$/);
});
check("validators: a service older than these figures loses the new panel alone", () => {
  const { concentrationByDay, ...old } = later("validators-overview.own.json").data;
  delete old.history.data.backfilled;
  const answer = parseOverview(old);
  assert.equal(answer.history.status, "ok");
  assert.deepEqual(answer.concentrationByDay.reasons, ["CONTRACT_MISMATCH"]);
  assert.ok(concentrationByDay.data);
  assert.equal(parseValidator(later("validators-validator.sample.json").data).history.status, "ok");
});

console.log(failures.length === 0 ? "\nThe charts of a paid read, and the free one beside them, read their answers." : `\n${failures.length} failed`);
process.exit(failures.length === 0 ? 0 : 1);
