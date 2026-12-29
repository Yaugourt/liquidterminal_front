// Parses the answers of the two charts that read the backend's hourly records (/spot/book-hours and /hip4/odds-moves)
// with the front's own copy of their contracts, and works their figures out a second time. The fixtures are SAMPLE DATA:
// invented figures in the shape of the answer, computed by the service's own builders, for this check and local
// screenshots, never shown as real. No test runner in the repo: run it with `pnpm run check:hourly-charts-contract`.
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

const { spotBookHoursSchema, SPOT_BOOK_HOURS_REASON } = await load("services/spot/book-hours.ts");
const { hip4OddsMovesSchema, HIP4_ODDS_REASON } = await load("services/hip4/odds-moves.ts");
const hoursModel = await load("components/sections/spot/markets/hours-model.ts");
const odds = await load("components/sections/hip4/overview/odds-model.ts");
const { SPOT_REASON_TEXT } = await load("components/sections/spot/shared/reasons.ts");

const HOUR = 3_600_000;
const body = (file) => JSON.parse(readFileSync(path.resolve("scripts/fixtures/hourly", file), "utf8"));
const spot = (name) => spotBookHoursSchema.parse(body(`book-hours.${name}.json`).data).block;
const hip4 = (name) => hip4OddsMovesSchema.parse(body(`odds-moves.${name}.json`).data).block;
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
  for (const chart of ["book-hours", "odds-moves"]) for (const state of ["sample", "collecting", "off"]) assert.match(body(`${chart}.${state}.json`).comment, /SAMPLE DATA/);
});

check("switched off: no figure, the reason the panels read, and words for it", () => {
  for (const [block, reason] of [[spot("off"), SPOT_BOOK_HOURS_REASON.OFF], [hip4("off"), HIP4_ODDS_REASON.OFF]]) {
    assert.equal(block.data, null);
    assert.deepEqual(block.reasons, [reason]);
  }
  assert.ok(SPOT_REASON_TEXT[SPOT_BOOK_HOURS_REASON.OFF]);
  assert.equal(hoursModel.hoursSummary(null, true), "Not collected yet");
  assert.equal(odds.oddsSummary(null, true), "Not collected yet");
});

check("cost by hour: under the minimum of full days there is no curve and no hour, only since when", () => {
  const { data } = spot("collecting");
  for (const pair of data.pairs) {
    assert.deepEqual([pair.hours.length, pair.verdict], [0, null]);
    assert.equal(hoursModel.collectingText(pair, data.rules.minDays), "Collecting since 25 Dec: 3 of 14 days");
  }
  assert.equal(hoursModel.hoursSummary(data, false), "Collecting since 25 Dec: 3 of 14 days");
});

check("cost by hour: the verdict worked out again from the hours", () => {
  const { data } = spot("sample");
  let [named, silent, holes, young] = [0, 0, 0, 0];
  for (const pair of data.pairs) {
    if (pair.days < data.rules.minDays) {
      young++;
      assert.equal(pair.hours.length, 0);
      continue;
    }
    assert.deepEqual(pair.hours.map((row) => row.hour), Array.from({ length: 24 }, (_, hour) => hour));
    const read = pair.hours.filter((row) => row.bp !== null);
    for (const row of read) assert.ok(row.q1 <= row.bp && row.bp <= row.q3, "a median between its quartiles");
    if (read.length < 24) {
      holes++;
      assert.equal(pair.verdict, null);
      assert.match(hoursModel.verdictText(pair), /^No hour is named/);
      continue;
    }
    const verdict = pair.verdict;
    const costs = read.map((row) => row.bp);
    const gap = Math.max(...costs) - Math.min(...costs);
    const needed = Math.max(middle(read.map((row) => row.q3 - row.q1)) * Math.max(1, 6 / Math.sqrt(pair.days)), 0.5);
    near(gap, verdict.gapBp, 0.011, "gap");
    near(needed, verdict.neededBp, 0.03, "needed");
    assert.equal(verdict.clear, gap > needed);
    for (const hour of verdict.cheapestHours) assert.equal(pair.hours[hour].bp, Math.min(...costs));
    if (verdict.clear) {
      named++;
      assert.match(hoursModel.verdictText(pair), /orders cost least in the hour from \d\d:00 UTC/);
    } else {
      silent++;
      assert.match(hoursModel.verdictText(pair), /^No hour is clearly cheaper/);
      assert.doesNotMatch(hoursModel.verdictText(pair), /\d\d:00/);
    }
  }
  assert.ok(named && silent && holes && young, "the sample has each case");
  assert.equal(hoursModel.defaultPair(data, null).coin, data.pairs[0].coin);
  assert.equal(hoursModel.defaultPair(data, data.pairs[4].coin).coin, data.pairs[4].coin);
  assert.equal(hoursModel.isFlat(data.pairs[0].hours), false);
  assert.equal(hoursModel.isFlat(data.pairs[0].hours.map((row) => ({ ...row, bp: 2, q1: 2, q3: 2 }))), true);
});

check("odds: one value per hour, holes kept, the largest moves first, never an empty book", () => {
  const { data } = hip4("sample");
  for (const [key, hours] of [["24h", 24], ["7d", 168]]) {
    const window = data.windows[key];
    assert.equal(window.to - window.from, hours * HOUR);
    assert.ok(window.lines.length > 1 && window.lines.length <= 6);
    const moves = window.lines.map((line) => Math.abs(line.last - line.first));
    assert.deepEqual(moves, [...moves].sort((a, b) => b - a));
    for (const line of window.lines) {
      assert.equal(line.values.length, hours + 1);
      const read = line.values.filter((value) => value !== null);
      assert.deepEqual([read[0], read.at(-1)], [line.first, line.last]);
      assert.ok(read.every((value) => value > 0 && value < 1 && value !== 0.5));
    }
    assert.ok(window.lines.some((line) => line.values.includes(null)), "the sample has a hole");
    assert.equal(odds.emptyText(data, key), undefined);
    assert.equal(odds.endNames(window.lines).length, window.lines.length);
  }
  assert.match(odds.youngText(data, "24h"), /^The record is young: it starts on 20 Dec$/);
  assert.equal(odds.pointsText(0.31, 0.72), "+41.0 points");
  const twins = [{ name: "Other", side: null, title: "A" }, { name: "Other", side: null, title: "B" }];
  assert.deepEqual(odds.endNames(twins), ["Other · A", "Other · B"]);
});

check("odds: a young record says since when and how much it holds", () => {
  const { data } = hip4("collecting");
  assert.equal(odds.emptyText(data, "24h"), "Collecting since 29 Dec: 10 of 24 hours");
  assert.equal(odds.emptyText(data, "7d"), "Collecting since 29 Dec: 0 of 7 days");
  assert.equal(odds.emptyText({ ...data, since: null }, "24h"), "Nothing recorded yet");
});

console.log(failures.length === 0 ? "\nThe two hourly charts read their answers." : `\n${failures.length} failed`);
process.exit(failures.length === 0 ? 0 : 1);
