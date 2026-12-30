// Parses the answers the backend recorded (scripts/fixtures/hip3/*.json, copied from the API repo's recordings of
// 2026-12-07 and 2026-12-08: the overview and DEXs ones are real, the history ones are SYNTHETIC because the daily sampler
// is not deployed in production yet; the DEX page's history, events, halted-since and empty-traders ones are SYNTHETIC too,
// the traders and DEX pages of 2026-12-07 and 2026-12-08 are real; the share ones, named -SYNTHETIC, are built from invented days) with the front's own copy of the contract (src/services/hip3/types.ts), so a drift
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
const dexsTypes = await import(pathToFileURL(path.join(dir, "dexs-types.ts")).href);
const dexTypes = await import(pathToFileURL(path.join(dir, "dex-types.ts")).href);
const auctionTypes = await import(pathToFileURL(path.join(dir, "auctions-types.ts")).href);
const { parseHip3Overview, parseHip3History, parseHip3Dexs, parseHip3Dex, parseHip3DexHistory, parseHip3DexTraders, parseHip3DexEvents, parseHip3DexRegistrations, parseHip3Auctions, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);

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

const dexBlockNames = Object.keys(dexsTypes.HIP3_DEXS_BLOCK_SCHEMAS);
for (const name of files.filter((file) => file.startsWith("hip3-dexs-"))) {
  const raw = fixture(name);
  check(`${name}: envelope fits`, () => dexsTypes.hip3DexsEnvelopeSchema.parse(raw));
  for (const block of dexBlockNames) check(`${name}: ${block} fits its schema`, () => dexsTypes.HIP3_DEXS_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`${name}: parseHip3Dexs keeps every block as the back sent it`, () => {
    const parsed = parseHip3Dexs(raw);
    for (const block of dexBlockNames) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`${name}: the blocks an older back does not send are read when there, and stay absent when not`, () => {
    const parsed = parseHip3Dexs(raw);
    for (const [block, schema] of Object.entries(dexsTypes.HIP3_DEXS_OPTIONAL_BLOCK_SCHEMAS)) {
      if (raw[block] === undefined) assert.ok(!(block in parsed), `${block} was made up`);
      else {
        schema.parse(raw[block]);
        assert.deepEqual(parsed[block], raw[block], block);
      }
    }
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

const dexsFull = fixture("hip3-dexs-full.json");
check("a DEXs block that drifts becomes unavailable, the others stay", () => {
  const broken = { ...dexsFull, registry: { ...dexsFull.registry, data: { nonsense: true } } };
  const parsed = parseHip3Dexs(broken);
  assert.equal(parsed.registry.status, "unavailable");
  assert.equal(parsed.registry.data, null);
  assert.deepEqual(parsed.registry.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.stake.status, dexsFull.stake.status);
  assert.throws(() => parseHip3Dexs({ ...dexsFull, updatedAt: "now" }));
});
check("the DEXs registry agrees with its ribbon and with the Overview", () => {
  const rows = dexsFull.registry.data.rows;
  const ribbon = dexsFull.ribbon.data;
  assert.equal(rows.filter((row) => row.status === "active").length, ribbon.dexes.active);
  assert.equal(rows.filter((row) => row.status === "halted").length, ribbon.dexes.halted);
  assert.equal(rows.reduce((sum, row) => sum + row.markets.live, 0), ribbon.markets.live);
  assert.equal(rows.reduce((sum, row) => sum + row.markets.listed, 0), ribbon.markets.listed);
  assert.deepEqual(
    rows.map((row) => [row.dex, row.volumeUsd, row.oiUsd]),
    full.byDex.data.rows.map((row) => [row.dex, row.volumeUsd, row.oiUsd]),
    "the same DEXs with the same volume and open interest as the Overview"
  );
});
check("the stake block counts each deployer once and adds up to the ribbon", () => {
  const rows = dexsFull.stake.data.rows;
  const addresses = rows.map((row) => row.address);
  assert.equal(new Set(addresses).size, addresses.length);
  assert.equal(addresses.length, dexsFull.ribbon.data.deployersDistinct);
  const sum = rows.reduce((total, row) => total + (row.stake?.delegatedHype ?? 0), 0);
  assert.ok(Math.abs(sum - dexsFull.ribbon.data.stakeHype) < 1e-6, `${sum} vs ${dexsFull.ribbon.data.stakeHype}`);
});
check("the growth block adds up: the total is the active DEXs, a halted DEX has no flow of its own", () => {
  const { total, rows } = dexsFull.growth.data;
  const active = rows.filter((row) => row.status === "active");
  assert.equal(active.reduce((sum, row) => sum + row.flow.growth.markets, 0), total.growth.markets);
  assert.equal(active.reduce((sum, row) => sum + row.flow.standard.markets, 0), total.standard.markets);
  for (const row of rows.filter((row) => row.status === "halted")) assert.equal(row.flow.growth.markets + row.flow.standard.markets, 0, row.dex);
});
check("every shared address serves two or more DEXs, as many as its roles say", () => {
  for (const row of dexsFull.addresses.data.rows) {
    assert.ok(row.dexes.length >= 2, row.address);
    assert.deepEqual([...new Set(row.roles.map((role) => role.dex))].sort(), [...row.dexes].sort(), row.address);
  }
});
check("limits off: no DEX cap, the fullest market is still known", () => {
  const off = fixture("hip3-dexs-limits-off.json");
  assert.ok(off.registry.data.rows.every((row) => row.cap === null));
  assert.equal(off.ribbon.data.fullestCaps, null);
  assert.ok(off.registry.data.rows.some((row) => row.fullestMarket !== null));
  assert.equal(off.ribbon.status, "partial");
});
check("registry copy missing: the stake block is unavailable and no stake is 0", () => {
  const missing = fixture("hip3-dexs-registry-copy-missing.json");
  assert.equal(missing.stake.status, "unavailable");
  assert.equal(missing.stake.data, null);
  assert.equal(missing.ribbon.data.stakeHype, null);
  assert.ok(missing.registry.data.rows.every((row) => row.stakeHype === null && row.netDepositUsd === null));
});

/* ------------------------------------------------------------------ */
/* The page of one DEX: /hip3/dexs/:dex and its history, traders, events, registrations */
/* ------------------------------------------------------------------ */

const dexPageBlocks = Object.keys(dexTypes.HIP3_DEX_BLOCK_SCHEMAS);
const dexPageFiles = files.filter((file) => file.startsWith("hip3-dex-") && !file.includes("-history-") && !file.includes("-traders"));
check("the DEX page fixtures are all there", () => {
  for (const wanted of ["hip3-dex-xyz-full.json", "hip3-dex-hyna-halted.json", "hip3-dex-mkts-one-market.json", "hip3-dex-xyz-limits-off.json", "hip3-dex-xyz-registry-copy-missing.json"]) {
    assert.ok(dexPageFiles.includes(wanted), wanted);
  }
});
for (const name of dexPageFiles) {
  const raw = fixture(name);
  check(`${name}: envelope fits`, () => dexTypes.hip3DexEnvelopeSchema.parse(raw));
  for (const block of dexPageBlocks) check(`${name}: ${block} fits its schema`, () => dexTypes.HIP3_DEX_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`${name}: parseHip3Dex keeps every block as the back sent it`, () => {
    const parsed = parseHip3Dex(raw);
    for (const block of dexPageBlocks) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`${name}: markets, identity and ribbon agree`, () => {
    const identity = raw.identity.data;
    const rows = raw.markets.data.rows;
    assert.equal(rows.length, identity.marketsListed);
    assert.equal(rows.filter((row) => row.status === "live").length, identity.marketsLive);
    assert.equal(rows.filter((row) => row.status === "halted").length, identity.marketsHalted);
    assert.ok(rows.every((row) => row.id === `${identity.dex}:${row.name}`), "every market id is dex:name");
    // The SYNTHETIC halted-since page is the live `para` page with its identity edited by hand: its figures are those of an active DEX.
    if (!name.includes("SYNTHETIC")) assert.equal(raw.ribbon.data.rank === null, identity.status === "halted", "a rank exists exactly for an active DEX");
    assert.ok((identity.haltedSince === null) === (identity.haltedSinceReason !== null || identity.status === "active"), "a halted DEX has a date or a reason");
    for (const row of name.includes("SYNTHETIC") ? [] : rows.filter((row) => row.status === "halted")) {
      assert.deepEqual([row.volumeUsd, row.oiUsd, row.feesUsd, row.trades], [0, 0, 0, 0], `${row.id}: a halted market has real zeros`);
      assert.deepEqual([row.markPx, row.oraclePx, row.fundingYr, row.gapBp, row.capUsedPct, row.category], [null, null, null, null, null, null], `${row.id}: and no price`);
    }
    const nearest = raw.caps.data.marketCaps.nearest.map((market) => market.usedPct);
    assert.deepEqual([...nearest].sort((a, b) => b - a), nearest, "the nearest caps are the fullest first");
    assert.equal(raw.settings.data.marketsListed, identity.marketsListed);
  });
}
const dexXyz = fixture("hip3-dex-xyz-full.json");
const dexHyna = fixture("hip3-dex-hyna-halted.json");
check("a DEX page block that drifts becomes unavailable, the others stay", () => {
  const broken = { ...dexXyz, markets: { ...dexXyz.markets, data: { nonsense: true } } };
  const parsed = parseHip3Dex(broken);
  assert.equal(parsed.markets.status, "unavailable");
  assert.equal(parsed.markets.data, null);
  assert.deepEqual(parsed.markets.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.roles.status, dexXyz.roles.status);
  assert.throws(() => parseHip3Dex({ ...dexXyz, updatedAt: "now" }));
});
check("the DEX page agrees with its row of the DEXs tab where the two are read together", () => {
  for (const [raw, code] of [[dexXyz, "xyz"], [dexHyna, "hyna"]]) {
    const row = dexsFull.registry.data.rows.find((candidate) => candidate.dex === code);
    assert.ok(row, code);
    assert.equal(raw.identity.data.status, row.status);
    assert.equal(raw.identity.data.marketsListed, row.markets.listed);
    assert.equal(raw.identity.data.deployer, row.deployer);
    assert.deepEqual(raw.identity.data.collateral, row.collateral);
  }
});
check("a halted DEX is a full page with its real zeros", () => {
  assert.equal(dexHyna.identity.data.status, "halted");
  assert.deepEqual([dexHyna.ribbon.data.volumeUsd, dexHyna.ribbon.data.oiUsd, dexHyna.ribbon.data.feesUsd, dexHyna.ribbon.data.trades], [0, 0, 0, 0]);
  assert.equal(dexHyna.ribbon.data.feeRateBp, null);
  assert.equal(dexHyna.oracle.data.markets, 0);
  assert.deepEqual(dexHyna.oracle.data.widest, []);
  assert.equal(dexHyna.identity.data.haltedSinceReason !== null, true);
  assert.equal(fixture("hip3-dex-para-halted-since-SYNTHETIC.json").identity.data.haltedSince !== null, true);
});
check("limits off: no DEX cap, the market caps are still there; registry copy missing: no stake, no net deposit", () => {
  const off = fixture("hip3-dex-xyz-limits-off.json");
  assert.equal(off.caps.data.dex, null);
  assert.equal(off.ribbon.data.cap, null);
  assert.equal(off.settings.data.szCapPerPerp, null);
  assert.ok(off.caps.data.marketCaps.nearest.length > 0);
  assert.deepEqual([off.caps.status, off.ribbon.status, off.settings.status], ["partial", "partial", "partial"]);
  const missing = fixture("hip3-dex-xyz-registry-copy-missing.json");
  assert.equal(missing.ribbon.data.stake, null);
  assert.equal(missing.ribbon.data.netDepositUsd, null);
  assert.equal(missing.settings.status, "partial");
});

const dexHistoryFiles = files.filter((file) => file.startsWith("hip3-dex-") && file.includes("-history-"));
for (const name of dexHistoryFiles) {
  const raw = fixture(name);
  check(`${name}: answer fits its schema`, () => {
    dexTypes.hip3DexHistoryEnvelopeSchema.parse(raw);
    dexTypes.HIP3_DEX_HISTORY_BLOCK_SCHEMA.parse(raw.history);
  });
  check(`${name}: parseHip3DexHistory keeps the block as the back sent it`, () => {
    const parsed = parseHip3DexHistory(raw);
    assert.notEqual(parsed.history.reasons[0], CONTRACT_MISMATCH);
    assert.deepEqual(parsed.history, raw.history);
  });
  check(`${name}: the series is aligned on the days or empty with a reason`, () => {
    const data = raw.history.data;
    assert.equal(data.series.dex, raw.dex);
    for (const key of ["volumeUsd", "oiUsd", "markets"]) {
      assert.ok(data.series[key].length === data.days.length || (data.series[key].length === 0 && data.series.reason !== null), key);
    }
  });
}
check("the DEX history shares its days with the section's history and its series is one of that view's", () => {
  const section = fixture("hip3-history-30d.json").history.data;
  const one = fixture("hip3-dex-xyz-history-30d.json").history.data;
  assert.deepEqual(one.days, section.days);
  assert.deepEqual(one.series, section.dexes.find((series) => series.dex === "xyz"));
});
check("a halted DEX with no row in the table has empty series, a reason and no zero to draw", () => {
  const cash = fixture("hip3-dex-cash-history-30d-no-rows.json").history;
  assert.equal(cash.status, "partial");
  assert.deepEqual(cash.reasons, ["HIP3_HISTORY_DEX_NO_ROWS"]);
  assert.deepEqual([cash.data.series.volumeUsd, cash.data.series.oiUsd, cash.data.series.markets], [[], [], []]);
  assert.equal(cash.data.series.figures.volume.totalUsd, null);
});

const tradersFiles = files.filter((file) => file.startsWith("hip3-dex-") && file.includes("-traders") && !file.includes("503"));
const ZERO = "0x0000000000000000000000000000000000000000";
for (const name of tradersFiles) {
  const raw = fixture(name);
  check(`${name}: answer fits its schema`, () => {
    dexTypes.hip3DexTradersEnvelopeSchema.parse(raw);
    dexTypes.HIP3_DEX_TRADERS_BLOCK_SCHEMA.parse(raw.traders);
  });
  check(`${name}: parseHip3DexTraders keeps the block as the back sent it`, () => {
    const parsed = parseHip3DexTraders(raw);
    assert.notEqual(parsed.traders.reasons[0], CONTRACT_MISMATCH);
    assert.deepEqual(parsed.traders, raw.traders);
  });
  check(`${name}: ranks only go up, volume only goes down, the zero address is flagged and nothing else is`, () => {
    const rows = raw.traders.data?.rows ?? [];
    for (let i = 1; i < rows.length; i += 1) {
      assert.ok(rows[i].rank > rows[i - 1].rank, "rank");
      assert.ok(rows[i].volumeUsd <= rows[i - 1].volumeUsd, "volume");
    }
    for (const row of rows) assert.equal(row.zeroAddress, row.address === ZERO, row.address);
    if (raw.traders.data) assert.equal(raw.traders.data.window, "rolling");
  });
}
check("the first trader of a one-market DEX can be the zero address, kept as the provider gives it", () => {
  const mkts = fixture("hip3-dex-mkts-traders.json").traders.data.rows;
  assert.equal(mkts[0].zeroAddress, true);
  assert.equal(mkts[0].rank, 1);
  assert.ok(fixture("hip3-dex-xyz-traders.json").traders.data.rows.some((row) => row.feesUsd < 0), "a trader with a negative fee stays negative");
});
check("traders off: an unavailable block with no data and no read time; stale and unread-row keep their rows", () => {
  const off = fixture("hip3-dex-xyz-traders-off.json");
  assert.equal(off.traders.status, "unavailable");
  assert.equal(off.traders.data, null);
  assert.equal(off.updatedAt, null);
  assert.equal(fixture("hip3-dex-xyz-traders-stale.json").traders.status, "stale");
  const unread = fixture("hip3-dex-xyz-traders-unread-row-SYNTHETIC.json").traders;
  assert.equal(unread.data.unreadRows, 1);
  assert.deepEqual(unread.data.rows.map((row) => row.rank), [1, 3, 4]);
});

const eventsFiles = files.filter((file) => file.startsWith("hip3-events-"));
for (const name of eventsFiles) {
  const raw = fixture(name);
  check(`${name}: answer fits its schema`, () => {
    dexTypes.hip3DexEventsEnvelopeSchema.parse(raw);
    dexTypes.HIP3_DEX_EVENTS_BLOCK_SCHEMA.parse(raw.events);
  });
  check(`${name}: parseHip3DexEvents keeps the block as the back sent it`, () => {
    const parsed = parseHip3DexEvents(raw);
    assert.notEqual(parsed.events.reasons[0], CONTRACT_MISMATCH);
    assert.deepEqual(parsed.events, raw.events);
  });
  check(`${name}: newest first, at most 50, a market row names its market and a DEX row none`, () => {
    const rows = raw.events.data?.rows ?? [];
    assert.ok(rows.length <= 50);
    for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i].time <= rows[i - 1].time, "newest first");
    for (const row of rows) assert.equal(row.scope === "market", row.market !== null, row.kind);
    if (raw.query.dex) assert.ok(rows.every((row) => row.dex.toLowerCase() === raw.query.dex.toLowerCase()));
  });
}
check("events: a journal not started says nothing and is partial, an empty list of a started one is ok", () => {
  const notStarted = fixture("hip3-events-journal-not-started.json").events;
  assert.equal(notStarted.status, "partial");
  assert.deepEqual(notStarted.reasons, ["HIP3_EVENTS_NOT_STARTED"]);
  assert.equal(notStarted.data.since, null);
  const empty = fixture("hip3-events-dex-vntl-empty.json").events;
  assert.equal(empty.status, "ok");
  assert.equal(empty.data.rows.length, 0);
  assert.notEqual(empty.data.since, null);
});

const registrationFiles = files.filter((file) => file.startsWith("hip3-registrations-"));
for (const name of registrationFiles) {
  const raw = fixture(name);
  check(`${name}: answer fits its schema and parses into a block`, () => {
    dexTypes.registrationsPageSchema.parse(raw);
    const block = parseHip3DexRegistrations(raw);
    assert.notEqual(block.reasons[0], CONTRACT_MISMATCH);
    assert.equal(block.status, raw.status);
    assert.equal(block.readAt, raw.readAt);
    assert.deepEqual(block.data.rows, raw.rows);
    assert.equal(block.data.total, raw.total);
  });
  check(`${name}: pages add up, a registered row has no cause and a failed one has`, () => {
    assert.equal(raw.pages, Math.ceil(raw.total / raw.pageSize));
    assert.ok(raw.rows.length <= raw.pageSize);
    for (const row of raw.rows) assert.equal(row.status === "failed", row.cause !== null, row.hash);
    for (let i = 1; i < raw.rows.length; i += 1) assert.ok(raw.rows[i].time <= raw.rows[i - 1].time, "newest first");
    if (raw.query.dex && raw.query.dex !== "none") assert.ok(raw.rows.every((row) => row.dex === raw.query.dex));
  });
}
check("registrations: a DEX with nothing in the window is an empty page with no page at all", () => {
  const empty = fixture("hip3-registrations-empty-dex-window.json");
  assert.deepEqual([empty.total, empty.pages, empty.rows.length], [0, 0, 0]);
  assert.equal(parseHip3DexRegistrations(empty).data.rows.length, 0);
  assert.equal(parseHip3DexRegistrations({ ...empty, readAt: "now" }).status, "unavailable");
});

const auctionBlockNames = Object.keys(auctionTypes.HIP3_AUCTIONS_BLOCK_SCHEMAS);
const auctionFiles = files.filter((file) => file.startsWith("hip3-auctions-"));
for (const name of auctionFiles) {
  const raw = fixture(name);
  check(`${name}: envelope fits`, () => auctionTypes.hip3AuctionsEnvelopeSchema.parse(raw));
  for (const block of auctionBlockNames) check(`${name}: ${block} fits its schema`, () => auctionTypes.HIP3_AUCTIONS_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`${name}: parseHip3Auctions keeps every block as the back sent it`, () => {
    const parsed = parseHip3Auctions(raw);
    for (const block of auctionBlockNames) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`${name}: data is null exactly when a block is unavailable`, () => {
    for (const block of auctionBlockNames) assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
  });
  check(`${name}: history newest first, an expired slot has no price and no wait, a cleared one has a price`, () => {
    const rows = raw.history.data?.rows ?? [];
    for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i].startedAt < rows[i - 1].startedAt, "newest first");
    for (const row of rows) {
      assert.equal(row.status === "closed", row.clearedPriceHype !== null, String(row.startedAt));
      if (row.status === "expired") assert.equal(row.takenAfterS, null);
    }
  });
}
for (const name of auctionFiles) {
  const raw = fixture(name);
  check(`${name}: the block an older back does not send is read when there, and stays absent when not`, () => {
    const parsed = parseHip3Auctions(raw);
    for (const [block, schema] of Object.entries(auctionTypes.HIP3_AUCTIONS_OPTIONAL_BLOCK_SCHEMAS)) {
      if (raw[block] === undefined) assert.ok(!(block in parsed), `${block} was made up`);
      else {
        schema.parse(raw[block]);
        assert.deepEqual(parsed[block], raw[block], block);
      }
    }
  });
}
check("auctions: the current block of the answer is the auction block of the overview", () => {
  const auction = fixture("hip3-overview-full.json").auction;
  const current = fixture("hip3-auctions-default.json").current;
  assert.deepEqual(current.data, auction.data);
});
check("auctions: a window moves byDex and causes only, a history size moves nothing the recording holds beyond its 20 slots", () => {
  const base = fixture("hip3-auctions-default.json");
  for (const name of ["hip3-auctions-window-30d.json", "hip3-auctions-window-90d.json"]) {
    const other = fixture(name);
    for (const block of ["ribbon", "current", "history"]) assert.deepEqual(other[block], base[block], `${name} ${block}`);
    assert.notDeepEqual(other.byDex, base.byDex);
  }
  for (const name of ["hip3-auctions-history-50.json", "hip3-auctions-history-100.json"]) assert.deepEqual(fixture(name).history.data.rows, base.history.data.rows);
});
check("auctions: a bad answer becomes unavailable blocks, a bad envelope throws", () => {
  const base = fixture("hip3-auctions-default.json");
  const parsed = parseHip3Auctions({ ...base, history: { ...base.history, data: { nonsense: true } } });
  assert.deepEqual(parsed.history.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.current.status, "ok");
  assert.throws(() => parseHip3Auctions({ ...base, updatedAt: "now" }));
});

// `GET /hip3/share`: every fixture is SYNTHETIC (built by the API repo's own builders from invented days: the hourly
// table behind it holds no recording here), so these checks hold the contract and the arithmetic, not any figure.
const shareTypes = await import(pathToFileURL(path.join(dir, "share-types.ts")).href);
const { parseHip3Share } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);
const shareMath = await import(pathToFileURL(path.resolve("src/components/sections/hip3/overview/shareMath.ts")).href);

const shareFiles = files.filter((file) => file.startsWith("hip3-share-"));
for (const name of shareFiles) {
  const raw = fixture(name);
  check(`${name}: named and noted as synthetic`, () => {
    assert.ok(name.endsWith("-SYNTHETIC.json"));
    assert.match(JSON.parse(readFileSync(path.join(fixtureDir, name), "utf8")).note, /^SYNTHETIC/);
  });
  check(`${name}: parseHip3Share keeps both blocks as the back sent them`, () => {
    shareTypes.hip3ShareEnvelopeSchema.parse(raw);
    const parsed = parseHip3Share(raw);
    for (const block of ["share", "mix"]) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
      assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
    }
  });
  check(`${name}: a day is one UTC day, aligned on every series, and a gap is null on both sides, never 0`, () => {
    const share = raw.share.data;
    if (share) {
      for (let i = 1; i < share.days.length; i += 1) assert.equal(Date.parse(share.days[i]) - Date.parse(share.days[i - 1]), 86_400_000, share.days[i]);
      for (const measure of [share.volume, share.openInterest]) {
        for (const key of ["hip3Usd", "totalUsd", "gap"]) assert.equal(measure[key].length, share.days.length, key);
        share.days.forEach((day, i) => {
          const gap = measure.gap[i] !== null;
          assert.equal(measure.hip3Usd[i] === null, gap, day);
          assert.equal(measure.totalUsd[i] === null, gap, day);
          if (!gap) assert.ok(measure.hip3Usd[i] > 0 && measure.hip3Usd[i] < measure.totalUsd[i], day);
        });
      }
    }
    const mix = raw.mix.data;
    if (mix) {
      assert.deepEqual(mix.days, share.days.slice(-mix.days.length), "the mix days are the last days of the share");
      mix.days.forEach((day, i) => {
        const gap = mix.gap[i] !== null;
        assert.equal(mix.totalUsd[i] === null, gap, day);
        for (const category of mix.categories) assert.equal(category.volumeUsd[i] === null, gap, `${day} ${category.key}`);
        if (!gap) assert.ok(Math.abs(mix.categories.reduce((sum, category) => sum + category.volumeUsd[i], 0) - mix.totalUsd[i]) < 1, `${day}: the categories add up to the total`);
      });
      // The same volume, counted by category and by side, one day.
      const offset = share.days.length - mix.days.length;
      mix.totalUsd.forEach((total, i) => assert.equal(total, share.volume.totalUsd[offset + i], mix.days[i]));
    }
  });
}
check("share: the day compared with is the same weekday, four weeks before when there is one", () => {
  const all = Array.from({ length: 40 }, (_, i) => i);
  assert.equal(shareMath.compareIndex(all, 39), 39 - 28);
  // A young record: the oldest same weekday there is.
  assert.equal(shareMath.compareIndex(all.slice(0, 20), 19), 5);
  // A hole four weeks back: the nearest same weekday, the older one on a tie.
  assert.equal(shareMath.compareIndex(all.map((v) => (v === 11 ? null : v)), 39), 4);
  assert.equal(shareMath.compareIndex(all.slice(0, 7), 6), null);
  assert.equal(shareMath.compareIndex([null, 1, 1, 1, 1, 1, 1, 1], 7), null);
});
check("share: the lines of the full fixture have no point exactly on its two bad days, and the legend counts them", () => {
  const data = fixture("hip3-share-full-SYNTHETIC.json").share.data;
  const view = shareMath.shareView(data);
  assert.equal(view.volume.filter((value) => value === null).length, 2);
  assert.deepEqual(shareMath.gapCounts(data.volume.gap, data.openInterest.gap), { notSampled: 1, missing: 1 });
  const { last, before } = shareMath.shareChange(view.days, view.volume);
  assert.equal(Date.parse(last.day) - Date.parse(before.day), 28 * 86_400_000);
  assert.equal(shareMath.shareOf(1, 0), null);
  assert.equal(shareMath.shareOf(null, 10), null);
  assert.equal(shareMath.axisShare(0.025), "2.5%");
});
check("share: an empty table is two unavailable blocks, a bad block leaves the other", () => {
  assert.equal(parseHip3Share(fixture("hip3-share-empty-table-SYNTHETIC.json")).share.status, "unavailable");
  const base = fixture("hip3-share-full-SYNTHETIC.json");
  const parsed = parseHip3Share({ ...base, mix: { ...base.mix, data: { nonsense: true } } });
  assert.deepEqual(parsed.mix.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.share.status, base.share.status);
  assert.deepEqual(parseHip3Share({ updatedAt: 1 }).share.reasons, [CONTRACT_MISMATCH]);
  assert.throws(() => parseHip3Share({ ...base, updatedAt: "now" }));
});

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nhip3 contract: all checks passed");
