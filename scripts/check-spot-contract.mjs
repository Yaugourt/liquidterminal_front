// Parses the answers the backend recorded for GET /spot/overview and GET /spot/markets (scripts/fixtures/spot/*.json, copied
// from the API repo's recordings: the real builders over Hyperliquid's own answers) with the front's own copy of the
// contract (src/services/spot/types.ts, markets-types.ts), so a drift between the two repos fails loudly. It also adds up
// the figures of the recorded answers and fails on a reason code the page has no words for.
// The markets states other than `markets.json` keep the first 5 rows of `pairs` only (their `reduced` field says so).
// No test runner in the repo: run it with `pnpm run check:spot-contract` (Node 22 strips types).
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

const load = (file) => import(pathToFileURL(path.resolve(file)).href);
const types = await load("src/services/spot/types.ts");
const markets = await load("src/services/spot/markets-types.ts");
const { parseSpotOverview, parseSpotMarkets, CONTRACT_MISMATCH } = await load("src/services/spot/parse.ts");
const { SPOT_REASON_TEXT } = await load("src/components/sections/spot/shared/reasons.ts");

const fixtureDir = path.resolve("scripts/fixtures/spot");
/** The `data` of a recording, whether it keeps the request and the response around the body or not. */
const answer = (name) => {
  const file = JSON.parse(readFileSync(path.join(fixtureDir, `${name}.json`), "utf8"));
  return (file.response?.body ?? file).data;
};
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

const names = readdirSync(fixtureDir).filter((file) => file.endsWith(".json")).map((file) => file.slice(0, -5)).sort();
const overviewNames = names.filter((name) => name.startsWith("overview"));
const marketsNames = names.filter((name) => name.startsWith("markets"));
check("the normal answers are recorded", () => assert.ok(overviewNames.includes("overview") && marketsNames.includes("markets")));

/** What both routes owe the page: each block fits, is kept as sent, and says why it is not whole. */
function checkBlocks(name, raw, envelope, schemas, parse) {
  const blockNames = Object.keys(schemas);
  check(`${name}: envelope fits`, () => envelope.parse(raw));
  for (const block of blockNames) check(`${name}: ${block} fits its schema`, () => schemas[block].parse(raw[block]));
  check(`${name}: the parser keeps every block as the back sent it`, () => {
    const parsed = parse(raw);
    for (const block of blockNames) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`${name}: data is null exactly when a block is unavailable`, () => {
    for (const block of blockNames) assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
  });
  check(`${name}: every reason code has words on the page`, () => {
    for (const block of blockNames) for (const code of raw[block].reasons) assert.ok(SPOT_REASON_TEXT[code], `${block}: ${code}`);
  });
}

for (const name of marketsNames) {
  const raw = answer(name);
  checkBlocks(name, raw, markets.spotMarketsEnvelopeSchema, markets.SPOT_MARKETS_BLOCK_SCHEMAS, parseSpotMarkets);
  check(`${name}: a figure is null exactly when it has a reason`, () => {
    for (const row of raw.pairs.data?.rows ?? []) {
      assert.equal(row.price === null, row.priceReason !== null, `${row.coin} price`);
      assert.equal(row.change24h === null, row.changeReason !== null, `${row.coin} change`);
      assert.equal(row.volume24h === null, row.volumeReason !== null, `${row.coin} volume`);
    }
    for (const row of raw.books.data?.rows ?? []) {
      if (row.reason !== null) assert.ok(row.spreadBp === null && row.depthUsd === null && row.costBp === null && row.costReason === null, `${row.coin} without a book`);
      else assert.equal(row.costBp === null, row.costReason !== null, `${row.coin} cost`);
      assert.equal(row.depthReason !== null, row.depthUsd === 0, `${row.coin} depth of 0`);
    }
  });
  check(`${name}: the days are in order, complete, and hold one figure per series`, () => {
    const days = raw.days.data;
    if (!days) return;
    assert.ok(days.pairsRead <= days.pairsTotal);
    assert.equal(days.restPairs, days.pairsRead - days.series.length);
    for (const [i, point] of days.points.entries()) {
      assert.equal(point.series.length, days.series.length);
      if (i > 0) assert.ok(point.at > days.points[i - 1].at, "oldest first");
    }
    assert.ok(days.points.at(-1).at + 86_400_000 <= raw.asOf, "no day in progress");
  });
}

const near = (a, b, label) => assert.ok(Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 1e-9), `${label}: ${a} != ${b}`);
const total = (rows, value) => rows.reduce((sum, row) => sum + value(row), 0);
const whole = answer("markets");
check("markets: the ribbon, the brackets and the rows give the same totals", () => {
  const g = whole.glance.data;
  const rows = whole.pairs.data.rows;
  const b = whole.brackets.data;
  assert.equal(rows.length, g.pairs.total);
  assert.equal(g.pairs.traded, rows.filter((row) => row.traded === true).length);
  assert.equal(g.pairs.idle, rows.filter((row) => row.traded === false).length);
  assert.equal(g.pairs.withoutPrice, rows.filter((row) => row.price === null).length);
  assert.equal(g.pairs.withPrice + g.pairs.withoutPrice, g.pairs.total);
  near(total(rows, (row) => row.volume24h ?? 0), g.volume24h, "volume");
  near(total(b.rows, (row) => row.volume24h), g.volume24h, "brackets volume");
  assert.equal(total(b.rows, (row) => row.pairs) + b.unpricedPairs, g.pairs.traded);
  assert.equal(total(b.rows.filter((row) => row.minUsd >= g.large.minVolumeUsd), (row) => row.pairs), g.large.pairs);
  near(total(b.rows.filter((row) => row.minUsd >= g.large.minVolumeUsd), (row) => row.volume24h), g.large.volume24h, "large pairs");
  assert.equal(b.pricedNoTrade, rows.filter((row) => row.traded === false && row.price !== null).length);
});
check("markets: the books are the most traded pairs, and their summary adds up", () => {
  const { rows, summary, rules } = whole.books.data;
  assert.ok(rows.length <= rules.pairs);
  for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i].volume24h <= rows[i - 1].volume24h, "order");
  const read = rows.filter((row) => row.spreadBp !== null);
  const tight = read.filter((row) => row.spreadBp < rules.tightBp);
  assert.equal(summary.pairsRead, read.length);
  assert.equal(summary.tight.pairs, tight.length);
  near(summary.volume24h, total(read, (row) => row.volume24h), "volume read");
  near(summary.tight.volume24h, total(tight, (row) => row.volume24h), "tight volume");
  assert.equal(summary.cannotAbsorb, read.filter((row) => row.costBp === null).length);
  assert.equal(summary.tightest.spreadBp, Math.min(...read.map((row) => row.spreadBp)));
  assert.equal(summary.widest.spreadBp, Math.max(...read.map((row) => row.spreadBp)));
});

for (const name of overviewNames) {
  const raw = answer(name);
  checkBlocks(name, raw, types.spotOverviewEnvelopeSchema, types.SPOT_OVERVIEW_BLOCK_SCHEMAS, parseSpotOverview);
  check(`${name}: a market cap is null exactly when it has a reason`, () => {
    for (const row of raw.tokens.data?.rows ?? []) assert.equal(row.marketCap.usd === null, row.marketCap.reason !== null, row.token.name);
  });
  check(`${name}: the lists add up (movers counted, days in order and complete, pairs held within the pairs)`, () => {
    for (const floor of raw.movers.data?.floors ?? []) {
      assert.equal(floor.counted, floor.up + floor.down + floor.flat);
      for (let i = 1; i < floor.gainers.length; i += 1) assert.ok(floor.gainers[i].change24h <= floor.gainers[i - 1].change24h, "gainers");
      for (let i = 1; i < floor.losers.length; i += 1) assert.ok(floor.losers[i].change24h >= floor.losers[i - 1].change24h, "losers");
    }
    const days = raw.days.data;
    if (days) {
      assert.ok(days.pairsRead <= days.pairsTotal);
      for (let i = 1; i < days.points.length; i += 1) assert.ok(days.points[i].at > days.points[i - 1].at, "oldest first");
      const last = days.points.at(-1);
      if (last) assert.ok(last.at + 86_400_000 <= raw.asOf, "no day in progress");
    }
  });
}

const normal = answer("overview");
check("overview: the ribbon adds up (active within all pairs, shares are of the volume)", () => {
  const g = normal.glance.data;
  assert.ok(g.pairs.active <= g.pairs.total && g.tokens.withPair <= g.tokens.total);
  near(g.hype.share, g.hype.volume24h / g.volume24h, "HYPE share");
  near(g.top5.share, g.top5.volume24h / g.volume24h, "top 5 share");
});
check("overview: the tokens are the largest first and their shares run up to the total", () => {
  const t = normal.tokens.data;
  let cumulative = 0;
  t.rows.forEach((row, index) => {
    if (index > 0) assert.ok(row.volume24h <= t.rows[index - 1].volume24h, "order");
    cumulative += row.share;
    near(row.cumulativeShare, cumulative, `cumulative ${row.token.name}`);
  });
  near(t.share, cumulative, "total share");
  assert.equal(t.verifiedCaps, t.rows.filter((row) => row.marketCap.usd !== null).length);
});
check("overview: the quote assets make the whole volume", () => {
  near(normal.quotes.data.rows.reduce((sum, row) => sum + row.volume24h, 0), normal.glance.data.volume24h, "quotes");
});
check("overview: the slot of the auction ends after it starts and has one price or one sale", () => {
  const a = normal.auction.data;
  assert.ok(a.endAt > a.startAt);
  assert.ok((a.priceHype === null) !== (a.soldHype === null) || a.priceHype === null);
});

console.log(failures.length === 0 ? `\n${names.length} recorded answers fit the contract.` : `\n${failures.length} failed.`);
process.exit(failures.length === 0 ? 0 : 1);
