// Parses the answers the backend recorded for GET /hip4/overview, GET /hip4/deployers, GET /hip4/deployers/:venue,
// GET /hip4/activity, GET /hip4/activity/history, GET /hip4/fills, GET /hip4/settled, GET /hip4/markets, GET /hip4/market/:kind/:id
// and its /candles (scripts/fixtures/hip4/*.json,
// copied from the API repo's recordings: the real router, services and pure code called in process; the inputs are
// Hyperliquid's own answers, the clock is set to their moment, Redis is a fake) with the front's own copy of the contract
// (src/services/hip4/types.ts, deployers-types.ts, deployer-types.ts, activity-types.ts, fills-types.ts, settled-types.ts, markets-types.ts, market-types.ts), so a drift
// between the two repos fails loudly.
// The settled recordings are of 2026-12-21 08:45 UTC, with their table rows cut to 5 (their `reduced` field says so).
// The market page recordings are of 2026-12-21 (contexts 08:45 UTC) and, for the priced and the recurring question, of
// 2026-12-08 00:10 UTC; the long candle answers are cut to their last 48 rows (their `reduced` field says so).
// The markets recordings are of 2026-12-08 00:10 UTC (the last trades: recorded fills of 2026-12-07 replayed), table rows cut to 5 too.
// The activity and fills recordings are of 2026-12-07: the live feed had run for two minutes (`coveredMs`).
// The overview recordings and the deployers states are those of 2026-12-07 08:56:47 UTC (4 registry entries);
// deployers-normal.json is the reading of 2026-12-21 08:45 UTC (5 entries).
// The pages of one deployer (deployer-<name>.json) are of 2026-12-21 (no market has a price); deployer-prices*.json and the
// states (contexts, delegations, stale copy, upper-case name) are those of 2026-12-07. The states were recorded before the
// price field: a null price was added to each of their rows (their `derived` field says so).
// No test runner in the repo: run it with `pnpm run check:hip4-contract` (Node 22 strips types).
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

const dir = path.resolve("src/services/hip4");
const types = await import(pathToFileURL(path.join(dir, "types.ts")).href);
const deployersTypes = await import(pathToFileURL(path.join(dir, "deployers-types.ts")).href);
const deployerTypes = await import(pathToFileURL(path.join(dir, "deployer-types.ts")).href);
const activityTypes = await import(pathToFileURL(path.join(dir, "activity-types.ts")).href);
const fillsTypes = await import(pathToFileURL(path.join(dir, "fills-types.ts")).href);
const settledTypes = await import(pathToFileURL(path.join(dir, "settled-types.ts")).href);
const marketsTypes = await import(pathToFileURL(path.join(dir, "markets-types.ts")).href);
const marketTypes = await import(pathToFileURL(path.join(dir, "market-types.ts")).href);
const oddsModel = await import(pathToFileURL(path.resolve("src/components/sections/hip4/markets/odds.ts")).href);
const { parseHip4Overview, parseHip4Deployers, parseHip4Deployer, parseHip4Activity, parseHip4ActivityHistory, parseHip4Fills, parseHip4Settled, parseHip4Markets, parseHip4Market, parseHip4Candles, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);

const fixtureDir = path.resolve("scripts/fixtures/hip4");
/** The recording: the request, the clock, and the response the route gave (status, headers, body). */
const recording = (name, route = "overview") => JSON.parse(readFileSync(path.join(fixtureDir, `${route}-${name}.json`), "utf8"));
const answer = (name) => recording(name).response.body.data;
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

const blockNames = Object.keys(types.HIP4_OVERVIEW_BLOCK_SCHEMAS);
const answers = ["normal", "contexts-missing", "templates-missing", "copy-stale"];

for (const name of answers) {
  const raw = answer(name);
  check(`${name}: envelope fits`, () => types.hip4OverviewEnvelopeSchema.parse(raw));
  for (const block of blockNames) check(`${name}: ${block} fits its schema`, () => types.HIP4_OVERVIEW_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`${name}: parseHip4Overview keeps every block as the back sent it`, () => {
    const parsed = parseHip4Overview(raw);
    for (const block of blockNames) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`${name}: data is null exactly when a block is unavailable`, () => {
    for (const block of [...blockNames, ...Object.keys(types.HIP4_NOT_BUILT_BLOCKS)]) assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
  });
  check(`${name}: the three blocks the back has not built are still unavailable with their reason (the day one has data, this page has a panel to build)`, () => {
    for (const [block, reason] of Object.entries(types.HIP4_NOT_BUILT_BLOCKS)) {
      assert.equal(raw[block].status, "unavailable", block);
      assert.deepEqual(raw[block].reasons, [reason], block);
    }
  });
}

const normal = answer("normal");
check("normal: every block is ok, the read times are set", () => {
  for (const block of blockNames) {
    assert.equal(normal[block].status, "ok", block);
    assert.deepEqual(normal[block].reasons, [], block);
    assert.ok(Number.isInteger(normal[block].readAt), block);
  }
});
check("normal: the ribbon adds up (markets = questions + isolated; the windows contain each other; the rest adds to the markets)", () => {
  const g = normal.glance.data;
  assert.equal(g.marketsOpen.total, g.marketsOpen.questions + g.marketsOpen.isolated);
  assert.ok(g.closes.h1 <= g.closes.h24 && g.closes.h24 <= g.closes.d7, "cumulative windows");
  assert.equal(g.closes.d7 + g.closes.later + g.closes.noKey + g.awaiting, g.marketsOpen.total);
  assert.equal(g.collateralUsdc.method, "ours");
});
check("normal: categories and deployers each cover every open market and every contract once", () => {
  const g = normal.glance.data;
  for (const block of ["byCategory", "byDeployer"]) {
    const rows = normal[block].data.rows;
    assert.equal(rows.reduce((sum, row) => sum + row.marketsOpen, 0), g.marketsOpen.total, block);
    assert.equal(rows.reduce((sum, row) => sum + row.outcomesOpen, 0), g.outcomesOpen, block);
    assert.equal(rows.reduce((sum, row) => sum + row.contracts24h, 0), g.contracts24h, block);
    assert.ok(Math.abs(rows.reduce((sum, row) => sum + row.shareOfContracts, 0) - 1) < 1e-9, `${block} shares`);
  }
});
check("normal: the lists are sorted by their named measure and hold at most 10 and 8 rows", () => {
  const { byContracts, byCollateral } = normal.mostTraded.data;
  assert.ok(byContracts.length <= 10 && byCollateral.length <= 10);
  for (let i = 1; i < byContracts.length; i += 1) assert.ok(byContracts[i].contracts24h <= byContracts[i - 1].contracts24h, "contracts");
  for (let i = 1; i < byCollateral.length; i += 1) assert.ok(byCollateral[i].collateralUsdc <= byCollateral[i - 1].collateralUsdc, "collateral");
  const closing = normal.closingSoon.data.rows;
  assert.ok(closing.length <= 8);
  for (let i = 1; i < closing.length; i += 1) assert.ok(closing[i].closesAt >= closing[i - 1].closesAt, "closing");
});
check("normal: a market has a closing key exactly when it has a closing time; the top 10 share is the ten lists' share of contracts", () => {
  const rows = [...normal.mostTraded.data.byContracts, ...normal.mostTraded.data.byCollateral, ...normal.closingSoon.data.rows];
  for (const row of rows) assert.equal(row.closesAt === null, row.closesKey === null, `${row.kind} ${row.id}`);
  const top = normal.mostTraded.data.byContracts.reduce((sum, row) => sum + row.contracts24h, 0);
  assert.ok(Math.abs(top / normal.glance.data.contracts24h - normal.glance.data.top10Share) < 1e-9);
});
check("normal: the deployers carry the registry flag (protocol is not in it) and the fee scale counts the outcomes", () => {
  const rows = normal.byDeployer.data.rows;
  assert.equal(rows.find((row) => row.deployer === "protocol").inRegistry, false);
  for (const row of rows.filter((entry) => entry.deployer !== "protocol")) assert.equal(row.inRegistry, true, row.deployer);
  for (const row of rows) if (row.feeScale) assert.equal(row.feeScale.atOne + row.feeScale.absent <= row.outcomesOpen, true, row.deployer);
});

const noContexts = answer("contexts-missing");
check("contexts missing: contracts and collateral are null, never 0, and the contracts list is unavailable", () => {
  assert.equal(noContexts.asOf.contextsAt, null);
  const g = noContexts.glance.data;
  assert.equal(g.contracts24h, null);
  assert.equal(g.collateralUsdc.value, null);
  assert.equal(g.top10Share, null);
  assert.equal(noContexts.mostTraded.status, "unavailable");
  assert.deepEqual(noContexts.mostTraded.reasons, ["HIP4_CONTEXTS_NO_COPY"]);
  for (const block of ["glance", "byCategory", "byDeployer", "closingSoon"]) {
    assert.equal(noContexts[block].status, "partial", block);
    assert.deepEqual(noContexts[block].reasons, ["HIP4_CONTEXTS_NO_COPY"], block);
  }
  for (const row of [...noContexts.byCategory.data.rows, ...noContexts.byDeployer.data.rows]) assert.equal(row.contracts24h, null);
  for (const row of noContexts.closingSoon.data.rows) assert.ok(row.contracts24h === null && row.collateralUsdc === null);
  assert.equal(noContexts.glance.data.awaiting, normal.glance.data.awaiting, "the counts that need no context are kept");
});

const noTemplates = answer("templates-missing");
check("templates missing: the titles fall back to Question #n / Outcome #n, the figures are the normal ones", () => {
  assert.equal(noTemplates.asOf.templatesAt, null);
  for (const block of ["glance", "mostTraded", "byCategory", "byDeployer", "closingSoon"]) {
    assert.equal(noTemplates[block].status, "partial", block);
    assert.deepEqual(noTemplates[block].reasons, ["HIP4_TEMPLATES_NO_COPY"], block);
  }
  for (const row of [...noTemplates.mostTraded.data.byContracts, ...noTemplates.closingSoon.data.rows]) {
    assert.equal(row.title, `${row.kind === "question" ? "Question" : "Outcome"} #${row.id}`);
  }
  assert.deepEqual(noTemplates.glance.data, normal.glance.data);
});

const stale = answer("copy-stale");
check("copy stale: every block is stale with HIP4_MARKETS_STALE and still serves its markets", () => {
  for (const block of blockNames) {
    assert.equal(stale[block].status, "stale", block);
    assert.deepEqual(stale[block].reasons, ["HIP4_MARKETS_STALE"], block);
    assert.ok(stale[block].data !== null, block);
  }
});

check("not modified: 304 with no body and the ETag of the normal answer", () => {
  const modified = recording("not-modified");
  assert.equal(modified.response.status, 304);
  assert.equal(modified.response.body, null);
  assert.equal(modified.response.headers.etag, recording("normal").response.headers.etag);
  assert.equal(modified.request.headers["If-None-Match"], modified.response.headers.etag);
});
check("no copy: 503 HIP4_OVERVIEW_UNAVAILABLE with Retry-After 5", () => {
  const missing = recording("copy-missing").response;
  assert.equal(missing.status, 503);
  assert.equal(missing.body.code, "HIP4_OVERVIEW_UNAVAILABLE");
  assert.equal(missing.headers["retry-after"], "5");
});
check("section off: 503 HIP4_DISABLED", () => {
  const off = recording("section-off").response;
  assert.equal(off.status, 503);
  assert.equal(off.body.code, "HIP4_DISABLED");
});

check("a block that drifts becomes unavailable, the others stay", () => {
  const parsed = parseHip4Overview({ ...normal, mostTraded: { ...normal.mostTraded, data: { nonsense: true } } });
  assert.deepEqual(parsed.mostTraded.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.mostTraded.data, null);
  assert.equal(parsed.glance.status, "ok");
});
check("a bad envelope throws", () => {
  assert.throws(() => parseHip4Overview({ ...normal, asOf: "now" }));
});

// ---------------------------------------------------------------- GET /hip4/deployers

const tab = (name) => recording(name, "deployers").response.body.data;
const tabBlocks = Object.keys(deployersTypes.HIP4_DEPLOYERS_BLOCK_SCHEMAS);
const sum = (rows, value) => rows.reduce((total, row) => total + value(row), 0);

for (const name of ["normal", "four-entries", "contexts-missing", "delegations-missing", "copy-stale"]) {
  const raw = tab(name);
  check(`deployers ${name}: envelope fits`, () => deployersTypes.hip4DeployersEnvelopeSchema.parse(raw));
  for (const block of tabBlocks) check(`deployers ${name}: ${block} fits its schema`, () => deployersTypes.HIP4_DEPLOYERS_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`deployers ${name}: parseHip4Deployers keeps every block as the back sent it`, () => {
    const parsed = parseHip4Deployers(raw);
    for (const block of tabBlocks) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`deployers ${name}: the held block is still unavailable and every fee amount null (the day one has data, the page has something to draw)`, () => {
    for (const [block, reason] of Object.entries(deployersTypes.HIP4_DEPLOYERS_NOT_BUILT_BLOCKS)) {
      assert.equal(raw[block].status, "unavailable", block);
      assert.deepEqual(raw[block].reasons, [reason], block);
    }
    for (const row of raw.fees.data.rows) assert.ok(row.feesPaidUsdc === null && row.deployerEstimateUsdc === null && row.fillsCounted === null, row.deployer);
  });
}

for (const [name, entries] of [["normal", 5], ["four-entries", 4]]) {
  const data = tab(name);
  const g = data.glance.data;
  const rows = data.table.data.rows;
  const registry = rows.filter((row) => row.inRegistry);
  check(`deployers ${name}: ${entries} registry entries, then protocol; the ribbon is the sum of the rows`, () => {
    assert.equal(registry.length, entries);
    assert.equal(g.registry.entries, entries);
    assert.equal(g.registry.withOpenMarkets, registry.filter((row) => row.marketsOpen > 0).length);
    assert.equal(g.registry.withOpenMarkets + g.registry.withoutOpenMarkets, entries);
    assert.deepEqual(rows.filter((row) => !row.inRegistry).map((row) => row.deployer), ["protocol"]);
    assert.equal(sum(rows, (row) => row.marketsOpen), g.marketsOpen.total);
    assert.equal(sum(registry, (row) => row.marketsOpen), g.marketsOpen.byDeployers);
    assert.equal(sum(rows, (row) => row.outcomesOpen), g.outcomesOpen.total);
    assert.equal(sum(rows, (row) => row.contracts24h), g.contracts24h);
    assert.ok(Math.abs(sum(rows, (row) => row.collateralUsdc) - g.collateralUsdc.value) <= rows.length, "collateral");
  });
  check(`deployers ${name}: each measure's parts add to its total and its shares to 1`, () => {
    for (const [measure, figures] of Object.entries(data.shares.data)) {
      assert.ok(Math.abs(sum(figures.parts, (part) => part.value) - figures.total) <= figures.parts.length, `${measure} total`);
      assert.ok(Math.abs(sum(figures.parts, (part) => part.share) - 1) < 1e-5, `${measure} shares`);
      assert.deepEqual(figures.parts.map((part) => part.deployer), rows.map((row) => row.deployer), `${measure} order`);
    }
  });
  check(`deployers ${name}: the delegations agree with the table and the ribbon`, () => {
    const delegations = data.delegations.data;
    assert.deepEqual(delegations.rows.map((row) => row.deployer), registry.map((row) => row.deployer));
    const everyone = new Set();
    for (const row of delegations.rows) {
      const union = new Set(Object.values(row.holders).flat());
      for (const address of union) everyone.add(address);
      assert.equal(union.size, row.distinct, row.deployer);
      assert.equal(row.distinct, registry.find((entry) => entry.deployer === row.deployer).delegates, row.deployer);
    }
    assert.equal(everyone.size, g.delegatedAddresses.distinct);
  });
  check(`deployers ${name}: the fee ladder and the markets that write none make every open market and outcome once`, () => {
    const fees = data.fees.data;
    assert.equal(sum(fees.ladder, (rung) => rung.markets) + fees.notWritten.markets, g.marketsOpen.total);
    assert.equal(sum(fees.ladder, (rung) => rung.outcomes) + fees.notWritten.outcomes, g.outcomesOpen.total);
    for (const row of rows) assert.deepEqual(fees.rows.find((fee) => fee.deployer === row.deployer).scale, row.feeScale, row.deployer);
  });
}

check("deployers contexts missing: contracts and collateral null, the counts, scales and delegations kept", () => {
  const data = tab("contexts-missing");
  assert.equal(data.glance.data.contracts24h, null);
  assert.equal(data.glance.data.collateralUsdc.value, null);
  for (const row of data.table.data.rows) assert.ok(row.contracts24h === null && row.collateralUsdc === null, row.deployer);
  assert.equal(data.delegations.status, "ok");
  assert.deepEqual(data.fees.data, tab("four-entries").fees.data);
});
check("deployers delegations missing: the block is unavailable with its reason, the counts of delegates null", () => {
  const data = tab("delegations-missing");
  assert.equal(data.delegations.status, "unavailable");
  assert.deepEqual(data.delegations.reasons, ["HIP4_DELEGATIONS_NOT_IN_COPY"]);
  assert.equal(data.glance.data.delegatedAddresses, null);
  for (const row of data.table.data.rows) assert.equal(row.delegates, null, row.deployer);
});
check("deployers copy stale: the blocks carry HIP4_MARKETS_STALE and still serve their figures", () => {
  const data = tab("copy-stale");
  for (const block of tabBlocks) {
    assert.ok(data[block].reasons.includes("HIP4_MARKETS_STALE"), block);
    assert.ok(data[block].data !== null, block);
  }
});
check("deployers not modified, no copy, section off: 304, 503 HIP4_DEPLOYERS_UNAVAILABLE, 503 HIP4_DISABLED", () => {
  const modified = recording("not-modified", "deployers");
  assert.equal(modified.response.status, 304);
  assert.equal(modified.response.headers.etag, recording("four-entries", "deployers").response.headers.etag);
  const missing = recording("copy-missing", "deployers").response;
  assert.deepEqual([missing.status, missing.body.code, missing.headers["retry-after"]], [503, "HIP4_DEPLOYERS_UNAVAILABLE", "5"]);
  const off = recording("section-off", "deployers").response;
  assert.deepEqual([off.status, off.body.code], [503, "HIP4_DISABLED"]);
});
check("deployers: a block that drifts becomes unavailable, the others stay; a bad envelope throws", () => {
  const raw = tab("normal");
  const parsed = parseHip4Deployers({ ...raw, table: { ...raw.table, data: { rows: [{ nonsense: true }] } } });
  assert.deepEqual(parsed.table.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.table.data, null);
  assert.equal(parsed.glance.status, "ok");
  assert.throws(() => parseHip4Deployers({ ...raw, asOf: "now" }));
});

// ---------------------------------------------------------------- GET /hip4/deployers/:venue

const page = (name) => recording(name, "deployer").response.body.data;
const pageBlocks = Object.keys(deployerTypes.HIP4_DEPLOYER_BLOCK_SCHEMAS);
const realPages = ["out", "skew", "fox", "port", "txyz", "protocol", "prices", "prices-none"];
const statePages = ["contexts-missing", "delegations-missing", "copy-stale", "uppercase"];

for (const name of [...realPages, ...statePages]) {
  const raw = page(name);
  check(`deployer ${name}: envelope fits`, () => deployerTypes.hip4DeployerEnvelopeSchema.parse(raw));
  for (const block of pageBlocks) check(`deployer ${name}: ${block} fits its schema`, () => deployerTypes.HIP4_DEPLOYER_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`deployer ${name}: parseHip4Deployer keeps every block as the back sent it`, () => {
    const parsed = parseHip4Deployer(raw);
    assert.equal(parsed.deployer, raw.deployer);
    for (const block of pageBlocks) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`deployer ${name}: the settled results are still unavailable and every fee amount null (the day one has data, the page has something to draw)`, () => {
    for (const [block, reason] of Object.entries(deployerTypes.HIP4_DEPLOYER_NOT_BUILT_BLOCKS)) {
      assert.equal(raw[block].status, "unavailable", block);
      assert.deepEqual(raw[block].reasons, [reason], block);
    }
    const fees = raw.fees.data;
    assert.ok(fees.feesPaidUsdc === null && fees.deployerEstimateUsdc === null && fees.fillsCounted === null);
  });
}

for (const name of realPages) {
  const data = page(name);
  const head = data.head.data;
  const { rows, total, bound } = data.markets.data;
  check(`deployer ${name}: the head is the sum of the rows, the rows hold every market and are sorted by contracts`, () => {
    assert.equal(total, head.marketsOpen);
    assert.ok(rows.length === total && total <= bound, `${rows.length} of ${total}, bound ${bound}`);
    assert.equal(head.marketsOpen, head.questions + head.isolated);
    assert.equal(sum(rows, (row) => row.outcomeCount), head.outcomesOpen);
    assert.equal(sum(rows, (row) => row.contracts24h), head.contracts24h);
    assert.ok(Math.abs(sum(rows, (row) => row.collateralUsdc) - head.collateralUsdc) <= rows.length, "collateral");
    for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i].contracts24h <= rows[i - 1].contracts24h, "order");
    for (const row of rows) assert.equal(row.deployer, data.deployer);
  });
  check(`deployer ${name}: a price has a value, a kind and a time together, between 0 and 1, or a reason`, () => {
    for (const { price, kind, id } of rows) {
      const label = `${kind} ${id}`;
      if (price.value === null) assert.ok(price.kind === null && price.at === null && price.reason !== null, label);
      else assert.ok(price.value > 0 && price.value < 1 && price.kind === "last" && Number.isInteger(price.at) && price.reason === null, label);
    }
  });
  check(`deployer ${name}: the two readings of the delegations agree and match the head`, () => {
    const delegations = data.delegations.data;
    if (delegations === null) {
      assert.equal(data.delegations.status, "unavailable");
      assert.equal(head.delegates, null);
      return;
    }
    assert.equal(delegations.addresses.length, head.delegates);
    assert.equal(delegations.addresses.filter((entry) => delegations.permissions.every((permission) => entry.permissions[permission])).length, head.delegatesAll);
    for (const { permission, holders } of delegations.byPermission) assert.deepEqual(holders, delegations.addresses.filter((entry) => entry.permissions[permission]).map((entry) => entry.address), permission);
  });
  check(`deployer ${name}: the fee ladder and the markets that write none make every open outcome once`, () => {
    const fees = data.fees.data;
    assert.equal(sum(fees.ladder, (rung) => rung.outcomes) + fees.notWritten.outcomes, head.outcomesOpen);
    assert.equal(sum(fees.ladder, (rung) => rung.markets) + fees.notWritten.markets, head.marketsOpen);
    assert.deepEqual(fees.scale, head.feeScale);
  });
}

check("deployer prices: some rows carry a last trade, a question names the outcome priced", () => {
  const rows = page("prices").markets.data.rows;
  const priced = rows.filter((row) => row.price.value !== null);
  assert.ok(priced.length > 0 && priced.length < rows.length);
  for (const row of priced) assert.equal(row.price.outcomeName !== null, row.kind === "question", `${row.kind} ${row.id}`);
  assert.ok(page("prices-none").markets.data.rows.every((row) => row.price.value === null));
});
check("deployer zeros: a registry entry with no open market answers real zeros; protocol has no address and no delegation", () => {
  for (const name of ["port", "txyz"]) {
    const head = page(name).head.data;
    assert.ok(head.marketsOpen === 0 && head.contracts24h === 0 && head.collateralUsdc === 0 && head.feeScale === null, name);
  }
  const protocol = page("protocol");
  assert.equal(protocol.head.data.address, null);
  assert.equal(protocol.head.data.inRegistry, false);
  assert.deepEqual(protocol.delegations.reasons, ["HIP4_NOT_A_REGISTRY_ENTRY"]);
});
check("deployer contexts missing: contracts and collateral null, never 0", () => {
  const data = page("contexts-missing");
  assert.equal(data.head.data.contracts24h, null);
  assert.equal(data.head.data.collateralUsdc, null);
  for (const row of data.markets.data.rows) assert.ok(row.contracts24h === null && row.collateralUsdc === null);
});
check("deployer delegations missing and copy stale: the block says so, the figures stay", () => {
  const missing = page("delegations-missing");
  assert.deepEqual(missing.delegations.reasons, ["HIP4_DELEGATIONS_NOT_IN_COPY"]);
  assert.equal(missing.head.data.delegates, null);
  const stale = page("copy-stale");
  for (const block of pageBlocks) assert.ok(stale[block].reasons.includes("HIP4_MARKETS_STALE") && stale[block].data !== null, block);
});
check("deployer: the upper-case name is answered in the registry's spelling", () => {
  const upper = recording("uppercase", "deployer");
  assert.ok(/[A-Z]/.test(upper.request.path ?? upper.request.url ?? ""), "the request was not upper case");
  assert.equal(upper.response.body.data.deployer, "out");
});
check("deployer unknown, bad name, no copy, section off, not modified: 404, 400, 503, 503, 304", () => {
  const unknown = recording("unknown", "deployer").response;
  assert.deepEqual([unknown.status, unknown.body.code], [404, "HIP4_DEPLOYER_UNKNOWN"]);
  assert.equal(recording("bad-name", "deployer").response.status, 400);
  const missing = recording("copy-missing", "deployer").response;
  assert.deepEqual([missing.status, missing.body.code, missing.headers["retry-after"]], [503, "HIP4_DEPLOYER_UNAVAILABLE", "5"]);
  const off = recording("section-off", "deployer").response;
  assert.deepEqual([off.status, off.body.code], [503, "HIP4_DISABLED"]);
  const modified = recording("not-modified", "deployer");
  assert.equal(modified.response.status, 304);
  assert.equal(modified.response.body, null);
});
check("deployer: a block that drifts becomes unavailable, the others stay; a bad envelope throws; another kind of price is let through", () => {
  const raw = page("prices");
  const parsed = parseHip4Deployer({ ...raw, markets: { ...raw.markets, data: { rows: [{ nonsense: true }] } } });
  assert.deepEqual(parsed.markets.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.head.status, "ok");
  assert.throws(() => parseHip4Deployer({ ...raw, deployer: null }));
  const later = structuredClone(raw);
  later.markets.data.rows[0].price.kind = "book";
  assert.equal(parseHip4Deployer(later).markets.status, "ok");
  const before = structuredClone(raw);
  delete before.markets.data.rows[0].price;
  assert.deepEqual(parseHip4Deployer(before).markets.reasons, [CONTRACT_MISMATCH], "a row without the price field is not the back's");
});

// ---------------------------------------------------------------- GET /hip4/activity, /hip4/activity/history, /hip4/fills

/** Every block of a recorded answer fits its schema, and the parser hands it over as the back sent it. */
const blocksFit = (label, raw, schemas, parse) => {
  for (const [block, schema] of Object.entries(schemas)) check(`${label}: ${block} fits its schema`, () => schema.parse(raw[block]));
  check(`${label}: the parser keeps every block as the back sent it`, () => {
    const parsed = parse(raw);
    for (const block of Object.keys(schemas)) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
      assert.equal(raw[block].data === null, raw[block].status === "unavailable", `${block}: data is null exactly when unavailable`);
    }
  });
};

const activity = (name) => recording(name, "activity").response.body.data;
for (const name of ["normal", "cold-start", "contexts-missing", "copy-missing", "feed-off", "provider-off", "provider-missing", "stale", "stream-down", "stream-gap"]) {
  const raw = activity(name);
  check(`activity ${name}: envelope fits`, () => activityTypes.hip4ActivityEnvelopeSchema.parse(raw));
  blocksFit(`activity ${name}`, raw, activityTypes.HIP4_ACTIVITY_BLOCK_SCHEMAS, parseHip4Activity);
}

const activityHistory = (name) => recording(name, "activity-history").response.body.data;
for (const name of ["normal", "hourly-missing", "stale"]) blocksFit(`activity history ${name}`, activityHistory(name), activityTypes.HIP4_ACTIVITY_HISTORY_BLOCK_SCHEMAS, parseHip4ActivityHistory);

check("activity normal: the rows of each grouping add up to the section, the most contracts first, shares to 1", () => {
  const where = activity("normal").where.data;
  for (const [name, rows] of [["byCategory", where.byCategory], ["byDeployer", where.byDeployer]]) {
    assert.equal(sum(rows, (row) => row.marketsOpen), where.marketsOpen, name);
    assert.equal(sum(rows, (row) => row.marketsTraded), where.marketsTraded, name);
    assert.equal(sum(rows, (row) => row.contracts24h), where.contracts24h, name);
    assert.ok(Math.abs(sum(rows, (row) => row.shareOfContracts) - 1) < 1e-5, `${name} shares`);
    for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i].contracts24h <= rows[i - 1].contracts24h, `${name} order`);
  }
});
check("activity normal: 25 markets at most, sorted by contracts, none with 0, the cumulative share is the running sum", () => {
  const { rows } = activity("normal").mostTraded.data;
  assert.ok(rows.length > 0 && rows.length <= 25);
  let running = 0;
  rows.forEach((row, index) => {
    assert.ok(row.contracts24h > 0, `${row.kind} ${row.id}`);
    if (index > 0) assert.ok(row.contracts24h <= rows[index - 1].contracts24h, "order");
    running += row.shareOfContracts;
    assert.ok(Math.abs(running - row.cumulativeShare) < 1e-4, `cumulative of ${row.kind} ${row.id}`);
  });
});
check("activity normal: the size classes add up to the totals", () => {
  const sizes = activity("normal").sizes.data;
  assert.equal(sum(sizes.classes, (row) => row.fills), sizes.fills);
  assert.ok(Math.abs(sum(sizes.classes, (row) => row.contracts) - sizes.contracts) < 1e-3, "contracts");
  assert.ok(Math.abs(sum(sizes.classes, (row) => row.notionalUsdc) - sizes.notionalUsdc) < 1e-3, "notional");
});
check("activity normal: the last day of the history is the day of the glance, and the glance sums are the last 30 points", () => {
  const glance = activity("normal").glance.data;
  const { points } = activityHistory("normal").days.data;
  const last = points[points.length - 1];
  assert.equal(glance.day.at, last.at);
  assert.equal(glance.day.fills, last.fills);
  assert.equal(glance.window.days, 30);
  assert.equal(sum(points.slice(-30), (point) => point.fills), glance.sums.fills);
});
check("activity history normal: days ascend with no repeat, each step sits on a day of the series, the periods never cross one", () => {
  const { days, hours } = activityHistory("normal");
  const at = days.data.points.map((point) => point.at);
  for (let i = 1; i < at.length; i += 1) assert.ok(at[i] > at[i - 1], "order");
  for (const step of days.data.steps) assert.ok(at.includes(step.at) && step.on.fills >= 2 * step.before.fills, "step");
  for (const period of [hours.data.month, hours.data.week]) {
    assert.ok(days.data.steps.every((step) => !(step.at > period.from && step.at <= period.to)), "a period crosses a step");
    assert.deepEqual(period.hours.map((entry) => entry.hour), Array.from({ length: 24 }, (_, i) => i));
    for (const { mean, low, high } of period.hours) assert.ok(low.fills <= mean.fills && mean.fills <= high.fills, "low, mean, high");
  }
});

const { fillsPerUser, splitSeries, splitFacts, axisSlots, daySlots } = await import(pathToFileURL(path.resolve("src/components/sections/hip4/activity/model.ts")).href);
check("activity history normal: users and fills per user, recomputed from the recording", () => {
  const { points, steps } = activityHistory("normal").days.data;
  const DAY = 86_400_000;
  const series = splitSeries(daySlots(points));
  assert.equal(series.users.length, (points.at(-1).at - points[0].at) / DAY + 1);
  points.forEach((point) => {
    const index = (point.at - points[0].at) / DAY;
    assert.equal(series.users[index], point.users);
    assert.equal(series.perUser[index], point.users > 0 ? point.fills / point.users : null);
  });
  // The two control figures are the values of 1 July and 6 December, not the ends of a range.
  const on = (day) => points.find((point) => point.at === day);
  const [july, december] = [on(Date.UTC(2026, 6, 1)), on(Date.UTC(2026, 11, 6))];
  assert.deepEqual([july.users, Math.round(fillsPerUser(july)), december.users, Math.round(fillsPerUser(december))], [1844, 49, 1953, 563]);
  const facts = splitFacts(daySlots(points));
  const users = points.map((point) => point.users);
  const ratios = points.map((point) => point.fills / point.users);
  assert.deepEqual([facts.days, facts.withoutUsers], [points.length, 0]);
  assert.deepEqual([facts.users.lowest.value, facts.users.highest.value], [Math.min(...users), Math.max(...users)]);
  assert.deepEqual([facts.perUser.lowest.value, facts.perUser.highest.value], [Math.min(...ratios), Math.max(...ratios)]);
  // At each step of the recording the fills per user rise far more than the users do.
  assert.ok(steps.length > 0);
  for (const step of steps) assert.ok(fillsPerUser(step.on) / fillsPerUser(step.before) > 2 && step.on.users / step.before.users < 1.2, "step");
});
check("activity: a day with no user or no reading has no fills per user, never 0", () => {
  const day = (index, fills, users) => ({ at: Date.UTC(2026, 0, 1 + index), fills, users, buyNotionalUsdc: 0, feesUsdc: 0 });
  const slots = daySlots([day(0, 10, 4), day(2, 5, 0), day(3, 9, 3)]);
  assert.deepEqual(splitSeries(slots), { users: [4, null, 0, 3], perUser: [2.5, null, null, 3] });
  const facts = splitFacts(slots);
  assert.deepEqual([facts.days, facts.withoutUsers, facts.users.lowest.value, facts.perUser.lowest.value], [3, 1, 0, 2.5]);
  assert.equal(splitFacts(daySlots([day(0, 5, 0)])).perUser, null);
  assert.equal(splitFacts([]), null);
  assert.deepEqual([axisSlots(0, 6), axisSlots(1, 6), axisSlots(7, 3), axisSlots(90, 6).at(-1)], [[], [0], [0, 3, 6], 89]);
  assert.ok(axisSlots(219, 6).length <= 6);
});

const fills = (name) => recording(name, "fills").response.body.data;
for (const name of ["normal", "empty", "stream-gap", "stream-down", "all-kinds-min", "deployer-out", "market"]) {
  const raw = fills(name);
  check(`fills ${name}: envelope fits`, () => fillsTypes.hip4FillsEnvelopeSchema.parse(raw));
  blocksFit(`fills ${name}`, raw, { fills: fillsTypes.HIP4_FILLS_BLOCK_SCHEMA }, parseHip4Fills);
}
check("fills normal: trade lines only, the newest first, the amount is price times size", () => {
  const { rows } = fills("normal").fills.data;
  assert.ok(rows.length > 0 && rows.length <= fillsTypes.HIP4_FILLS_MAX);
  rows.forEach((row, index) => {
    assert.equal(row.kind, "trade");
    if (index > 0) assert.ok(row.time <= rows[index - 1].time, "order");
    assert.ok(Math.abs(row.px * row.sz - row.notionalUsdc) < 0.01, `amount of ${row.tid}`);
  });
});

check("activity and history: not modified, no copy, section off: 304, 503 with its code", () => {
  for (const [route, code] of [["activity", "HIP4_ACTIVITY_UNAVAILABLE"], ["activity-history", "HIP4_ACTIVITY_HISTORY_UNAVAILABLE"]]) {
    assert.equal(recording("not-modified", route).response.status, 304);
    const missing = recording("503", route).response;
    assert.deepEqual([missing.status, missing.body.code, missing.headers["retry-after"]], [503, code, "5"]);
    const off = recording("section-off", route).response;
    assert.deepEqual([off.status, off.body.code], [503, "HIP4_DISABLED"]);
  }
  const feed = recording("feed-off-503", "fills").response;
  assert.deepEqual([feed.status, feed.body.code], [503, "HIP4_FILLS_UNAVAILABLE"]);
});
check("activity and fills: a block that drifts becomes unavailable, the others stay; a bad envelope throws", () => {
  const raw = activity("normal");
  const parsed = parseHip4Activity({ ...raw, sizes: { ...raw.sizes, data: { nonsense: true } } });
  assert.deepEqual(parsed.sizes.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.glance.status, "ok");
  assert.throws(() => parseHip4Activity({ ...raw, asOf: "now" }));
  assert.throws(() => parseHip4Fills({ ...fills("normal"), filters: null }));
});

// ---------------------------------------------------------------- GET /hip4/settled

const settled = (name) => recording(name, "settled").response.body.data;
for (const name of ["normal", "filter-category", "filter-detail-price", "page-past-last", "filter-deployer-none", "first-day", "seeding", "gap", "stale", "empty", "tracker-off", "store-missing", "copy-missing", "provider-missing", "provider-late"]) {
  const raw = settled(name);
  check(`settled ${name}: envelope fits`, () => settledTypes.hip4SettledEnvelopeSchema.parse(raw));
  blocksFit(`settled ${name}`, raw, settledTypes.HIP4_SETTLED_BLOCK_SCHEMAS, parseHip4Settled);
}
check("settled normal: the results by kind, by source, by day and by each grouping are the same results", () => {
  const { glance, days, breakdown, table } = settled("normal");
  const { results, byKind, bySource } = glance.data;
  assert.equal(byKind.yes + byKind.no + byKind.fraction, results);
  assert.equal(bySource.provider + bySource.detected, results);
  assert.equal(sum(days.data.points, (point) => point.yes + point.no + point.fraction), results);
  for (const rows of [breakdown.data.byDetail, breakdown.data.byCategory, breakdown.data.byDeployer]) assert.equal(sum(rows, (row) => row.results), results);
  assert.equal(table.data.total, results);
  for (const facet of Object.values(table.data.counts)) assert.equal(sum(Object.values(facet.values), (n) => n), facet.all);
});
check("settled: an instant only detected has no delay and is in no median; the unnamed fallback gives no row", () => {
  for (const name of ["normal", "filter-detail-price", "first-day"]) {
    const { glance, table } = settled(name);
    assert.ok(glance.data.delay.of <= glance.data.bySource.provider, `${name}: delays`);
    for (const row of table.data.rows) {
      if (row.settledAtSource === "detected") assert.equal(row.delayMs, null, `${name}: ${row.outcomeId}`);
      else assert.equal(row.uncertaintyMs, 0, `${name}: ${row.outcomeId}`);
      assert.notEqual(row.outcomeName, "Recurring Named Outcome", `${name}: ${row.outcomeId}`);
    }
  }
});
check("settled: a filter narrows the table and nothing else; a page past the last is served as the last", () => {
  const all = settled("normal");
  const filtered = settled("filter-category");
  assert.ok(filtered.table.data.total < all.table.data.total);
  assert.ok(filtered.table.data.rows.every((row) => row.category === "price"));
  for (const block of ["glance", "days", "awaiting", "breakdown"]) assert.deepEqual(filtered[block].data, all[block].data, block);
  const past = settled("page-past-last").table.data;
  assert.equal(past.page, Math.ceil(past.total / past.size));
});
check("settled: not modified, no copy, section off, unknown deployer, bad parameter", () => {
  assert.equal(recording("not-modified", "settled").response.status, 304);
  const missing = recording("503", "settled").response;
  assert.deepEqual([missing.status, missing.body.code], [503, "HIP4_SETTLED_UNAVAILABLE"]);
  const off = recording("section-off", "settled").response;
  assert.deepEqual([off.status, off.body.code], [503, "HIP4_DISABLED"]);
  const unknown = recording("unknown-deployer-404", "settled").response;
  assert.deepEqual([unknown.status, unknown.body.code], [404, "HIP4_DEPLOYER_UNKNOWN"]);
  assert.equal(recording("bad-parameter-400", "settled").response.status, 400);
});
check("settled: a block that drifts becomes unavailable, the others stay; a bad envelope throws", () => {
  const raw = settled("normal");
  const rows = structuredClone(raw.table.data.rows);
  delete rows[0].settledAtSource;
  const parsed = parseHip4Settled({ ...raw, table: { ...raw.table, data: { ...raw.table.data, rows } } });
  assert.deepEqual(parsed.table.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.glance.status, "ok");
  assert.throws(() => parseHip4Settled({ ...raw, asOf: "now" }));
});

// ---------------------------------------------------------------- GET /hip4/markets

const markets = (name) => recording(name, "markets").response.body.data;
const listedNames = ["normal", "collateral", "odds", "stale", "contexts-missing", "prices", "prices-none", "feed-off", "filter-category", "filter-deployer", "filter-deployer-none", "filter-awaiting", "filter-combined", "page-2", "sort-closes", "sort-title", "search-hit", "search-miss", "empty"];
for (const name of listedNames) {
  const raw = markets(name);
  check(`markets ${name}: envelope fits`, () => marketsTypes.hip4MarketsEnvelopeSchema.parse(raw));
  // The recordings of 2026-12-08 are from before `odds`: they stand for a back that does not send it yet.
  const { odds, ...before } = marketsTypes.HIP4_MARKETS_BLOCK_SCHEMAS;
  blocksFit(`markets ${name}`, raw, raw.odds ? { ...before, odds } : before, parseHip4Markets);
}
check("markets: the collateral of each day is optional: an older answer reads without it, a newer one keeps it", () => {
  const older = parseHip4Markets(markets("normal")).schedule;
  assert.equal(older.status, "ok");
  assert.ok(older.data.days.every((day) => day.collateralUsdc === undefined && day.collateralUnknown === undefined));
  const newer = parseHip4Markets(markets("collateral")).schedule.data;
  assert.ok(newer.days.every((day) => (day.collateralUsdc === null || typeof day.collateralUsdc === "number") && Number.isInteger(day.collateralUnknown) && day.collateralUnknown <= day.total));
});
check("markets: an answer without `odds` reads as a block that does not fit, and the others are kept", () => {
  const parsed = parseHip4Markets(markets("normal"));
  assert.deepEqual(parsed.odds.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.table.status, "ok");
});
check("markets odds: five strikes that agree in every ladder, strikes rising, no odds of an empty book", () => {
  const { rows } = markets("odds").odds.data;
  assert.ok(rows.length > 0);
  for (const { asset, points } of rows) {
    const line = points.filter((point) => point.inOrder);
    assert.ok(line.length >= 5, asset);
    points.forEach((point, index) => assert.ok(index === 0 || point.strike > points[index - 1].strike, asset));
    line.forEach((point, index) => assert.ok(index === 0 || point.mid <= line[index - 1].mid + 0.01, `${asset} ${point.strike}`));
    assert.ok(points.every((point) => point.mid !== 0.5), asset);
  }
});
check("markets odds: even odds and four chances in five, worked out again by hand on BTC", () => {
  const btc = markets("odds").odds.data.rows.find((row) => row.asset === "BTC");
  const at = (strike) => btc.points.find((point) => point.strike === strike).mid;
  const [low, high] = [at(48500), at(49500)];
  assert.ok(Math.abs(oddsModel.priceAtOdds(btc.points, 0.5) - (48500 + (1000 * (low - 0.5)) / (low - high))) < 1e-6);
  assert.equal(oddsModel.priceAtOdds(btc.points, 0.999), null);
  assert.deepEqual([oddsModel.betweenText(48642.4), oddsModel.betweenText(68.4837), oddsModel.betweenText(1557.4), oddsModel.betweenText(0.28248)], ["48,640", "68.48", "1,557", "0.2825"]);
});
check("markets: what the back does not build yet carries no data (the quotes, the sum of a question's prices)", () => {
  for (const name of listedNames) {
    const raw = markets(name);
    for (const [block, reason] of Object.entries(marketsTypes.HIP4_MARKETS_NOT_BUILT_BLOCKS)) {
      assert.deepEqual([raw[block].status, raw[block].data, raw[block].reasons], ["unavailable", null, [reason]], `${name}: ${block}`);
    }
    for (const row of raw.table.data.rows) assert.equal(row.sum?.value ?? null, null, `${name}: ${row.kind} ${row.id} carries a sum`);
  }
});
check("markets normal: live and awaiting part the listed markets; the schedule, the windows and the facets count the same ones", () => {
  const { glance, schedule, awaiting, table } = markets("normal");
  const g = glance.data;
  assert.equal(g.live.total + g.awaiting, g.marketsOpen.total);
  assert.equal(g.live.questions + g.live.isolated, g.live.total);
  assert.ok(g.closes.h1 <= g.closes.h24 && g.closes.h24 <= g.closes.d7);
  assert.equal(g.closes.d7 + g.closes.later + g.closes.noKey, g.live.total);
  const s = schedule.data;
  assert.equal(sum(s.days, (day) => day.total) + s.later.total + s.noKey.total, g.live.total);
  for (const day of [...s.days, s.later, s.noKey]) assert.equal(sum(Object.values(day.byCategory), (n) => n), day.total);
  for (let i = 1; i < s.days.length; i += 1) assert.equal(s.days[i].at - s.days[i - 1].at, 86_400_000, "consecutive days");
  assert.equal(awaiting.data.total, g.awaiting);
  for (let i = 1; i < awaiting.data.rows.length; i += 1) assert.ok(awaiting.data.rows[i].delayMs <= awaiting.data.rows[i - 1].delayMs, "the longest wait first");
  assert.equal(table.data.total, g.marketsOpen.total);
  for (const [name, facet] of Object.entries(table.data.counts)) {
    // The closing windows contain one another: they do not add up.
    if (name !== "closes") assert.equal(sum(Object.values(facet.values), (n) => n), facet.all, name);
  }
});
check("markets: a filter narrows the table and nothing else", () => {
  const all = markets("normal");
  for (const name of ["filter-category", "filter-deployer", "filter-awaiting", "filter-combined", "search-hit", "page-2", "sort-title"]) {
    const filtered = markets(name);
    for (const block of ["glance", "schedule", "awaiting"]) assert.deepEqual(filtered[block].data, all[block].data, `${name}: ${block}`);
  }
  assert.ok(markets("filter-category").table.data.rows.every((row) => row.category === "economy"));
  assert.ok(markets("filter-awaiting").table.data.rows.every((row) => row.status === "awaiting"));
  assert.equal(markets("page-2").table.data.page, 2);
});
check("markets: a price is the last trade, strictly between 0 and 1, or null with a reason", () => {
  for (const name of ["prices", "prices-none", "feed-off"]) {
    for (const row of markets(name).table.data.rows) {
      const { price } = row;
      if (price.value === null) assert.ok(price.reason !== null && price.kind === null, `${name}: ${row.kind} ${row.id}`);
      else assert.ok(price.kind === "last" && price.value > 0 && price.value < 1 && price.at !== null, `${name}: ${row.kind} ${row.id}`);
    }
  }
});
check("markets: not modified, no copy, section off, unknown deployer, bad parameter", () => {
  assert.equal(recording("not-modified", "markets").response.status, 304);
  const missing = recording("copy-missing-503", "markets").response;
  assert.deepEqual([missing.status, missing.body.code], [503, "HIP4_MARKETS_UNAVAILABLE"]);
  const off = recording("section-off", "markets").response;
  assert.deepEqual([off.status, off.body.code], [503, "HIP4_DISABLED"]);
  const unknown = recording("unknown-deployer-404", "markets").response;
  assert.deepEqual([unknown.status, unknown.body.code], [404, "HIP4_DEPLOYER_UNKNOWN"]);
  assert.equal(recording("bad-parameter-400", "markets").response.status, 400);
});
check("markets: a block that drifts becomes unavailable, the others stay; a bad envelope throws", () => {
  const raw = markets("normal");
  const rows = structuredClone(raw.table.data.rows);
  delete rows[0].status;
  const parsed = parseHip4Markets({ ...raw, table: { ...raw.table, data: { ...raw.table.data, rows } } });
  assert.deepEqual(parsed.table.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.glance.status, "ok");
  assert.throws(() => parseHip4Markets({ ...raw, asOf: "now" }));
});

// ---------------------------------------------------------------- GET /hip4/market/:kind/:id and its candles

const market = (name) => recording(name, "market").response.body.data;
const MARKET_PAGES = ["question-live", "question-priced", "question-recurring", "outcome-live", "outcome-awaiting", "outcome-settled", "settled-copy-missing", "named-as-question", "contexts-missing", "feed-off"];
const CANDLES = ["normal", "relay", "first", "stale", "unavailable", "awaiting", "settled"];

for (const name of MARKET_PAGES) {
  const raw = market(name);
  check(`market ${name}: envelope fits`, () => marketTypes.hip4MarketEnvelopeSchema.parse(raw));
  blocksFit(`market ${name}`, raw, marketTypes.HIP4_MARKET_BLOCK_SCHEMAS, parseHip4Market);
}
for (const name of CANDLES) {
  const raw = market(`candles-${name}`);
  check(`market candles ${name}: fits`, () => {
    marketTypes.hip4CandlesEnvelopeSchema.parse(raw);
    marketTypes.HIP4_CANDLES_BLOCK_SCHEMA.parse(raw.candles);
    assert.notDeepEqual(parseHip4Candles(raw).candles.reasons, [CONTRACT_MISMATCH]);
  });
}
check("market: the state rules of the page hold (no price and no sum after the close; a settled market has a result and nothing of the open one)", () => {
  for (const name of MARKET_PAGES) {
    const { head, outcomes, rules, result } = market(name);
    const prices = (outcomes.data?.rows ?? []).flatMap((row) => row.sides.map((side) => side.price));
    for (const price of prices) assert.ok(price.value === null ? price.reason !== null : price.value > 0 && price.value < 1 && price.at !== null, name);
    if (outcomes.data?.sum) assert.equal(outcomes.data.sum.value, null, name);
    if (head.data.state === "awaiting") assert.ok(prices.every((price) => price.value === null && price.reason === "HIP4_MARKET_CLOSED"), name);
    if (head.data.state === "settled") {
      assert.ok(outcomes.data === null && rules.data === null && result.data.rows.length > 0 && result.data.gone.length > 0, name);
    } else assert.ok(outcomes.data !== null && outcomes.data.rows.some((row) => row.outcomeId === outcomes.data.leadOutcomeId), name);
  }
});
check("market: the coins are those of the outcome, side 0 then side 1; the fallback is last", () => {
  for (const name of MARKET_PAGES) {
    const rows = market(name).outcomes.data?.rows ?? [];
    for (const row of rows) assert.deepEqual(row.sides.map((side) => side.coin), [`#${row.outcomeId * 10}`, `#${row.outcomeId * 10 + 1}`], name);
    assert.ok(rows.every((row, index) => !row.fallback || index === rows.length - 1), name);
  }
});
check("market: a named outcome is answered with its question; candles are hours, oldest first", () => {
  const named = market("named-as-question");
  assert.deepEqual([named.asked.kind, named.head.data.kind], ["outcome", "question"]);
  assert.ok(named.outcomes.data.rows.some((row) => row.outcomeId === named.asked.id));
  for (const name of CANDLES) {
    const rows = market(`candles-${name}`).candles.data?.rows ?? [];
    for (let i = 0; i < rows.length; i++) {
      const c = rows[i];
      assert.ok(c.t % 3_600_000 === 0 && c.h >= c.l && (i === 0 || c.t > rows[i - 1].t), `${name} ${i}`);
    }
  }
  assert.ok(market("candles-first").candles.reasons.includes("HIP4_CANDLES_NOT_READ"));
});
check("market: not modified, unknown, bad id, no copy, section off", () => {
  assert.equal(recording("not-modified", "market").response.status, 304);
  const unknown = recording("unknown-404", "market").response;
  assert.equal(unknown.status, 404);
  assert.ok(["HIP4_MARKET_UNKNOWN", "HIP4_OUTCOME_UNKNOWN"].includes(unknown.body.code));
  assert.equal(recording("bad-id-400", "market").response.status, 400);
  const missing = recording("copy-missing-503", "market").response;
  assert.deepEqual([missing.status, missing.body.code], [503, "HIP4_MARKET_UNAVAILABLE"]);
  const off = recording("section-off", "market").response;
  assert.deepEqual([off.status, off.body.code], [503, "HIP4_DISABLED"]);
  assert.equal(recording("candles-unknown-outcome-404", "market").response.status, 404);
});
check("market: a block that drifts becomes unavailable, the others stay; a bad envelope throws", () => {
  const raw = market("question-live");
  const parsed = parseHip4Market({ ...raw, rules: { ...raw.rules, data: { nonsense: true } } });
  assert.deepEqual(parsed.rules.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.outcomes.status, raw.outcomes.status);
  assert.throws(() => parseHip4Market({ ...raw, asked: null }));
});

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nhip4 contract: all checks passed");
