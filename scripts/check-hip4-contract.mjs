// Parses the answers the backend recorded for GET /hip4/overview (scripts/fixtures/hip4/overview-*.json, copied from the
// API repo's recordings of 2026-12-07: the real router, services and pure code called in process; the inputs are
// Hyperliquid's own answers of 08:56:47 UTC, the clock is set to that moment, Redis is a fake) with the front's own copy of
// the contract (src/services/hip4/types.ts), so a drift between the two repos fails loudly.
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
const { parseHip4Overview, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);

const fixtureDir = path.resolve("scripts/fixtures/hip4");
/** The recording: the request, the clock, and the response the route gave (status, headers, body). */
const recording = (name) => JSON.parse(readFileSync(path.join(fixtureDir, `overview-${name}.json`), "utf8"));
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

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nhip4 contract: all checks passed");
