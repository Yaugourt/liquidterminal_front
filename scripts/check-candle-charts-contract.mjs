// Parses the answers of the three charts drawn from candles, off by default (GET /hip3/off-hours,
// /hip3/new-market-volume and /spot/perp-gap), with the front's own copy of their contracts, and works their figures out a
// second time from the rows. The `*.off.json` files are what the service answers with the switch off. The `*.sample.json`
// files are SAMPLE DATA: invented figures in the shape of the answer, for this check and local screenshots, never shown as
// real. No test runner in the repo: run it with `pnpm run check:candle-charts-contract`.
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

const { offHoursSchema } = await load("services/hip3/off-hours.ts");
const { newMarketVolumeSchema } = await load("services/hip3/new-market-volume.ts");
const { perpGapSchema } = await load("services/spot/perp-gap.ts");
const hip3 = await load("components/sections/hip3/overview/candles/model.ts");
const spot = await load("components/sections/spot/overview/candles/model.ts");
const { orMissing } = await load("services/api/optional-route.ts");

const DAY = 86_400_000;
const body = (file) => JSON.parse(readFileSync(path.resolve("scripts/fixtures/candle-charts", file), "utf8"));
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
/** The middle value found by taking the two ends away in turn: not the way the page does it. */
const middle = (values) => {
  const left = [...values];
  while (left.length > 2) {
    left.splice(left.indexOf(Math.max(...left)), 1);
    left.splice(left.indexOf(Math.min(...left)), 1);
  }
  return left.reduce((a, b) => a + b, 0) / left.length;
};

const SCHEMAS = { "hip3-off-hours": offHoursSchema, "hip3-new-market-volume": newMarketVolumeSchema, "spot-perp-gap": perpGapSchema };

check("a sample says it is one", () => {
  for (const name of Object.keys(SCHEMAS)) for (const kind of ["sample", "few.sample"]) assert.match(body(`${name}.${kind}.json`).comment, /^SAMPLE DATA/);
});

check("switched off: no figure, and words for it", () => {
  const empty = { ...hip3.CANDLE_EMPTY, ...spot.PERP_GAP_EMPTY };
  for (const [name, schema] of Object.entries(SCHEMAS)) {
    const { block } = schema.parse(body(`${name}.off.json`).data);
    assert.equal(block.data, null);
    assert.equal(block.status, "unavailable");
    assert.ok(block.reasons[0].endsWith("_OFF"), block.reasons[0]);
    assert.equal(empty[block.reasons[0]], "Not collected yet");
  }
});

const days = offHoursSchema.parse(body("hip3-off-hours.sample.json").data).block.data.days;
check("closed hours: the shares from the days", () => {
  const summary = hip3.offHoursSummary(days);
  let [all, closed, openAll, openClosed, shut, open] = [0, 0, 0, 0, 0, 0];
  for (const day of days) {
    const weekday = new Date(`${day.day}T12:00:00Z`).getUTCDay();
    const isShut = day.kind === "weekend" || day.kind === "holiday";
    if (weekday === 0 || weekday === 6) assert.equal(day.kind, "weekend", day.day);
    if (isShut) assert.equal(day.closedUsd, day.volumeUsd, `${day.day}: a shut day is closed whole`);
    assert.ok(day.closedUsd <= day.volumeUsd, day.day);
    all += day.volumeUsd;
    closed += day.closedUsd;
    if (isShut) shut += day.volumeUsd;
    else [openAll, openClosed, open] = [openAll + day.volumeUsd, openClosed + day.closedUsd, open + 1];
  }
  near(summary.share, closed / all, 1e-12, "share");
  near(summary.tradingShare, openClosed / openAll, 1e-12, "share on trading days");
  near(summary.closedDaysShare, shut / all, 1e-12, "share of weekends and holidays");
  assert.equal(summary.days, days.length);
  assert.equal(summary.tradingDays, open);
});
check("closed hours: under a week of days, no figure", () => {
  const few = offHoursSchema.parse(body("hip3-off-hours.few.sample.json").data).block.data.days;
  assert.ok(few.length < hip3.OFF_HOURS_MIN_DAYS);
  assert.equal(hip3.offHoursSummary(few), null);
});

const young = newMarketVolumeSchema.parse(body("hip3-new-market-volume.sample.json").data).block.data;
check("after listing: the middle market of each day against its own day 1", () => {
  const kept = hip3.keptFigures(young.markets);
  assert.deepEqual(kept.map((entry) => entry.age), [7, 30, 90]);
  for (const entry of kept) {
    const ratios = [];
    for (const market of young.markets) {
      const later = market[`d${entry.age}`];
      if (market.d1 > 0 && later !== null) ratios.push(later / market.d1);
    }
    assert.equal(entry.markets, ratios.length);
    near(entry.median, middle(ratios), 1e-9, `day ${entry.age}`);
    assert.equal(entry.lower, ratios.length - ratios.filter((ratio) => ratio >= 1).length);
  }
  assert.equal(hip3.headlineKept(kept).age, 30);
});
check("after listing: no day is given before it is over, and the counts add up", () => {
  const read = newMarketVolumeSchema.parse(body("hip3-new-market-volume.sample.json").data).block.readAt;
  let values = 0;
  for (const market of young.markets) {
    for (const age of hip3.AGES) {
      if (market[`d${age}`] === null) continue;
      values += 1;
      assert.ok(Date.parse(market.listed) + (age + 1) * DAY <= read, `${market.id} day ${age}`);
    }
  }
  assert.equal(young.fromTable + young.fromCandles, values);
});
check("after listing: under five markets, no figure", () => {
  const few = newMarketVolumeSchema.parse(body("hip3-new-market-volume.few.sample.json").data).block.data;
  assert.equal(hip3.headlineKept(hip3.keptFigures(few.markets)), null);
});

const pairs = perpGapSchema.parse(body("spot-perp-gap.sample.json").data).block.data.pairs;
check("spot against perp: basis points from the two closes, only the hours that have both", () => {
  for (const pair of pairs) {
    const hours = spot.gapHours(pair);
    const both = pair.spot.filter((value, i) => value !== null && pair.perp[i] !== null).length;
    assert.equal(hours.length, both);
    for (const hour of hours) near(hour.bp, ((hour.spot - hour.perp) / hour.perp) * 10_000, 1e-6, pair.id);
    const summary = spot.gapSummary(hours);
    const values = hours.map((hour) => hour.bp);
    near(summary.median, middle(values), 1e-9, `${pair.id} median`);
    assert.equal(summary.min, Math.min(...values));
    assert.equal(summary.max, Math.max(...values));
    assert.equal(summary.latest.at, Math.max(...hours.map((hour) => hour.at)));
  }
});
check("spot against perp: the wild hour of the sample is held at the edge, few others are", () => {
  for (const pair of pairs) {
    const hours = spot.gapHours(pair);
    const { low, high } = spot.gapBounds(hours);
    const held = hours.filter((hour) => hour.bp < low || hour.bp > high);
    assert.ok(held.length <= Math.ceil(hours.length * 0.04), `${pair.id}: ${held.length}`);
    if (pair.id === "BTC") assert.ok(held.some((hour) => hour.bp < -40), "the sample has an hour past the scale");
  }
  assert.equal(spot.bpFigure(-4.54), "-4.5 bp");
  assert.equal(spot.bpFigure(2.21), "+2.2 bp");
  assert.equal(spot.bpFigure(-0.01), "0.0 bp");
});
check("spot against perp: under a day of hours, no figure", () => {
  for (const pair of perpGapSchema.parse(body("spot-perp-gap.few.sample.json").data).block.data.pairs) assert.equal(spot.gapSummary(spot.gapHours(pair)), null);
});

// An older back answers 404 on a route it does not have: the page then draws no panel. Any other failure stays one.
const refusal = (status) => Object.assign(new Error("refused"), { response: { status } });
const older = await orMissing(async () => Promise.reject(refusal(404)), { block: null });
const failed = await orMissing(async () => Promise.reject(refusal(503)), { block: null }).then(() => "answered", () => "thrown");
check("an older back without the route is not a failure", () => {
  assert.deepEqual(older, { block: null });
  assert.equal(failed, "thrown");
});

if (failures.length > 0) {
  console.log(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nThe three contracts hold.");
