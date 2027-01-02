// Parses the answers the backend recorded (scripts/fixtures/perps/*.json: the overview, markets and series
// ones copied from the API repo's tests/fixtures/perps, the liquidations, funding, heat, history, open interest and positioning ones from the readings of 2026-12-08,
// the order flow ones from the answers the back built from the provider's recorded pages of 2026-12-06)
// with the front's own copy of the contract (src/services/perps/types.ts, market-types.ts, liquidations-types.ts, funding-types.ts, funding-history-types.ts, oi-types.ts, positioning-types.ts and order-flow-types.ts and liquidity-types.ts), so a
// drift between the two repos fails loudly.
// The hourly volumes (`vUsdK`) of the series answer are SYNTHETIC (made by the API repo's
// tests/fixtures/perps/series-inputs.ts): no recorded volume exists, they describe no real market.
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
const marketTypes = await import(pathToFileURL(path.join(dir, "market-types.ts")).href);
const heatModel = await import(pathToFileURL(path.resolve("src/components/sections/perpetuals/funding/heat-model.ts")).href);
const { parseLiquidity, parseLiquidityHistory, parseOverview, parseLiquidations, parseFunding, parseFundingHeat, parseFundingHistory, parseOi, parseOiHistory, parsePositioning, parsePositioningCoin, parsePositioningLeaderboard, parsePositioningHip3Leaderboard, parseOrderFlow, parseMarket, parsePriceHistory, parseMarketLiquidations, parseLiquidityMarket, parsePositioningMarket, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);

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
const { hourMarkets, hoursOfMarket, HOURS_NEAR, nearText } = await import(pathToFileURL(path.resolve("src/components/sections/perpetuals/overview/hours.ts")).href);
const series = () => types.perpsSeriesSchema.parse(fixture("series-response-2026-11-21.json"));
// In the fixture BTC has a hole of two hours (indexes 40 and 41) and one synthetic spike.
check("hours of activity: BTC first, its medians recomputed another way, the two missing hours not zeros", () => {
  const data = series();
  assert.equal(hourMarkets(data)[0], "BTC");
  const { t0, vUsdK } = data.price.BTC;
  assert.deepEqual([vUsdK[40], vUsdK[41]], [null, null]);
  const hours = hoursOfMarket(data, "BTC");
  assert.equal(hours.present, 166);
  for (const lane of hours.lanes) {
    const own = vUsdK.filter((value, i) => value !== null && new Date(t0 + i * 3_600_000).getUTCHours() === lane.hour).sort((a, b) => a - b);
    assert.equal(lane.values.length, own.length);
    const half = own.length >> 1;
    assert.equal(lane.median, (own.length % 2 ? own[half] : (own[half - 1] + own[half]) / 2) * 1000, `hour ${lane.hour}`);
  }
  assert.equal(hours.lanes.filter((lane) => lane.values.length === 6).length, 2);
  assert.ok(hours.above > 0, "the synthetic spike is past the scale");
  const near = hours.lanes.filter((lane) => lane !== hours.busiest && lane.median >= (1 - HOURS_NEAR) * hours.busiest.median);
  assert.deepEqual(hours.near, near, "the hours close to the first one, in the order of the day");
  assert.match(nearText(hours), near.length === 0 ? /^No other hour/ : /within 10% of the highest\.$/);
});
check("a series with no volume (older back, older copy) parses and gives no market", () => {
  const raw = fixture("series-response-2026-11-21.json");
  for (const line of Object.values(raw.price)) delete line.vUsdK;
  assert.deepEqual(hourMarkets(types.perpsSeriesSchema.parse(raw)), []);
});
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
// The `split` block of the fixtures is derived: units at both ends and the price then from the recorded history
// answers, the price now from their last closed hour.
check("the split adds up to the change in dollars, recomputed from the recorded histories", () => {
  const answer = parseOi(oiRaw);
  const rows = answer.markets.data.rows;
  const files = { BTC: "oi-history-BTC-168h-response-2026-12-08.json", "xyz:SP500": "oi-history-xyz-SP500-720h-response-2026-12-08.json" };
  for (const span of ["1h", "24h", "7d"]) {
    const split = answer.split.data[span];
    assert.equal(split.compared + split.leftOut, rows.length);
    assert.equal(split.rows.length, split.compared);
    for (const row of split.rows) {
      const series = fixture(files[row.id]).series.data;
      const then = series.oiUsd[series.times.indexOf(answer.windows[span].fromHourMs)];
      const now = rows.find((market) => market.id === row.id).oiUsd;
      assert.ok(Math.abs(row.positionsUsd + row.priceUsd - (now - then)) < 0.01, `${span} ${row.id}`);
      assert.ok(Math.abs(row.deltaUsd - (now - then)) < 0.01, `${span} ${row.id}`);
    }
    const sizes = split.rows.map((row) => Math.abs(row.deltaUsd));
    assert.deepEqual(sizes, [...sizes].sort((a, b) => b - a), `${span} order`);
  }
});
check("an answer without the split block has no split, the others stay", () => {
  const { split, ...old } = oiRaw;
  assert.ok(split);
  const parsed = parseOi(old);
  assert.equal(parsed.split, undefined);
  assert.equal(parsed.movers.status, oiRaw.movers.status);
});
check("the empty-table answer keeps the live figures and has no change", () => {
  const parsed = parseOi(oiEmpty);
  assert.equal(parsed.ribbon.status, "partial");
  assert.deepEqual(parsed.ribbon.reasons, ["OI_SAMPLES_WARMING"]);
  assert.equal(parsed.ribbon.data.all.change24h.value, null);
  assert.equal(parsed.ribbon.data.all.change24h.markets, 0);
  assert.equal(parsed.movers.status, "unavailable");
  assert.equal(parsed.movers.data, null);
  assert.equal(parsed.split.status, "unavailable");
  assert.equal(parsed.split.data, null);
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
check("every member carries what it holds: exposure by side, positions and its three largest positions", () => {
  const parsed = parsePositioning(fixture("positioning-168h-response-2026-12-08.json"));
  for (const row of parsed.members.data.rows) {
    assert.ok(Math.abs(row.longNotional + row.shortNotional - row.grossNotional) < 1, `${row.address}: long + short is its gross`);
    assert.ok(Math.abs(row.longNotional - row.shortNotional - row.netNotional) < 1, `${row.address}: long - short is its net`);
    assert.ok(Number.isInteger(row.positions) && row.positions >= 0);
    assert.ok(row.topCoins.length <= 3 && row.topCoins.every((p) => typeof p.coin === "string" && (p.side === "long" || p.side === "short") && p.notional >= 0));
  }
});
check("an answer with or without the account value of the older API parses, and a member that drifts turns the members block into unavailable", () => {
  // The recording is from before the field was removed: it carries it, and the front drops it.
  assert.ok("accountValueUsd" in posRaw.members.data.rows[0]);
  assert.ok(!("accountValueUsd" in parsePositioning(posRaw).members.data.rows[0]));
  const raw = JSON.parse(JSON.stringify(posRaw));
  for (const row of raw.members.data.rows) delete row.accountValueUsd;
  assert.equal(parsePositioning(raw).members.data.rows.length, raw.members.data.rows.length);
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

/* ---------------------------------------------------------------- The market page */

const marketFiles = {
  btc24: "market-BTC-24h-closed-on-response-2026-12-08.json",
  btc1: "market-BTC-1h-closed-on-response-2026-12-08.json",
  btcOff: "market-BTC-24h-closed-off-response-2026-12-08.json",
  btcJournal: "market-BTC-24h-journal-down-journal-not-started-response-2026-12-08.json",
  btcDown: "market-BTC-24h-twap-and-snapshot-down-response-2026-12-08.json",
  xyz100: "market-xyz-XYZ100-24h-closed-on-response-2026-12-08.json",
  sp500: "market-xyz-SP500-24h-closed-off-response-2026-12-08.json",
  sp500NoCopy: "market-xyz-SP500-24h-closed-on-no-copy-response-2026-12-08.json",
};
for (const [label, file] of Object.entries(marketFiles)) {
  check(`market answer ${label}: envelope and every block fit their schema`, () => {
    const raw = fixture(file);
    marketTypes.marketEnvelopeSchema.parse(raw);
    for (const [name, schema] of Object.entries(marketTypes.MARKET_BLOCK_SCHEMAS)) schema.parse(raw[name]);
    const parsed = parseMarket(raw);
    for (const name of ["row", "trades", "twaps", "closed", "events"]) {
      assert.equal(parsed[name].status, raw[name].status, name);
      assert.notDeepEqual(parsed[name].reasons, [CONTRACT_MISMATCH], name);
    }
  });
}
check("a native market has no cap and a HIP-3 market has one, with its rank among its DEX", () => {
  const btc = parseMarket(fixture(marketFiles.btc24)).row.data;
  assert.equal(btc.row.capUsd, null);
  assert.equal(btc.rank.dex, "native");
  const hip3 = parseMarket(fixture(marketFiles.xyz100)).row.data;
  assert.equal(hip3.row.capUsd, 1_000_000_000);
  assert.equal(hip3.row.dex, "xyz");
  assert.equal(hip3.rank.dex, "xyz");
  assert.ok(hip3.rank.oiRank <= hip3.rank.oiRanked);
});
check("the closed trades block is off by default and says so, with no data", () => {
  const closed = parseMarket(fixture(marketFiles.btcOff)).closed;
  assert.equal(closed.status, "unavailable");
  assert.equal(closed.data, null);
  assert.deepEqual(closed.reasons, ["MARKET_CLOSED_OFF"]);
  assert.deepEqual(parseMarket(fixture(marketFiles.sp500NoCopy)).closed.reasons, ["MARKET_CLOSED_NO_COPY"]);
  const on = parseMarket(fixture(marketFiles.btc24)).closed.data;
  assert.equal(on.window, "all");
  assert.equal("topCoins" in on.summary, false);
});
check("a journal that has not started is unavailable with no data; a journal that has has a since", () => {
  const down = parseMarket(fixture(marketFiles.btcJournal)).events;
  assert.equal(down.status, "unavailable");
  assert.equal(down.data, null);
  const up = parseMarket(fixture(marketFiles.xyz100)).events.data;
  assert.ok(up.since !== null && up.rows.length > 0 && up.rows.length <= up.limit);
  for (let i = 1; i < up.rows.length; i += 1) assert.ok(up.rows[i - 1].time >= up.rows[i].time, "newest first");
});
check("a row and a TWAP view that are down leave the trades and the events: one source down never fails the answer", () => {
  const parsed = parseMarket(fixture(marketFiles.btcDown));
  assert.equal(parsed.row.status, "unavailable");
  assert.equal(parsed.row.data, null);
  assert.equal(parsed.twaps.status, "unavailable");
  assert.equal(parsed.trades.status, "ok");
  assert.equal(parsed.events.status, "ok");
});
check("the TWAP tally of a market adds up: running orders are listed, the by-status counts hold the started ones", () => {
  const twaps = parseMarket(fixture(marketFiles.xyz100)).twaps.data;
  const counted = Object.values(twaps.byStatus).reduce((sum, entry) => sum + entry.n, 0);
  assert.equal(counted, twaps.started);
  assert.ok(twaps.orders.length <= 50);
  assert.equal(twaps.running, twaps.byStatus.running.n);
  assert.ok(twaps.orders.every((order) => order.market === "xyz:XYZ100"));
});
check("a market block that drifts becomes unavailable, the others stay", () => {
  const raw = fixture(marketFiles.btc24);
  const parsed = parseMarket({ ...raw, twaps: { ...raw.twaps, data: { nonsense: true } } });
  assert.equal(parsed.twaps.status, "unavailable");
  assert.deepEqual(parsed.twaps.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.row.status, "ok");
});

const priceFile = (name) => `price-${name}-response-2026-12-08.json`;
check("the price line is one mark an hour, the arrays are as long as the axis, a missing hour is null", () => {
  for (const name of ["BTC-168h", "BTC-168h-4-hours-missing", "BTC-720h-table-14-days-old", "xyz-XYZ100-168h"]) {
    const parsed = parsePriceHistory(fixture(priceFile(name)));
    const series = parsed.series.data;
    assert.equal(series.markPx.length, series.times.length, name);
    assert.equal(series.coverage.hours, series.times.length, name);
    assert.equal(series.coverage.present, series.markPx.filter((value) => value !== null).length, name);
    for (let i = 1; i < series.times.length; i += 1) assert.equal(series.times[i] - series.times[i - 1], 3_600_000, name);
  }
});
check("a young price table says so and its leading nulls are not gaps; missing hours are gaps", () => {
  const young = parsePriceHistory(fixture(priceFile("BTC-720h-table-14-days-old"))).series;
  assert.equal(young.status, "partial");
  assert.ok(young.reasons.includes("PRICE_HISTORY_WARMING"));
  assert.ok(young.data.coverage.firstHourMs > young.data.times[0]);
  assert.equal(young.data.gaps.length, 0);
  const gaps = parsePriceHistory(fixture(priceFile("BTC-168h-4-hours-missing"))).series;
  assert.ok(gaps.reasons.includes("PRICE_HISTORY_GAPS"));
  assert.equal(gaps.data.gaps.length, 1);
  assert.equal(gaps.data.coverage.missingHours, 5);
});
check("a market with no price row is unavailable with no data and a known reason", () => {
  const empty = parsePriceHistory(fixture(priceFile("xyz-SP500-168h-empty-table"))).series;
  assert.equal(empty.status, "unavailable");
  assert.equal(empty.data, null);
  assert.deepEqual(empty.reasons, ["PRICE_HISTORY_WARMING"]);
});
check("a price series that drifts becomes an unavailable block", () => {
  const raw = fixture(priceFile("BTC-168h"));
  const parsed = parsePriceHistory({ ...raw, series: { ...raw.series, data: { nonsense: true } } });
  assert.equal(parsed.series.status, "unavailable");
  assert.deepEqual(parsed.series.reasons, [CONTRACT_MISMATCH]);
});

const marketLiquidations = (name) => fixture(`liquidations-market-${name}-24h-response-2026-12-08.json`);
for (const name of ["BTC", "xyz-NVDA"]) {
  check(`the liquidations of ${name} fit the contract and add up: the bars hold the totals`, () => {
    const raw = marketLiquidations(name);
    marketTypes.marketLiquidationsEnvelopeSchema.parse(raw);
    const parsed = parseMarketLiquidations(raw);
    for (const block of ["totals", "sides", "top", "chart"]) assert.equal(parsed[block].status, "ok", block);
    const bars = parsed.chart.data.buckets;
    const events = bars.reduce((sum, bar) => sum + bar.longCount + bar.shortCount + bar.noSideCount, 0);
    assert.equal(events, parsed.totals.data.events);
    assert.ok(Math.abs(bars.reduce((sum, bar) => sum + bar.longUsd + bar.shortUsd + bar.noSideUsd, 0) - parsed.totals.data.volumeUsd) < 1);
    assert.equal(parsed.totals.data.markets, 1);
  });
}

check("the liquidity of a market keeps its rank among the markets with a read and its cost row", () => {
  const parsed = parseLiquidityMarket(fixture("liquidity-market-BTC-depth50-response-2026-12-08.json"));
  const row = parsed.row.data;
  assert.equal(row.row.id, "BTC");
  assert.ok(row.row.rank >= 1 && row.row.rank <= row.ranked && row.ranked <= row.withRead && row.withRead <= row.markets);
  assert.deepEqual(parsed.cost.data.sizesUsd, [10_000, 100_000, 1_000_000]);
  assert.ok(parsed.cost.data.row.costBps.usd10k !== null);
});
check("a market with no book read yet has an unavailable row and cost, with their reasons", () => {
  const parsed = parseLiquidityMarket(fixture("liquidity-market-ATOM-no-row-yet-depth50-response-2026-12-08.json"));
  assert.equal(parsed.row.status, "unavailable");
  assert.equal(parsed.row.data, null);
  assert.ok(parsed.row.reasons.includes("LIQUIDITY_MARKETS_MISSING"));
  assert.equal(parsed.cost.data, null);
});
check("the positioning of a native coin has its row, its rank among the coins held and the cohort it was counted on", () => {
  const now = parsePositioningMarket(fixture("positioning-market-BTC-response-2026-12-08.json")).now.data;
  assert.equal(now.row.coin, "BTC");
  assert.ok(now.rank >= 1 && now.rank <= now.coins);
  assert.ok(Math.abs(now.row.longNotional / (now.row.longNotional + now.row.shortNotional) - now.row.longShare) < 1e-9);
  assert.ok(now.row.traderCount >= now.minTraders);
});
check("a HIP-3 market is not covered by the cohort: unavailable, no data, and no update time", () => {
  const parsed = parsePositioningMarket(fixture("positioning-market-xyz-SP500-response-2026-12-08.json"));
  assert.equal(parsed.now.status, "unavailable");
  assert.equal(parsed.now.data, null);
  assert.deepEqual(parsed.now.reasons, ["POSITIONING_COIN_NOT_COVERED"]);
  assert.equal(parsed.updatedAt, null);
});

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nperps contract: all checks passed");
