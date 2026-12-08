// Parses the answers the backend recorded (scripts/fixtures/perps/*.json: the overview, markets and series
// ones copied from the API repo's tests/fixtures/perps, the liquidations, funding, heat, history and open interest ones from the readings of 2026-12-08)
// with the front's own copy of the contract (src/services/perps/types.ts, liquidations-types.ts, funding-types.ts, funding-history-types.ts and oi-types.ts), so a
// drift between the two repos fails loudly.
// No test runner in the repo: run it with `pnpm run check:perps-contract` (Node 22 strips types).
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
    return next(specifier, context);
  }`;
register("data:text/javascript," + encodeURIComponent(hooks));

const dir = path.resolve("src/services/perps");
const types = await import(pathToFileURL(path.join(dir, "types.ts")).href);
const liquidationTypes = await import(pathToFileURL(path.join(dir, "liquidations-types.ts")).href);
const fundingTypes = await import(pathToFileURL(path.join(dir, "funding-types.ts")).href);
const historyTypes = await import(pathToFileURL(path.join(dir, "funding-history-types.ts")).href);
const oiTypes = await import(pathToFileURL(path.join(dir, "oi-types.ts")).href);
const heatModel = await import(pathToFileURL(path.resolve("src/components/sections/perpetuals/funding/heat-model.ts")).href);
const { parseOverview, parseLiquidations, parseFunding, parseFundingHeat, parseFundingHistory, parseOi, parseOiHistory, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);

const fixture = (name) => JSON.parse(readFileSync(path.resolve("scripts/fixtures/perps", name), "utf8")).data;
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

const overviewRaw = fixture("overview-response-2026-11-21.json");
const blockNames = Object.keys(types.OVERVIEW_BLOCK_SCHEMAS);
for (const name of blockNames) {
  check(`overview.${name} fits its schema`, () => types.OVERVIEW_BLOCK_SCHEMAS[name].parse(overviewRaw[name]));
}
check("overview envelope", () => types.overviewEnvelopeSchema.parse(overviewRaw));
check("parseOverview keeps every block available", () => {
  const parsed = parseOverview(overviewRaw);
  for (const name of blockNames) {
    assert.notEqual(parsed[name].reasons[0], CONTRACT_MISMATCH, `${name} was replaced by a mismatch block`);
    assert.deepEqual(parsed[name].status, overviewRaw[name].status, `${name} status`);
  }
});
check("a block that drifts becomes unavailable, the others stay", () => {
  const broken = { ...overviewRaw, funding: { ...overviewRaw.funding, data: { nonsense: true } } };
  const parsed = parseOverview(broken);
  assert.equal(parsed.funding.status, "unavailable");
  assert.equal(parsed.funding.data, null);
  assert.deepEqual(parsed.funding.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.moves.status, overviewRaw.moves.status);
});
check("markets answer fits its schema", () => types.marketsResponseSchema.parse(fixture("markets-response-2026-11-21.json")));
check("series answer fits its schema", () => types.perpsSeriesSchema.parse(fixture("series-response-2026-11-21.json")));
check("overview and markets come from the same snapshot", () => {
  assert.equal(overviewRaw.seq, fixture("markets-response-2026-11-21.json").seq);
});

const liquidationsRaw = fixture("liquidations-response-2026-12-08.json");
const liquidationBlocks = Object.keys(liquidationTypes.LIQUIDATIONS_BLOCK_SCHEMAS);
for (const name of liquidationBlocks) {
  check(`liquidations.${name} fits its schema`, () => liquidationTypes.LIQUIDATIONS_BLOCK_SCHEMAS[name].parse(liquidationsRaw[name]));
}
check("liquidations envelope", () => liquidationTypes.liquidationsEnvelopeSchema.parse(liquidationsRaw));
check("parseLiquidations keeps every block available", () => {
  const parsed = parseLiquidations(liquidationsRaw);
  for (const name of liquidationBlocks) {
    assert.notEqual(parsed[name].reasons[0], CONTRACT_MISMATCH, `${name} was replaced by a mismatch block`);
    assert.deepEqual(parsed[name].status, liquidationsRaw[name].status, `${name} status`);
  }
});
check("a liquidations block that drifts becomes unavailable, the others stay", () => {
  const broken = { ...liquidationsRaw, totals: { ...liquidationsRaw.totals, data: { nonsense: true } } };
  const parsed = parseLiquidations(broken);
  assert.equal(parsed.totals.status, "unavailable");
  assert.equal(parsed.totals.data, null);
  assert.deepEqual(parsed.totals.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.sides.status, liquidationsRaw.sides.status);
});
check("an unavailable liquidations block has no data and a reason", () => {
  const gap = { ...liquidationsRaw, totals: { ...liquidationsRaw.totals, status: "partial", reasons: ["READING_MARKETS_COUNT_NOT_AVAILABLE"] }, byMarket: { status: "unavailable", readAt: null, source: [], reasons: ["READING_NOT_AVAILABLE"], data: null } };
  const parsed = parseLiquidations(gap);
  assert.equal(parsed.byMarket.status, "unavailable");
  assert.equal(parsed.byMarket.data, null);
  assert.equal(parsed.totals.status, "partial");
});

const fundingRaw = fixture("funding-response-2026-12-08.json");
const fundingBlocks = Object.keys(fundingTypes.FUNDING_BLOCK_SCHEMAS);
for (const name of fundingBlocks) {
  check(`funding.${name} fits its schema`, () => fundingTypes.FUNDING_BLOCK_SCHEMAS[name].parse(fundingRaw[name]));
}
check("funding envelope", () => fundingTypes.fundingEnvelopeSchema.parse(fundingRaw));
check("parseFunding keeps every block available", () => {
  const parsed = parseFunding(fundingRaw);
  for (const name of fundingBlocks) {
    assert.notEqual(parsed[name].reasons[0], CONTRACT_MISMATCH, `${name} was replaced by a mismatch block`);
    assert.deepEqual(parsed[name].status, fundingRaw[name].status, `${name} status`);
  }
});
check("a funding block that drifts becomes unavailable, the others stay", () => {
  const broken = { ...fundingRaw, headline: { ...fundingRaw.headline, data: { nonsense: true } } };
  const parsed = parseFunding(broken);
  assert.equal(parsed.headline.status, "unavailable");
  assert.equal(parsed.headline.data, null);
  assert.deepEqual(parsed.headline.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.paid.status, fundingRaw.paid.status);
});
check("the funding answer before the history exists keeps its live blocks and has no history data", () => {
  const warming = fixture("funding-no-history-response-2026-12-08.json");
  const parsed = parseFunding(warming);
  for (const name of ["headline", "lists", "paid", "pairs", "cuts"]) assert.equal(parsed[name].status, "ok", name);
  for (const name of ["flips", "averages"]) {
    assert.equal(parsed[name].status, "unavailable", name);
    assert.equal(parsed[name].data, null, name);
    assert.notEqual(parsed[name].reasons[0], CONTRACT_MISMATCH, name);
  }
});

// The heat grid and the history of one market (back branch feat/perps-funding-history).
const heat14 = fixture("funding-heat-14d-response-2026-12-08.json");
const heat7 = fixture("funding-heat-7d-response-2026-12-08.json");
const heatEmpty = fixture("funding-heat-empty-response-2026-12-08.json");
check("heat 14 d envelope and grid fit their schemas", () => {
  historyTypes.fundingHeatEnvelopeSchema.parse(heat14);
  historyTypes.FUNDING_HEAT_BLOCK_SCHEMA.parse(heat14.grid);
});
check("parseFundingHeat keeps the grid of the 14 d and 7 d answers", () => {
  for (const raw of [heat14, heat7]) {
    const parsed = parseFundingHeat(raw);
    assert.notEqual(parsed.grid.reasons[0], CONTRACT_MISMATCH);
    assert.equal(parsed.grid.status, raw.grid.status);
    assert.equal(parsed.days, raw.days);
  }
});
check("the empty heat answer is unavailable with no data and a known reason", () => {
  const parsed = parseFundingHeat(heatEmpty);
  assert.equal(parsed.grid.status, "unavailable");
  assert.equal(parsed.grid.data, null);
  assert.deepEqual(parsed.grid.reasons, ["FUNDING_HISTORY_WARMING"]);
});
check("a heat grid that drifts becomes an unavailable block", () => {
  const parsed = parseFundingHeat({ ...heat14, grid: { ...heat14.grid, data: { nonsense: true } } });
  assert.equal(parsed.grid.status, "unavailable");
  assert.deepEqual(parsed.grid.reasons, [CONTRACT_MISMATCH]);
});
check("the rows of the 14 d grid run on one axis and hold 40 filled markets of 60", () => {
  const grid = heat14.grid.data;
  assert.equal(grid.markets.length, 60);
  for (const market of grid.markets) {
    assert.equal(market.rates.length, grid.times.length, market.id);
    assert.equal(market.paid.length, grid.times.length, market.id);
  }
  assert.equal(grid.markets.filter((market) => market.hours > 0).length, 40);
});
check("the page's own 7 d cut of the 14 d grid equals the back's 7 d answer, row by row", () => {
  const cut = heatModel.heatFigures(heat14.grid.data, 7);
  const back = heat7.grid.data;
  assert.deepEqual(cut.times, back.times);
  assert.equal(cut.rows.length, back.markets.length);
  cut.rows.forEach((row, i) => {
    const theirs = back.markets[i];
    assert.equal(row.id, theirs.id);
    assert.deepEqual(row.rates, theirs.rates, row.id);
    assert.equal(row.hours, theirs.hours, row.id);
    assert.equal(row.paidHours, theirs.paidHours, row.id);
    assert.equal(row.basis, theirs.basis, row.id);
    assert.ok(Math.abs(row.coverage - theirs.coverage) < 1e-9, row.id);
  });
});
for (const [name, file] of [["BTC", "funding-history-BTC-30d-response-2026-12-08.json"], ["xyz:SP500", "funding-history-xyz-SP500-30d-response-2026-12-08.json"]]) {
  const raw = fixture(file);
  check(`history of ${name} fits its schema and keeps its series`, () => {
    historyTypes.fundingHistoryEnvelopeSchema.parse(raw);
    const parsed = parseFundingHistory(raw);
    assert.notEqual(parsed.series.reasons[0], CONTRACT_MISMATCH);
    assert.equal(parsed.market, name);
    assert.equal(parsed.days, 30);
    const series = parsed.series.data;
    assert.equal(series.times.length, 720);
    assert.equal(series.rates.length, 720);
    assert.equal(series.paid.length, 720);
    assert.equal(series.coverage.present, 719);
  });
}
check("a history series that drifts becomes an unavailable block", () => {
  const raw = fixture("funding-history-BTC-30d-response-2026-12-08.json");
  const parsed = parseFundingHistory({ ...raw, series: { ...raw.series, data: { nonsense: true } } });
  assert.equal(parsed.series.status, "unavailable");
  assert.deepEqual(parsed.series.reasons, [CONTRACT_MISMATCH]);
});

// The Open interest tab: GET /perps/oi and GET /perps/oi/history (back branch feat/perps-oi).
const oiRaw = fixture("oi-response-2026-12-08.json");
const oiEmpty = fixture("oi-empty-table-response-2026-12-08.json");
const oiBlocks = Object.keys(oiTypes.OI_BLOCK_SCHEMAS);
for (const name of oiBlocks) {
  check(`oi.${name} fits its schema`, () => oiTypes.OI_BLOCK_SCHEMAS[name].parse(oiRaw[name]));
}
check("oi envelope", () => oiTypes.oiEnvelopeSchema.parse(oiRaw));
check("parseOi keeps every block as the answer gave it", () => {
  const parsed = parseOi(oiRaw);
  for (const name of oiBlocks) {
    assert.notEqual(parsed[name].reasons[0], CONTRACT_MISMATCH, `${name} was replaced by a mismatch block`);
    assert.deepEqual(parsed[name].status, oiRaw[name].status, `${name} status`);
  }
});
check("the limits block is unavailable with no data and a known reason", () => {
  const parsed = parseOi(oiRaw);
  assert.equal(parsed.limits.status, "unavailable");
  assert.equal(parsed.limits.data, null);
  assert.deepEqual(parsed.limits.reasons, ["OI_LIMITS_NOT_READ"]);
});
check("an oi block that drifts becomes unavailable, the others stay", () => {
  const parsed = parseOi({ ...oiRaw, ribbon: { ...oiRaw.ribbon, data: { nonsense: true } } });
  assert.equal(parsed.ribbon.status, "unavailable");
  assert.equal(parsed.ribbon.data, null);
  assert.deepEqual(parsed.ribbon.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.byDex.status, oiRaw.byDex.status);
});
check("the 365 markets of the list carry a change for 40 of them only, the others null and never 0", () => {
  const rows = parseOi(oiRaw).markets.data.rows;
  assert.equal(rows.length, 365);
  assert.equal(rows.filter((row) => row.chg24h !== null).length, 40);
  assert.equal(rows.filter((row) => row.chg24h === null && (row.chg1h !== null || row.chg7d !== null)).length, 0);
  assert.equal(rows.filter((row) => row.chg24h === 0).length, 0);
  assert.equal(parseOi(oiRaw).ribbon.data.all.change24h.markets, 40);
});
check("the empty-table answer keeps the live figures and has no change", () => {
  const parsed = parseOi(oiEmpty);
  assert.equal(parsed.ribbon.status, "partial");
  assert.deepEqual(parsed.ribbon.reasons, ["OI_SAMPLES_WARMING"]);
  assert.equal(parsed.ribbon.data.all.change24h.value, null);
  assert.equal(parsed.ribbon.data.all.change24h.markets, 0);
  assert.equal(parsed.movers.status, "unavailable");
  assert.equal(parsed.movers.data, null);
  assert.equal(parsed.markets.data.rows.length, 365);
  assert.equal(parsed.markets.data.rows.filter((row) => row.chg1h !== null || row.chg24h !== null || row.chg7d !== null).length, 0);
  for (const name of ["byDex", "byCategory", "concentration", "atCap"]) assert.equal(parsed[name].status, "ok", name);
  assert.equal(parsed.windows["24h"].fromHourMs, null);
});
for (const [name, file, scope, market, hours, length] of [
  ["all", "oi-history-all-168h-response-2026-12-08.json", "all", null, 168, 168],
  ["native", "oi-history-native-168h-response-2026-12-08.json", "native", null, 168, 168],
  ["hip3", "oi-history-hip3-168h-response-2026-12-08.json", "hip3", null, 168, 168],
  ["BTC", "oi-history-BTC-168h-response-2026-12-08.json", null, "BTC", 168, 168],
  ["xyz:SP500", "oi-history-xyz-SP500-720h-response-2026-12-08.json", null, "xyz:SP500", 720, 720],
]) {
  const raw = fixture(file);
  check(`oi history of ${name} (${hours} h) fits its schema and keeps its series`, () => {
    oiTypes.oiHistoryEnvelopeSchema.parse(raw);
    const parsed = parseOiHistory(raw);
    assert.notEqual(parsed.series.reasons[0], CONTRACT_MISMATCH);
    assert.equal(parsed.scope, scope);
    assert.equal(parsed.market, market);
    assert.equal(parsed.hours, hours);
    const series = parsed.series.data;
    for (const key of ["times", "oiUsd", "volumeUsd"]) assert.equal(series[key].length, length, key);
    assert.equal(series.coverage.present, length);
    if (scope) {
      assert.equal(series.oiUnits, null);
      assert.equal(series.markets.length, length);
    } else {
      assert.equal(series.markets, null);
      assert.equal(series.oiUnits.length, length);
    }
  });
}
check("a group history sums the 40 markets with history, not the 365 of the ribbon", () => {
  const series = parseOiHistory(fixture("oi-history-all-168h-response-2026-12-08.json")).series.data;
  assert.deepEqual([...new Set(series.markets)], [40]);
  assert.equal(parseOi(oiRaw).ribbon.data.all.withOi, 365);
});
check("the empty-table history is unavailable with no data and a known reason", () => {
  const parsed = parseOiHistory(fixture("oi-history-empty-response-2026-12-08.json"));
  assert.equal(parsed.series.status, "unavailable");
  assert.equal(parsed.series.data, null);
  assert.deepEqual(parsed.series.reasons, ["OI_HISTORY_WARMING"]);
});
check("an oi history series that drifts becomes an unavailable block", () => {
  const raw = fixture("oi-history-BTC-168h-response-2026-12-08.json");
  const parsed = parseOiHistory({ ...raw, series: { ...raw.series, data: { nonsense: true } } });
  assert.equal(parsed.series.status, "unavailable");
  assert.deepEqual(parsed.series.reasons, [CONTRACT_MISMATCH]);
});

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nperps contract: all checks passed");
