// Parses the answers the backend recorded (scripts/fixtures/perps/*.json: the overview, markets and series
// ones copied from the API repo's tests/fixtures/perps, the liquidations, funding, heat, history, open interest and positioning ones from the readings of 2026-12-08,
// the order flow ones from the answers the back built from the provider's recorded pages of 2026-12-06)
// with the front's own copy of the contract (src/services/perps/types.ts, liquidations-types.ts, funding-types.ts, funding-history-types.ts, oi-types.ts, positioning-types.ts and order-flow-types.ts and liquidity-types.ts), so a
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
const positioningTypes = await import(pathToFileURL(path.join(dir, "positioning-types.ts")).href);
const orderFlowTypes = await import(pathToFileURL(path.join(dir, "order-flow-types.ts")).href);
const liquidityTypes = await import(pathToFileURL(path.join(dir, "liquidity-types.ts")).href);
const heatModel = await import(pathToFileURL(path.resolve("src/components/sections/perpetuals/funding/heat-model.ts")).href);
const { parseLiquidity, parseLiquidityHistory, parseOverview, parseLiquidations, parseFunding, parseFundingHeat, parseFundingHistory, parseOi, parseOiHistory, parsePositioning, parsePositioningCoin, parsePositioningLeaderboard, parsePositioningHip3Leaderboard, parseOrderFlow, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);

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

// The Positioning tab: GET /perps/positioning, /coin, /leaderboard and /hip3-leaderboard (back branch feat/perps-positioning).
// The answers are the back's own services run over recordings; the README of the recording says which pieces are synthetic (the members'
// positions, the cohort columns of the 24 h file, the per-coin history), which the shapes do not care about.
const posRaw = fixture("positioning-168h-response-2026-12-08.json");
const posBlocks = Object.keys(positioningTypes.POSITIONING_BLOCK_SCHEMAS);
for (const name of posBlocks) {
  check(`positioning.${name} fits its schema`, () => positioningTypes.POSITIONING_BLOCK_SCHEMAS[name].parse(posRaw[name]));
}
check("positioning envelope", () => positioningTypes.positioningEnvelopeSchema.parse(posRaw));
check("parsePositioning keeps every block as the answer gave it", () => {
  const parsed = parsePositioning(posRaw);
  for (const name of posBlocks) {
    assert.notEqual(parsed[name].reasons[0], CONTRACT_MISMATCH, `${name} was replaced by a mismatch block`);
    assert.deepEqual(parsed[name].status, posRaw[name].status, `${name} status`);
  }
});
check("the first days after the deploy: the cohort is partial (warming), has no churn, and the history has no cohort column", () => {
  const parsed = parsePositioning(posRaw);
  assert.equal(parsed.cohort.status, "partial");
  assert.deepEqual(parsed.cohort.reasons, ["POSITIONING_COHORT_WARMING"]);
  assert.equal(parsed.cohort.data.churn, null);
  const series = parsed.history.data;
  assert.equal(series.times.length, 168);
  for (const key of ["cohortSize", "entered", "left"]) assert.ok(series[key].every((value) => value === null), key);
  assert.equal(parsed.coins.data.rows.length, 177);
  assert.equal(parsed.members.data.rows.length, 80);
});
check("every member carries what it holds: exposure by side, positions, account value and its three largest positions", () => {
  const parsed = parsePositioning(fixture("positioning-168h-response-2026-12-08.json"));
  for (const row of parsed.members.data.rows) {
    assert.ok(Math.abs(row.longNotional + row.shortNotional - row.grossNotional) < 1, `${row.address}: long + short is its gross`);
    assert.ok(Math.abs(row.longNotional - row.shortNotional - row.netNotional) < 1, `${row.address}: long - short is its net`);
    assert.ok(Number.isInteger(row.positions) && row.positions >= 0);
    assert.ok(row.accountValueUsd === null || typeof row.accountValueUsd === "number");
    assert.ok(row.topCoins.length <= 3 && row.topCoins.every((p) => typeof p.coin === "string" && (p.side === "long" || p.side === "short") && p.notional >= 0));
  }
});
check("a member whose account value is absent stays null, and a member that drifts turns the members block into unavailable", () => {
  const raw = JSON.parse(JSON.stringify(posRaw));
  raw.members.data.rows[0].accountValueUsd = null;
  assert.equal(parsePositioning(raw).members.data.rows[0].accountValueUsd, null);
  const drifted = JSON.parse(JSON.stringify(posRaw));
  delete drifted.members.data.rows[0].positions;
  const parsed = parsePositioning(drifted);
  assert.equal(parsed.members.status, "unavailable");
  assert.equal(parsed.members.data, null);
});
check("the synthetic-columns answer fills the churn and the cohort columns", () => {
  const parsed = parsePositioning(fixture("positioning-24h-cohort-columns-response-2026-12-08.json"));
  assert.equal(parsed.hours, 24);
  assert.equal(parsed.history.data.times.length, 24);
  assert.ok(parsed.cohort.data.churn !== null);
  assert.ok(parsed.history.data.cohortSize.every((value) => value !== null));
});
check("every history array of a window is as long as its axis", () => {
  for (const file of ["positioning-168h-response-2026-12-08.json", "positioning-24h-cohort-columns-response-2026-12-08.json"]) {
    const series = parsePositioning(fixture(file)).history.data;
    for (const key of ["longNotional", "shortNotional", "netNotional", "longShare", "tradersScanned", "cohortSize", "entered", "left"]) assert.equal(series[key].length, series.times.length, `${file} ${key}`);
  }
});
check("the members-missing answer has no members and a cohort that still holds its size", () => {
  const parsed = parsePositioning(fixture("positioning-members-missing-response-2026-12-08.json"));
  assert.equal(parsed.members.status, "unavailable");
  assert.equal(parsed.members.data, null);
  assert.deepEqual(parsed.members.reasons, ["POSITIONING_MEMBERS_NO_COPY"]);
  assert.equal(parsed.cohort.data.size, 80);
  assert.equal(parsed.cohort.data.onBothLists, null);
});
check("the table-unreadable answer has no history and keeps the book", () => {
  const parsed = parsePositioning(fixture("positioning-table-unreadable-response-2026-12-08.json"));
  assert.equal(parsed.history.status, "unavailable");
  assert.equal(parsed.history.data, null);
  assert.deepEqual(parsed.history.reasons, ["POSITIONING_HISTORY_NO_COPY"]);
  assert.equal(parsed.totals.status, "ok");
});
check("the loop-stopped answer is stale with its data, and its history lost its last hours", () => {
  const parsed = parsePositioning(fixture("positioning-stale-response-2026-12-08.json"));
  for (const name of ["totals", "coins", "members"]) {
    assert.equal(parsed[name].status, "stale", name);
    assert.notEqual(parsed[name].data, null, name);
  }
  assert.equal(parsed.history.status, "partial");
  const series = parsed.history.data;
  assert.deepEqual(series.longShare.slice(-3), [null, null, null]);
});
check("a positioning block that drifts becomes unavailable, the others stay", () => {
  const parsed = parsePositioning({ ...posRaw, totals: { ...posRaw.totals, data: { nonsense: true } } });
  assert.equal(parsed.totals.status, "unavailable");
  assert.equal(parsed.totals.data, null);
  assert.deepEqual(parsed.totals.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.coins.status, posRaw.coins.status);
});
for (const [name, file, status, reasons, hours, present] of [
  ["BTC", "positioning-coin-BTC-168h-response-2026-12-08.json", "partial", ["POSITIONING_HISTORY_GAPS"], 168, 161],
  ["the first hour only", "positioning-coin-BTC-first-hour-response-2026-12-08.json", "partial", ["POSITIONING_HISTORY_WARMING"], 168, 1],
]) {
  check(`positioning coin history, ${name}, fits its schema and keeps its series`, () => {
    const raw = fixture(file);
    positioningTypes.positioningCoinEnvelopeSchema.parse(raw);
    const parsed = parsePositioningCoin(raw);
    assert.equal(parsed.market, "BTC");
    assert.equal(parsed.hours, hours);
    assert.equal(parsed.series.status, status);
    assert.deepEqual(parsed.series.reasons, reasons);
    const series = parsed.series.data;
    for (const key of ["times", "longNotional", "shortNotional", "netNotional", "longShare", "longCount", "shortCount", "traderCount"]) assert.equal(series[key].length, hours, key);
    assert.equal(series.coverage.present, present);
    assert.equal(series.longShare.filter((value) => value !== null).length, present);
  });
}
for (const [name, file, market, reason] of [
  ["a coin with no stored hour", "positioning-coin-empty-response-2026-12-08.json", "BTC", "POSITIONING_HISTORY_WARMING"],
  ["a HIP-3 market", "positioning-coin-not-covered-response-2026-12-08.json", "xyz:SOXL", "POSITIONING_COIN_NOT_COVERED"],
]) {
  check(`positioning coin history of ${name} is unavailable with no data and a known reason`, () => {
    const parsed = parsePositioningCoin(fixture(file));
    assert.equal(parsed.market, market);
    assert.equal(parsed.series.status, "unavailable");
    assert.equal(parsed.series.data, null);
    assert.deepEqual(parsed.series.reasons, [reason]);
  });
}
check("a coin series that drifts becomes an unavailable block", () => {
  const raw = fixture("positioning-coin-BTC-168h-response-2026-12-08.json");
  const parsed = parsePositioningCoin({ ...raw, series: { ...raw.series, data: { nonsense: true } } });
  assert.equal(parsed.series.status, "unavailable");
  assert.deepEqual(parsed.series.reasons, [CONTRACT_MISMATCH]);
});
for (const [name, file, window, by] of [
  ["7 days by volume", "positioning-leaderboard-7d-volume-response-2026-12-08.json", "7d", "volume"],
  ["30 days by result", "positioning-leaderboard-30d-pnl-response-2026-12-08.json", "30d", "pnl"],
]) {
  check(`positioning ranking over ${name} fits its schema and keeps its 100 rows`, () => {
    const raw = fixture(file);
    positioningTypes.positioningLeaderboardEnvelopeSchema.parse(raw);
    const parsed = parsePositioningLeaderboard(raw);
    assert.equal(parsed.window, window);
    assert.equal(parsed.by, by);
    assert.notEqual(parsed.ranking.reasons[0], CONTRACT_MISMATCH);
    assert.equal(parsed.ranking.data.rows.length, 100);
    assert.deepEqual(parsed.ranking.data.rows.map((row) => row.rank), Array.from({ length: 100 }, (_, i) => i + 1));
    assert.ok(parsed.ranking.data.total >= 100);
  });
}
check("the HIP-3 ranking fits its schema and keeps its 50 rows", () => {
  const raw = fixture("positioning-hip3-leaderboard-response-2026-12-08.json");
  positioningTypes.positioningHip3EnvelopeSchema.parse(raw);
  const parsed = parsePositioningHip3Leaderboard(raw);
  assert.notEqual(parsed.ranking.reasons[0], CONTRACT_MISMATCH);
  assert.equal(parsed.ranking.data.rows.length, 50);
});
check("a ranking that drifts becomes an unavailable block", () => {
  const raw = fixture("positioning-leaderboard-7d-volume-response-2026-12-08.json");
  const parsed = parsePositioningLeaderboard({ ...raw, ranking: { ...raw.ranking, data: { nonsense: true } } });
  assert.equal(parsed.ranking.status, "unavailable");
  assert.deepEqual(parsed.ranking.reasons, [CONTRACT_MISMATCH]);
});

// The Order flow tab: GET /perps/order-flow (back branch feat/perps-order-flow), the three answers the back built from the provider's recorded pages.
const orderFlowFiles = [
  ["24h", "order-flow-24h-pnl-off-response-2026-12-06.json", "unavailable"],
  ["24h", "order-flow-24h-response-2026-12-06.json", "ok"],
  ["1h", "order-flow-1h-response-2026-12-06.json", "ok"],
];
const orderFlowBlocks = Object.keys(orderFlowTypes.ORDER_FLOW_BLOCK_SCHEMAS);
for (const [window, file, pnlStatus] of orderFlowFiles) {
  const raw = fixture(file);
  check(`order flow ${file} envelope fits its schema`, () => {
    orderFlowTypes.orderFlowEnvelopeSchema.parse(raw);
    assert.equal(raw.window, window);
  });
  for (const name of orderFlowBlocks) {
    check(`order flow ${file}, ${name} fits its schema`, () => orderFlowTypes.ORDER_FLOW_BLOCK_SCHEMAS[name].parse(raw[name]));
  }
  check(`parseOrderFlow keeps every block of ${file}`, () => {
    const parsed = parseOrderFlow(raw);
    for (const name of orderFlowBlocks) {
      assert.notEqual(parsed[name].reasons[0], CONTRACT_MISMATCH, `${name} was replaced by a mismatch block`);
      assert.equal(parsed[name].status, raw[name].status, `${name} status`);
    }
    assert.equal(parsed.window, window);
    assert.equal(parsed.pnl.status, pnlStatus);
  });
}
check("the daily result switched off is an unavailable block with its known reason and no data", () => {
  const parsed = parseOrderFlow(fixture("order-flow-24h-pnl-off-response-2026-12-06.json"));
  assert.equal(parsed.pnl.status, "unavailable");
  assert.equal(parsed.pnl.data, null);
  assert.deepEqual(parsed.pnl.reasons, ["ORDER_FLOW_PNL_OFF"]);
});
check("the recorded large trades say they are held in part, with the coverage of each class", () => {
  const parsed = parseOrderFlow(fixture("order-flow-24h-pnl-off-response-2026-12-06.json"));
  assert.equal(parsed.fills.status, "partial");
  assert.deepEqual(parsed.fills.reasons, ["ORDER_FLOW_FILLS_COVERAGE_PARTIAL"]);
  assert.equal(parsed.fills.data.coverage.complete, false);
  assert.deepEqual(parsed.fills.data.coverage.classes.map((entry) => entry.floorUsd), [100000, 500000, 1000000]);
});
check("the recorded running orders are estimates and none is exact", () => {
  const parsed = parseOrderFlow(fixture("order-flow-24h-pnl-off-response-2026-12-06.json"));
  assert.ok(parsed.running.data.orders.length > 0);
  assert.ok(parsed.running.data.orders.every((order) => order.basis === "estimate" && order.exact === false));
});
check("an order flow block that drifts becomes unavailable, the others stay", () => {
  const raw = fixture("order-flow-1h-response-2026-12-06.json");
  const parsed = parseOrderFlow({ ...raw, fills: { ...raw.fills, data: { nonsense: true } } });
  assert.equal(parsed.fills.status, "unavailable");
  assert.equal(parsed.fills.data, null);
  assert.deepEqual(parsed.fills.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.running.status, raw.running.status);
});

// Liquidity: the books are real (2026-12-07), the history is synthetic (the history table starts empty, so no real one exists yet).
for (const file of ["liquidity-top-depth50-response-2026-12-07.json", "liquidity-all-depth50-response-2026-12-07.json", "liquidity-rest-off-response-2026-12-07.json"]) {
  check(`${file} fits the liquidity contract and keeps every block`, () => {
    const raw = fixture(file);
    liquidityTypes.liquidityEnvelopeSchema.parse(raw);
    const parsed = parseLiquidity(raw);
    for (const name of ["rows", "groups", "cost"]) {
      assert.equal(parsed[name].status, raw[name].status, name);
      assert.notEqual(parsed[name].data, null, name);
    }
    assert.ok(parsed.rows.data.rows.length > 0 && parsed.rows.data.rows.length === parsed.rows.data.withRead);
  });
}
check("a liquidity depth keeps its bounds: an aggregated book has a lower bound and a larger upper one", () => {
  const rows = parseLiquidity(fixture("liquidity-top-depth50-response-2026-12-07.json")).rows.data.rows;
  const btc = rows.find((row) => row.id === "BTC");
  const side = btc.bands[50].bid;
  assert.notEqual(side.book, "default");
  assert.ok(side.upperUsd > side.usd);
  assert.ok(rows.some((row) => row.bands[10].bid.book === "default" && row.bands[10].bid.upperUsd === row.bands[10].bid.usd));
});
check("the groups sum the rows they cover and the cost lists a row per market", () => {
  const parsed = parseLiquidity(fixture("liquidity-all-depth50-response-2026-12-07.json"));
  const { total, byDex } = parsed.groups.data;
  assert.equal(total.key, "all");
  assert.equal(byDex.filter((group) => group.key !== "all").reduce((sum, group) => sum + group.markets, 0), total.markets);
  assert.equal(parsed.cost.data.rows.length, parsed.rows.data.markets);
  assert.ok(parsed.cost.data.rows.some((row) => row.costBps !== null));
  assert.ok(parsed.cost.data.rows.every((row) => row.costBps !== null || row.reason !== null));
});
check("the hourly pass being off says so and leaves the markets without a read out of the rows", () => {
  const parsed = parseLiquidity(fixture("liquidity-rest-off-response-2026-12-07.json"));
  assert.ok(parsed.rows.reasons.includes("LIQUIDITY_REST_OFF"));
  assert.ok(parsed.rows.data.markets > parsed.rows.data.withRead);
});
check("a liquidity block that drifts becomes unavailable, the others stay", () => {
  const raw = fixture("liquidity-top-depth50-response-2026-12-07.json");
  const parsed = parseLiquidity({ ...raw, groups: { ...raw.groups, data: { nonsense: true } } });
  assert.equal(parsed.groups.status, "unavailable");
  assert.equal(parsed.groups.data, null);
  assert.deepEqual(parsed.groups.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.rows.status, raw.rows.status);
});
check("the liquidity history keeps its parallel arrays the same length and its gaps", () => {
  const parsed = parseLiquidityHistory(fixture("liquidity-history-BTC-168h-response-2026-12-07.json"));
  assert.equal(parsed.series.status, "partial");
  const series = parsed.series.data;
  for (const key of ["midPx", "spreadBp", "bid10Usd", "ask10Usd", "bid50Usd", "ask50Usd", "bid100Usd", "ask100Usd", "slip10kBp", "slip100kBp", "slip1mBp"]) {
    assert.equal(series[key].length, series.times.length, key);
  }
  assert.equal(series.coverage.present + series.coverage.missingHours, series.coverage.hours);
  assert.ok(series.gaps.length > 0);
});
check("a market whose history is still being recorded has no series and says why", () => {
  const parsed = parseLiquidityHistory(fixture("liquidity-history-empty-response-2026-12-07.json"));
  assert.equal(parsed.series.status, "unavailable");
  assert.equal(parsed.series.data, null);
  assert.deepEqual(parsed.series.reasons, ["LIQUIDITY_HISTORY_WARMING"]);
});

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nperps contract: all checks passed");
