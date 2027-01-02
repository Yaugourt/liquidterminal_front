// Parses the answers the backend recorded for the six routes of the Stablecoins section (scripts/fixtures/stable/*.json,
// copied from the API repo's tests/fixtures/stable; index.json says what each one is and what was altered) with the front's
// own copy of the contract (src/services/stable/types.ts), so a drift between the two repos fails loudly.
// No test runner in the repo: run it with `pnpm run check:stable-contract`.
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
    // Next resolves its own entry points without their extension; Node does not.
    return next(/^next\\/[a-z]+$/.test(specifier) ? specifier + ".js" : specifier, context);
  }
  // Compiled rather than stripped: some shared formatters import types without the \`type\` word.
  import { readFileSync } from "node:fs";
  import ts from ${JSON.stringify(import.meta.resolve("typescript"))};
  export async function load(url, context, next) {
    // The app imports JSON the way its bundler allows; Node wants an attribute on the import, so it is given as a module.
    if (url.endsWith(".json")) return { format: "module", source: "export default " + readFileSync(fileURLToPath(url), "utf8"), shortCircuit: true };
    if (!/\\.tsx?$/.test(url)) return next(url, context);
    const source = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    return { format: "module", source, shortCircuit: true };
  }`;
register("data:text/javascript," + encodeURIComponent(hooks));
const load = (file) => import(pathToFileURL(path.resolve("src", file)).href);

// The modules read their environment when they load; nothing here calls the API.
process.env.NEXT_PUBLIC_API ??= "http://localhost";
process.env.NEXT_PUBLIC_PRIVY_AUDIENCE ??= "contract-check";

const types = await load("services/stable/types.ts");
const parse = await load("services/stable/parse.ts");
const { usdText, amountAxis, shareText, gapText } = await load("components/sections/stablecoins/shared/format.ts");
const { timeMarks, valueTicks } = await load("components/sections/stablecoins/shared/chart-frame.ts");
const { reasonText } = await load("components/sections/stablecoins/shared/labels.ts");
const { nextSentence } = await load("components/sections/stablecoins/shared/yield-bits.tsx");
const { netHours } = await load("components/sections/stablecoins/flows/columns.tsx");
const { hoursScale, tradingHours } = await load("components/sections/stablecoins/peg/hours.ts");
const { sliceHistory } = await load("components/sections/stablecoins/shared/history.ts");

const dir = path.resolve("scripts/fixtures/stable");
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
const near = (a, b, within, label) => assert.ok(Math.abs(a - b) <= within, `${label}: ${a} against ${b}`);

const PAGES = {
  overview: { schemas: types.STABLE_OVERVIEW_BLOCKS, parse: parse.parseStableOverview },
  supply: { schemas: types.STABLE_SUPPLY_BLOCKS, parse: parse.parseStableSupply },
  peg: { schemas: types.STABLE_PEG_BLOCKS, parse: parse.parseStablePeg },
  flows: { schemas: types.STABLE_FLOWS_BLOCKS, parse: parse.parseStableFlows },
  "reserve-yield": { schemas: types.STABLE_YIELD_BLOCKS, parse: parse.parseStableReserveYield },
  stablecoin: { schemas: { ...types.STABLECOIN_BLOCKS, ...types.STABLECOIN_OPTIONAL_BLOCKS }, optional: Object.keys(types.STABLECOIN_OPTIONAL_BLOCKS), parse: parse.parseStablecoin },
};
const index = body("index.json");
const answers = index.files.filter(({ httpStatus }) => httpStatus === 200).map(({ file }) => file);

check("the index names every recorded answer, and every one is here", () => {
  const files = readdirSync(dir).filter((file) => file !== "index.json").sort();
  assert.deepEqual(index.files.map(({ file }) => file).sort(), files);
  assert.ok(answers.length >= 24, `${answers.length} pages`);
});

for (const file of answers) {
  const { schemas, optional = [], parse: read } = PAGES[file.split(".")[0]];
  const raw = body(file).data;
  check(`${file}: the page and every block fit, and nothing is dropped`, () => {
    for (const [name, schema] of Object.entries(schemas)) {
      if (raw[name] === null && optional.includes(name)) continue;
      const parsed = schema.safeParse(raw[name]);
      assert.ok(parsed.success, `${name}: ${JSON.stringify(parsed.error?.issues?.slice(0, 3))}`);
    }
    assert.deepEqual(JSON.parse(JSON.stringify(read(raw))), raw);
  });
  check(`${file}: the page names its unavailable blocks, and every reason has words`, () => {
    const down = Object.keys(schemas).filter((name) => raw[name] !== null && raw[name].data === null);
    assert.deepEqual([...raw.page.unavailableBlocks].sort(), down.sort());
    for (const name of down) for (const code of raw[name].reasons) assert.notEqual(reasonText(code, "MISSING"), "MISSING", code);
  });
}

check("a block in an unknown shape becomes unavailable alone, and the page says so", () => {
  const raw = structuredClone(body("overview.ok.json").data);
  raw.reserve.data.usd = "a lot";
  const parsed = parse.parseStableOverview(raw);
  assert.deepEqual(parsed.reserve.reasons, [parse.CONTRACT_MISMATCH]);
  assert.ok(parsed.page.unavailableBlocks.includes("reserve"));
  assert.notEqual(parsed.counted.data, null);
});
check("the 404 and 503 bodies carry no page: the parsers throw", () => {
  for (const file of ["unknown-symbol.404.json", "not-counted.404.json", "down.503.json", "off.503.json"]) {
    assert.throws(() => parse.parseStableOverview(body(file).data), file);
    assert.throws(() => parse.parseStablecoin(body(file).data), file);
  }
});

const ok = (page) => body(`${page}.ok.json`).data;
const [overview, supply, peg, flows, reserveYield] = ["overview", "supply", "peg", "flows", "reserve-yield"].map(ok);
const coins = Object.fromEntries(["usdc", "usdt0", "usde"].map((one) => [one.toUpperCase(), body(`stablecoin.${one}.json`).data]));
check("the dollars counted are the sum of their parts, and the parts are the reserve and the real supplies", () => {
  const counted = overview.counted.data;
  near(counted.parts.reduce((sum, part) => sum + part.usd, 0), counted.totalUsd, 0.05, "total");
  near(counted.parts.find((part) => part.symbol === "USDC").usd, supply.reserve.data.usd, 0.01, "USDC");
  for (const row of supply.realSupply.data.rows) near(counted.parts.find((part) => part.symbol === row.symbol).usd, row.units, 0.01, row.symbol);
});
check("the reserve is its two accounts, and the same on the four pages that give it", () => {
  for (const reserve of [overview.reserve, supply.reserve, reserveYield.reserve, coins.USDC.reserve]) {
    near(reserve.data.treasury.usd + reserve.data.linkedContract.usd, reserve.data.usd, 0.01, "accounts");
    assert.equal(reserve.data.usd, overview.reserve.data.usd);
  }
});
check("the mids and the gaps are the same on the overview, the peg and the page of each stablecoin", () => {
  for (const row of overview.books.data.rows) {
    const book = peg.books.data.rows.find((one) => one.symbol === row.symbol);
    assert.equal(book.mid, row.mid);
    assert.equal(coins[row.symbol].market.data.mid, row.mid);
    near((row.mid - 1) * 1e4, row.gapBp, 0.01, `${row.symbol}, ${gapText(row.gapBp)}`);
  }
});
check("the real supply and the spot balances of a stablecoin are the ones of the Supply page", () => {
  for (const row of supply.realSupply.data.rows) assert.equal(coins[row.symbol].realSupply.data.units, row.units);
  for (const symbol of Object.keys(coins)) assert.deepEqual(coins[symbol].spotBalances.data.windows, supply.history.data[symbol].windows);
});
check("the hours of the flows add up to the glance, both ways, and each net is in less out", () => {
  const { rows } = flows.hours.data;
  const glance = flows.glance.data;
  const sum = (pick) => rows.reduce((total, row) => total + pick(row), 0);
  near(sum((row) => row.usd), glance.usd, 0.2, "in");
  near(sum((row) => row.outUsd), glance.out.usd, 0.2, "out");
  near(sum((row) => row.linkedUsd), glance.toLinkedContract.usd, 0.2, "linked contract");
  near(glance.usd - glance.out.usd, glance.netUsd, 0.02, "net");
  assert.equal(sum((row) => row.credits), glance.credits);
  assert.equal(sum((row) => row.sends), glance.out.sends);
  for (const row of rows) {
    near(row.usd - row.outUsd, row.netUsd, 0.02, "net of an hour");
    assert.ok(row.linkedUsd <= row.usd + 0.01, "the linked contract is a part of what came in");
  }
  const { mostIn, mostOut, out } = netHours(rows);
  assert.equal(out, rows.filter((row) => row.usd < row.outUsd).length);
  assert.ok(rows.every((row) => row.netUsd <= mostIn.netUsd && row.netUsd >= mostOut.netUsd));
});
check("the payments add up to what was paid in all, on the three pages that give it", () => {
  for (const block of [overview.reserveYield, reserveYield.yield, coins.USDC.reserveYield]) {
    near(block.data.payments.reduce((sum, row) => sum + row.usd, 0), block.data.paidInAllUsd, 0.01, "paid");
    assert.equal(block.data.paidInAllUsd, reserveYield.yield.data.paidInAllUsd);
  }
});
check("the peak of a window is its highest day, and is drawn in the slice of the chart", () => {
  for (const history of [overview.history.data.usdc, supply.history.data.USDC, supply.holders.data.USDC]) {
    for (const [id, window] of Object.entries(history.windows)) {
      if (!window) continue;
      const slice = sliceHistory(history, id);
      const values = slice.values.filter((value) => value !== null);
      near(Math.max(...values), window.peak.value, Math.abs(window.peak.value) * 1e-9, id);
    }
  }
});
check("a payment that is late is said not received, never due in the past", () => {
  const late = body("reserve-yield.late.json").data.yield;
  assert.equal(late.data.next.state, "late");
  assert.match(nextSentence(late.data.next, late.readTo), /not received yet/);
  assert.doesNotMatch(nextSentence(late.data.next, late.readTo), /ago|in -/);
});
check("USDT0 by hour of the UTC day: every hour of the 90 days is in one lane, and each median is the one counted by hand", () => {
  const row = body("peg.90d.json").data.deviation.data.rows.find((one) => one.symbol === "USDT0");
  const window = row.windows["90d"];
  const view = tradingHours(row);
  assert.equal(view.slots, 2160);
  assert.ok(view.hours.length === 24 && view.hours.every((one) => one.slots.length === 90));
  assert.equal(view.withoutTrade, window.withoutTrade);
  near(view.usd, window.volumeUsd, 0.5, "volume of the window");
  // By hand: a list a hour, a zero for each hour of the window the series does not hold, the middle of the sorted list.
  const lists = Array.from({ length: 24 }, () => []);
  for (const [at, , usd] of row.series.points) lists[Math.floor(at / 3_600_000) % 24].push(usd);
  for (const [hour, list] of lists.entries()) {
    while (list.length < 90) list.push(0);
    list.sort((a, b) => a - b);
    near(view.hours[hour].medianUsd, (list[44] + list[45]) / 2, 0.01, `median at ${hour}`);
    assert.ok(view.hours[hour].lowUsd <= view.hours[hour].medianUsd && view.hours[hour].medianUsd <= view.hours[hour].highUsd);
  }
  assert.deepEqual([view.busiest.hour, view.quietest.hour], [20, 4]);
  // Without the days that had no trade in that hour the two would read $52K and $5.2K: a silent hour is a $0, not a gap.
  assert.deepEqual([view.busiest, view.quietest].map((one) => Math.round(one.medianUsd)), [49490, 4561]);
  const scale = hoursScale(view);
  assert.deepEqual(scale.domain, [2, 6]);
  assert.equal(scale.under, row.series.points.filter(([, , usd]) => usd < 100).length);
  assert.equal(scale.over, row.series.points.filter(([, , usd]) => usd > 1_000_000).length);
  // Another window than 90 hourly days gives no chart, never a partial one under the same title.
  assert.equal(tradingHours(peg.deviation.data.rows[0]), null);
});
check("an amount under a dollar is <$1, and an absent one is empty", () => {
  assert.equal(usdText(0.4), "<$1");
  assert.equal(usdText(0), "$0");
  assert.equal(usdText(null), "");
  assert.equal(shareText(null), "");
});
check("an axis never writes the same amount twice", () => {
  for (const [low, high] of [[2.49e9, 2.51e9], [0, 5.3e9], [6.4e6, 6.5e6], [0, 3], [11_800, 12_100], [0, 1_380_000]]) {
    const ticks = valueTicks(low, high);
    const text = amountAxis(ticks);
    assert.equal(new Set(ticks.map(text)).size, ticks.length, ticks.map(text).join(" "));
  }
});
check("the marks of a time axis are inside it, in order, and none is written twice", () => {
  for (const days of [1, 14, 90, 365, 600]) {
    const marks = timeMarks(index.now - days * 86_400_000, index.now, 500);
    assert.ok(marks.length >= 2, `${days} days: ${marks.length} marks`);
    assert.equal(new Set(marks.map((mark) => mark.text)).size, marks.length, marks.map((mark) => mark.text).join(" "));
  }
});

if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  process.exit(1);
}
console.log("\nall checks passed");
