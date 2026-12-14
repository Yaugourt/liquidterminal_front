// Parses the answers the backend recorded (scripts/fixtures/hip3/*.json, copied from the API repo's recordings of
// 2026-12-07 and 2026-12-08: the overview ones are real, the history ones are SYNTHETIC because the daily sampler is not
// deployed in production yet) with the front's own copy of the contract (src/services/hip3/types.ts), so a drift
// between the two repos fails loudly.
// No test runner in the repo: run it with `pnpm run check:hip3-contract` (Node 22 strips types).
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readdirSync, readFileSync } from "node:fs";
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

const dir = path.resolve("src/services/hip3");
const types = await import(pathToFileURL(path.join(dir, "types.ts")).href);
const { parseHip3Overview, parseHip3History, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);

const fixtureDir = path.resolve("scripts/fixtures/hip3");
const fixture = (name) => JSON.parse(readFileSync(path.join(fixtureDir, name), "utf8")).data;
const files = readdirSync(fixtureDir).filter((name) => name.endsWith(".json"));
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

const blockNames = Object.keys(types.HIP3_OVERVIEW_BLOCK_SCHEMAS);
for (const name of files.filter((file) => file.startsWith("hip3-overview-"))) {
  const raw = fixture(name);
  check(`${name}: envelope fits`, () => types.hip3OverviewEnvelopeSchema.parse(raw));
  for (const block of blockNames) check(`${name}: ${block} fits its schema`, () => types.HIP3_OVERVIEW_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`${name}: parseHip3Overview keeps every block as the back sent it`, () => {
    const parsed = parseHip3Overview(raw);
    for (const block of blockNames) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
}

for (const name of files.filter((file) => file.startsWith("hip3-history-"))) {
  const raw = fixture(name);
  check(`${name}: answer fits its schema`, () => {
    types.hip3HistoryEnvelopeSchema.parse(raw);
    types.HIP3_HISTORY_BLOCK_SCHEMA.parse(raw.history);
  });
  check(`${name}: parseHip3History keeps the block as the back sent it`, () => {
    const parsed = parseHip3History(raw);
    assert.notEqual(parsed.history.reasons[0], CONTRACT_MISMATCH);
    assert.deepEqual(parsed.history, raw.history);
  });
}

const full = fixture("hip3-overview-full.json");
check("a block that drifts becomes unavailable, the others stay", () => {
  const broken = { ...full, glance: { ...full.glance, data: { nonsense: true } } };
  const parsed = parseHip3Overview(broken);
  assert.equal(parsed.glance.status, "unavailable");
  assert.equal(parsed.glance.data, null);
  assert.deepEqual(parsed.glance.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.byDex.status, full.byDex.status);
});
check("an envelope that drifts throws", () => {
  assert.throws(() => parseHip3Overview({ ...full, updatedAt: "now" }));
  assert.throws(() => parseHip3History({ range: "30d" }));
});
check("the overview's history block is the 30-day window of /hip3/history", () => {
  const history = fixture("hip3-history-30d.json").history;
  assert.equal(full.history.data.range, "30d");
  assert.equal(history.data.range, "30d");
  assert.deepEqual(Object.keys(full.history.data).sort(), Object.keys(history.data).sort());
});
check("every series is aligned on the days or empty with a reason", () => {
  for (const name of files.filter((file) => file.startsWith("hip3-history-") && fixture(file).history.data)) {
    const data = fixture(name).history.data;
    for (const series of [data.total, ...data.dexes]) {
      for (const key of ["volumeUsd", "oiUsd", "markets"]) {
        const aligned = series[key].length === data.days.length;
        assert.ok(aligned || (series[key].length === 0 && series.reason !== null), `${name}: ${series.dex ?? "total"}.${key}`);
      }
    }
  }
});
check("the DEX rows add up to the HIP-3 totals of the ribbon", () => {
  const rows = full.byDex.data.rows;
  const volume = rows.reduce((sum, row) => sum + (row.volumeUsd ?? 0), 0);
  assert.ok(Math.abs(volume - full.glance.data.volumeUsd) <= 1, `${volume} vs ${full.glance.data.volumeUsd}`);
  assert.equal(rows.filter((row) => row.status === "active").length, full.glance.data.dexes.active);
  assert.equal(full.halted.data.rows.length, full.glance.data.dexes.halted);
});
check("a halted DEX never has a made-up date", () => {
  for (const name of files.filter((file) => file.startsWith("hip3-overview-"))) {
    for (const row of fixture(name).halted.data?.rows ?? []) {
      assert.ok((row.haltedSince === null) === (row.haltedSinceReason !== null), `${name}: ${row.dex}`);
    }
  }
});

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nhip3 contract: all checks passed");
