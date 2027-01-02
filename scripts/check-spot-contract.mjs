// Parses the answers the backend recorded for GET /spot/overview, /spot/markets, /spot/tokens, /spot/launches,
// /spot/token/:index and its candles, and /spot/order-flow (scripts/fixtures/spot/*.json, copied
// from the API repo's recordings: the real builders over Hyperliquid's own answers) with the front's own copy of the
// contract (src/services/spot/types.ts, markets-types.ts, tokens-types.ts, launches-types.ts, token-types.ts, order-flow-types.ts), so a drift between the two repos fails loudly. It also adds up
// the figures of the recorded answers and fails on a reason code the page has no words for.
// The states other than `markets.json`, `tokens.json` and `launches.json` keep the first 5 rows of their long list only (their `reduced`
// field says so). `order-flow-large-made-up.json` holds made-up large trades, to lay out a full list: never a published figure.
// `markets-breadth.json` is `markets.json` with the `days` and `breadth` of a later reading (its `mixed` field says so).
// The other recorded answers are from a back that did not send it, which the page must take.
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
const tokens = await load("src/services/spot/tokens-types.ts");
const token = await load("src/services/spot/token-types.ts");
const launches = await load("src/services/spot/launches-types.ts");
const orderFlow = await load("src/services/spot/order-flow-types.ts");
const { parseSpotOverview, parseSpotMarkets, parseSpotTokens, parseSpotLaunches, parseSpotToken, parseSpotCandles, parseSpotOrderFlow, CONTRACT_MISMATCH } = await load("src/services/spot/parse.ts");
const { SPOT_REASON_TEXT } = await load("src/components/sections/spot/shared/reasons.ts");
const breadthModel = await load("src/components/sections/spot/markets/breadth.ts");
const { priceClasses } = await load("src/components/sections/spot/launches/priceOutcomes.ts");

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
const tokensNames = names.filter((name) => name.startsWith("tokens"));
const launchesNames = names.filter((name) => name.startsWith("launches"));
const orderFlowNames = names.filter((name) => name.startsWith("order-flow"));
const candleNames = names.filter((name) => name.startsWith("token-candles-"));
const tokenNames = names.filter((name) => name.startsWith("token-") && !name.startsWith("token-candles-"));
check("the normal answers are recorded", () => assert.ok(overviewNames.includes("overview") && marketsNames.includes("markets") && tokensNames.includes("tokens") && launchesNames.includes("launches") && tokenNames.includes("token-hype") && candleNames.includes("token-candles-1h") && orderFlowNames.includes("order-flow")));

/** What every route owes the page: each block fits, is kept as sent, and says why it is not whole. */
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

check("markets: an answer without the breadth is read as before, a breadth that does not fit is unavailable", () => {
  assert.equal("breadth" in parseSpotMarkets(answer("markets")), false);
  assert.equal(parseSpotMarkets({ ...answer("markets"), breadth: { status: "ok" } }).breadth.reasons[0], CONTRACT_MISMATCH);
});

check("markets-breadth: the breadth fits, is kept as sent, and holds the days of the volume by pair", () => {
  const raw = answer("markets-breadth");
  assert.deepEqual(parseSpotMarkets(raw).breadth, raw.breadth);
  assert.deepEqual(raw.breadth.data.points.map((point) => point.at), raw.days.data.points.map((point) => point.at));
  for (const point of raw.breadth.data.points) assert.ok(point.topShare > 0 && point.topShare <= 1);
});

check("markets: the figures of the breadth are the medians of each 30 days, a day not read left out", () => {
  const data = structuredClone(answer("markets-breadth").breadth.data);
  const gap = data.points.at(-1);
  Object.assign(gap, { pairsAbove: null, topShare: null });
  const facts = breadthModel.breadthFacts(data);
  const middle = (list) => {
    const sorted = [...list].sort((a, b) => a - b);
    return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
  };
  const recent = data.points.slice(30, 59);
  const before = data.points.slice(0, 30);
  assert.equal(facts.unread, 1);
  assert.equal(facts.last.at, data.points.at(-2).at);
  assert.equal(facts.halves.recent.pairsAbove, middle(recent.map((point) => point.pairsAbove)));
  assert.equal(facts.halves.before.topShare, middle(before.map((point) => point.topShare)));
  assert.equal(breadthModel.breadthFacts({ ...data, points: data.points.slice(-30) }).halves, null, "one half is not compared with nothing");
  assert.deepEqual(breadthModel.breadthMarks(60), [14, 29, 44, 59]);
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

for (const name of tokensNames) {
  const raw = answer(name);
  checkBlocks(name, raw, tokens.spotTokensEnvelopeSchema, tokens.SPOT_TOKENS_BLOCK_SCHEMAS, parseSpotTokens);
  check(`${name}: a figure is null exactly when it has a reason, and the holder facts go together`, () => {
    for (const row of raw.tokens.data?.rows ?? []) {
      for (const [figure, reason] of [["volume24h", "volumeReason"], ["price", "priceReason"], ["supply", "supplyReason"], ["marketCap", "capReason"], ["deployer", "deployerReason"]]) {
        assert.equal(row[figure] === null, row[reason] !== null, `${row.name} ${figure}`);
      }
      const facts = [row.holderAddress, row.holderShare, row.holderIsSystem, row.heldOutside, row.systemHeld, row.holderListAt];
      assert.ok(facts.every((fact) => fact === null) || facts.every((fact) => fact !== null), `${row.name} holder facts`);
    }
  });
}

const all = answer("tokens");
const rows = all.tokens.data.rows;
const volumeOf = (list) => total(list, (row) => row.volume24h ?? 0);
const base = rows.filter((row) => row.basePairs > 0);
check("tokens: the ribbon counts the rows", () => {
  const g = all.glance.data;
  assert.equal(g.tokens.total, rows.length);
  assert.equal(g.tokens.withPair, rows.filter((row) => row.pairs > 0).length);
  assert.equal(g.base.total, base.length);
  assert.equal(g.base.traded, rows.filter((row) => row.volume24h > 0).length);
  assert.equal(g.holderLists.read, rows.filter((row) => row.holderShare !== null).length);
  assert.equal(g.bridged.tokens, rows.filter((row) => row.bridged === true).length);
  assert.equal(g.deployers.tokens, rows.filter((row) => row.deployer !== null).length);
  assert.equal(g.deployers.addresses, new Set(rows.flatMap((row) => row.deployer ?? [])).size);
});
check("tokens: every base token is in one basis, and the bases make the whole volume", () => {
  const b = all.basis.data;
  for (const row of b.rows) {
    const held = base.filter((token) => (token.capReason ?? "verified") === row.basis);
    assert.equal(row.tokens, held.length, row.basis);
    near(row.volume24h, volumeOf(held), row.basis);
  }
  assert.equal(total(b.rows, (row) => row.tokens), base.length);
  near(total(b.rows, (row) => row.share), 1, "shares");
});
check("tokens: the bridged panel and the deployers add up the rows", () => {
  const bridged = rows.filter((row) => row.bridged === true);
  near(all.bridged.data.volume24h, volumeOf(bridged), "bridged volume");
  for (const deployer of all.deployers.data.rows) {
    const theirs = rows.filter((row) => row.deployer === deployer.address);
    assert.equal(deployer.tokens, theirs.length, deployer.address);
    assert.equal(deployer.baseTokens, theirs.filter((row) => row.basePairs > 0).length, deployer.address);
    near(deployer.volume24h, volumeOf(theirs), deployer.address);
  }
});

/** A figure is null exactly when its reason is not. */
const paired = (row, figure, reason, label) => assert.equal(row[figure] === null, row[reason] !== null, `${label} ${figure}`);
for (const name of tokenNames) {
  const raw = answer(name);
  checkBlocks(name, raw, token.spotTokenPageEnvelopeSchema, token.SPOT_TOKEN_BLOCK_SCHEMAS, parseSpotToken);
  check(`${name}: the head, the pairs and the trades agree`, () => {
    const head = raw.head.data;
    if (!head) return;
    paired(head, "price", "priceReason", "head");
    paired(head, "volume24h", "volumeReason", "head");
    assert.equal(head.marketCap.usd === null, head.marketCap.reason !== null, "cap");
    const pairs = raw.pairs.data?.rows;
    if (pairs) {
      assert.equal(pairs.length, head.basePairs, "pairs");
      assert.equal(head.pair, pairs[0]?.coin ?? null, "the most traded pair");
      for (let i = 1; i < pairs.length; i += 1) assert.ok((pairs[i].volume24h ?? 0) <= (pairs[i - 1].volume24h ?? 0), "most traded first");
      if (head.volume24h !== null) near(total(pairs, (row) => row.volume24h ?? 0), head.volume24h, "volume of the pairs");
      for (const pair of pairs) {
        paired(pair, "price", "priceReason", pair.coin);
        paired(pair, "change24h", "changeReason", pair.coin);
        paired(pair, "volume24h", "volumeReason", pair.coin);
        if (pair.book.reason !== null) assert.ok(pair.book.spreadBp === null && pair.book.depthUsd === null && pair.book.costBp === null, `${pair.coin} without a book`);
      }
    }
    const trades = raw.trades.data;
    if (trades && pairs) {
      assert.deepEqual(trades.rows.map((row) => row.coin), pairs.map((row) => row.coin), "one list per pair");
      for (const row of trades.rows) {
        assert.ok(row.trades.length <= trades.perPair, row.coin);
        for (let i = 1; i < row.trades.length; i += 1) assert.ok(row.trades[i].time <= row.trades[i - 1].time, "newest first");
      }
    }
    const quoted = raw.quoteOf.data;
    if (quoted) assert.ok(quoted.rows.length <= quoted.pairs && quoted.traded <= quoted.pairs && quoted.pairs === head.quotePairs, "quote of");
  });
  check(`${name}: supply, origin and perpetual give a reason for what is missing`, () => {
    const supply = raw.supply.data;
    if (supply) paired(supply, "circulating", "circulatingReason", "supply");
    const origin = raw.origin.data;
    if (origin) {
      paired(origin, "deployer", "deployerReason", "origin");
      assert.equal(origin.deployGas === null, origin.deployGasUnit === null, "gas and its unit");
    }
    const perp = raw.perp.data?.perp;
    if (perp) {
      paired(perp, "gap", "gapReason", "perp");
      if (perp.gap !== null) assert.ok(Math.abs(perp.gap) <= raw.perp.data.maxGap, "a gap over the limit is not given");
    }
  });
}

for (const name of launchesNames) {
  const raw = answer(name);
  checkBlocks(name, raw, launches.spotLaunchesEnvelopeSchema, launches.SPOT_LAUNCHES_BLOCK_SCHEMAS, parseSpotLaunches);
  check(`${name}: a sale gives a token or says why, and its volume a figure or why`, () => {
    const refs = [raw.auction.data?.slotSale, raw.auction.data?.lastSale, ...(raw.slots.data?.rows ?? []).map((row) => row.sale)];
    for (const ref of refs) if (ref) assert.equal(ref.token === null, ref.tokenReason !== null, "sale reference");
    for (const row of raw.sales.data?.rows ?? []) {
      assert.equal(row.token === null, row.tokenReason !== null, `sale ${row.at} token`);
      assert.equal(row.outcome === null, row.token === null, `sale ${row.at} outcome`);
      assert.equal(row.volume24h === null, row.volumeReason !== null, `sale ${row.at} volume`);
      if (row.currency === "USDC") assert.equal(row.slot, null, `sale ${row.at} slot`);
      if (row.slot) assert.equal(row.slot.startHype === null, row.slot.offRule, `sale ${row.at} start price`);
    }
    for (const row of raw.unpaired.data?.rows ?? []) assert.equal(row.maxSupply === null, row.maxSupplyReason !== null, `${row.token.name} supply`);
  });
  check(`${name}: the next slot follows the open one by the rule`, () => {
    const a = raw.auction.data;
    if (!a) return;
    assert.equal(a.next.startAt, a.endAt);
    near(a.next.startHype, a.soldHype === null ? a.floorHype : Math.max(a.floorHype, 2 * a.soldHype), "next start");
    if (a.soldHype === null) assert.equal(a.slotSale, null);
  });
  check(`${name}: the slots follow each other, the open one last, and count the ones without a sale`, () => {
    const s = raw.slots.data;
    if (!s) return;
    s.rows.forEach((row, i) => {
      assert.equal(row.endAt - row.startAt, s.slotMs, "length");
      if (i > 0) assert.equal(row.startAt, s.rows[i - 1].endAt, "contiguous");
      if (row.sale) assert.ok(row.sale.at >= row.startAt && row.sale.at < row.endAt, "a sale is within its slot");
      assert.equal(row.startHype === null, row.offRule, "start price");
    });
    const sold = s.rows.map((row) => row.sale !== null).lastIndexOf(true);
    assert.equal(s.slotsWithoutSale, sold < 0 ? s.slotsWithoutSale : s.rows.length - 1 - sold, "since the last sale");
  });
  check(`${name}: the bands, the outcomes, the refusals and the tokens with no pair add up`, () => {
    for (const era of ["hype", "usdc"]) {
      const b = raw.bands.data?.[era];
      if (b) assert.equal(total(b.bands, (band) => band.sales), b.sales, `${era} bands`);
    }
    for (const w of raw.outcomes.data?.windows ?? []) assert.equal(w.trading + w.noTrade + w.noPair, w.tokens, `outcomes ${w.window}`);
    const r = raw.refused.data;
    if (r) {
      assert.equal(total(r.causes, (cause) => cause.attempts), r.refused);
      assert.ok(r.refused <= r.attempts && r.attempts <= r.actions);
    }
    const u = raw.unpaired.data;
    if (u) {
      assert.equal(u.rows.length + u.unmatched, u.sold);
      assert.equal(u.rows.filter((row) => row.pairs.length === 0).length, u.withoutPair);
      u.rows.forEach((row, i) => i > 0 && assert.ok((u.rows[i - 1].pairs.length > 0) <= (row.pairs.length > 0), "no pair first"));
    }
    for (const month of raw.months.data?.hype ?? []) assert.equal(month.atFloor + month.aboveFloor + month.noSale, month.ended, "month");
  });
  check(`${name}: the number of the token the site no longer lists is nowhere`, () => assert.ok(!/"index":360[,}]/.test(JSON.stringify(raw))));
}

const launch = answer("launches");
const sales = launch.sales.data.rows;
const inHype = sales.filter((sale) => sale.currency === "HYPE");
const inUsdc = sales.filter((sale) => sale.currency === "USDC");
const medianOf = (list) => {
  const sorted = [...list].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length === 0 ? null : sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};
const lastDays = (days) => inHype.filter((sale) => sale.at > launch.asOf - days * 86_400_000 && sale.at <= launch.asOf);
const windowsOf = { "30d": lastDays(30), "90d": lastDays(90), hype: inHype, usdc: inUsdc };
check("launches: every sale, the latest first, and the two eras apart", () => {
  for (let i = 1; i < sales.length; i += 1) assert.ok(sales[i].at <= sales[i - 1].at, "latest first");
  for (const sale of inHype) assert.ok(sale.at >= launch.sales.data.splitAt);
  for (const sale of inUsdc) assert.ok(sale.at < launch.sales.data.splitAt);
});
check("launches: the price figures of each window are those of its sales", () => {
  for (const window of launch.paid.data.windows) {
    const list = windowsOf[window.window];
    const hype = window.window !== "usdc";
    assert.equal(window.sales, list.length, window.window);
    near(window.totalPaid, total(list, (sale) => sale.paid), `${window.window} total`);
    near(window.medianPaid, medianOf(list.map((sale) => sale.paid)), `${window.window} median`);
    assert.equal(window.highest.paid, Math.max(...list.map((sale) => sale.paid)), `${window.window} highest`);
    assert.equal(window.atFloor, hype ? list.filter((sale) => sale.paid === launch.paid.data.floorHype).length : null);
    assert.equal(window.aboveFloor, hype ? list.filter((sale) => sale.paid > launch.paid.data.floorHype).length : null);
    assert.equal(window.free, hype ? null : list.filter((sale) => sale.paid === 0).length);
  }
  const a = launch.auction.data;
  assert.equal(a.sales30d, windowsOf["30d"].length, "sales of 30 days");
  assert.equal(a.atFloor30d, windowsOf["30d"].filter((sale) => sale.paid === a.floorHype).length, "at the floor");
  assert.equal(a.lastSale.at, inHype[0].at, "the last sale in HYPE");
});
check("launches: the months, the bands, the outcomes and the tokens with no pair are those of the sales", () => {
  assert.equal(total(launch.months.data.usdc, (month) => month.sales), inUsdc.length);
  // The open slot has not ended, and a slot with two sales is one slot.
  const soldSlots = new Set(inHype.map((sale) => sale.slot.startAt).filter((startAt) => startAt < launch.auction.data.startAt));
  assert.equal(total(launch.months.data.hype, (month) => month.atFloor + month.aboveFloor), soldSlots.size, "slots sold");
  for (const [era, list] of [["hype", inHype], ["usdc", inUsdc]]) {
    const b = launch.bands.data[era];
    assert.equal(b.sales, list.length);
    b.bands.forEach((band, i) => {
      const inside = list.filter((sale) => (band.kind !== "range" ? sale.paid <= band.min : (i === 1 ? sale.paid > band.min : sale.paid >= band.min) && (band.max === null || sale.paid < band.max)));
      assert.equal(band.sales, inside.length, `${era} ${band.min}`);
    });
  }
  for (const w of launch.outcomes.data.windows) {
    const list = windowsOf[w.window];
    for (const [key, state] of [["trading", "trading"], ["noTrade", "no_trade"], ["noPair", "no_pair"]]) assert.equal(w[key], list.filter((sale) => sale.outcome === state).length, `${w.window} ${state}`);
    assert.equal(w.unmatched, list.filter((sale) => sale.token === null).length, `${w.window} unmatched`);
  }
  assert.equal(launch.unpaired.data.sold, windowsOf["30d"].length);
});

check("launches: trading by price paid, each sale in one band, the counts those of the bands and of the outcomes", () => {
  for (const [currency, era, window] of [["HYPE", "hype", "hype"], ["USDC", "usdc", "usdc"]]) {
    const bands = launch.bands.data[era].bands;
    const rows = priceClasses(bands, sales, currency);
    const outcomes = launch.outcomes.data.windows.find((entry) => entry.window === window);
    rows.forEach((row, index) => assert.equal(row.sales, bands[index].sales, `${currency} band ${index}`));
    for (const [mine, theirs] of [["trading", "trading"], ["noTrade", "noTrade"], ["noPair", "noPair"], ["tokens", "tokens"]]) {
      assert.equal(total(rows, (row) => row[mine]), outcomes[theirs], `${currency} ${mine}`);
    }
    assert.equal(total(rows, (row) => row.sales - row.tokens), outcomes.unmatched, `${currency} untied`);
  }
});
check("launches: the control figures of another reading (22 of 66 at the floor, 2 of the 15 of 1,000 HYPE or more)", () => {
  const rows = priceClasses(launch.bands.data.hype.bands, sales, "HYPE");
  assert.deepEqual([rows[0].trading, rows[0].tokens, rows[0].sales], [22, 66, 66]);
  const top = rows.at(-1);
  assert.equal(top.band.min, 1000);
  // One of the 15 sales is tied to no token: it is counted apart, so the page reads 2 of 14.
  assert.deepEqual([top.trading, top.tokens, top.sales], [2, 14, 15]);
});

for (const name of candleNames) {
  const raw = answer(name);
  check(`${name}: envelope and block fit, the parser keeps them`, () => {
    token.spotTokenCandlesEnvelopeSchema.parse(raw);
    token.spotCandlesBlockSchema.parse(raw.candles);
    assert.deepEqual(parseSpotCandles(raw), raw);
  });
  check(`${name}: every reason code has words, and the candles are in order and within their extremes`, () => {
    for (const code of raw.candles.reasons) assert.ok(SPOT_REASON_TEXT[code], code);
    const rows = raw.candles.data?.rows ?? [];
    rows.forEach((candle, i) => {
      if (i > 0) assert.ok(candle.t > rows[i - 1].t, "oldest first");
      assert.ok(candle.h >= Math.max(candle.o, candle.c) && candle.l <= Math.min(candle.o, candle.c), "extremes");
    });
  });
}

/** What is left of an order at `t`: its size times the share of its length still to run. */
const leftShare = (order, t) => Math.max(0, Math.min(1, (order.endsAt - t) / (order.endsAt - order.startedAt)));
for (const name of orderFlowNames) {
  const raw = answer(name);
  checkBlocks(name, raw, orderFlow.spotOrderFlowEnvelopeSchema, orderFlow.SPOT_ORDER_FLOW_BLOCK_SCHEMAS, parseSpotOrderFlow);
  check(`${name}: a running order has a figure or its reason, and what is left is the estimate of the contract`, () => {
    const data = raw.orders.data;
    if (!data) return;
    for (const row of data.rows) {
      paired(row, "priceUsd", "priceReason", `order ${row.twapId}`);
      paired(row, "ofVolume", "ofVolumeReason", `order ${row.twapId}`);
      assert.equal(row.orderedUsd === null, row.priceUsd === null, `order ${row.twapId} ordered`);
      assert.equal(row.leftUsd === null, row.priceUsd === null, `order ${row.twapId} left`);
      near(row.leftSz, row.sz * leftShare(row, data.estimatedAt), `order ${row.twapId} left size`);
      if (row.priceUsd !== null) near(row.leftUsd, row.leftSz * row.priceUsd, `order ${row.twapId} left dollars`);
    }
    for (let i = 1; i < data.rows.length; i += 1) assert.ok((data.rows[i].leftUsd ?? -1) <= (data.rows[i - 1].leftUsd ?? Infinity) + 1e-6, "most left first");
    assert.equal(new Set(data.rows.map((row) => row.twapId)).size, data.rows.length, "one row per order");
  });
  check(`${name}: the summary and the pairs add up the running orders`, () => {
    const list = raw.orders.data?.rows;
    const s = raw.summary.data;
    if (!list) return;
    const usd = (rows, figure, side) => total(rows.filter((row) => side === null || row.side === side), (row) => row[figure] ?? 0);
    if (s) {
      assert.equal(s.orders, list.length);
      assert.equal(s.buys, list.filter((row) => row.side === "B").length);
      assert.equal(s.sells, list.filter((row) => row.side === "A").length);
      assert.equal(s.wallets, new Set(list.map((row) => row.wallet)).size);
      assert.equal(s.pairs, new Set(list.map((row) => row.pair.coin)).size);
      assert.equal(s.unpricedOrders, list.filter((row) => row.priceUsd === null).length);
      for (const [key, figure] of [["orderedUsd", "orderedUsd"], ["leftUsd", "leftUsd"]]) {
        near(s[key].buy, usd(list, figure, "B"), `${key} buy`);
        near(s[key].sell, usd(list, figure, "A"), `${key} sell`);
        near(s[key].total, usd(list, figure, null), `${key} total`);
      }
      assert.equal(s.ofVolume.ratio === null, s.ofVolume.reason !== null, "of volume");
    }
    for (const row of raw.pairs.data?.rows ?? []) {
      const own = list.filter((order) => order.pair.coin === row.pair.coin);
      assert.equal(row.buys + row.sells, own.length, row.pair.name);
      if (row.priceUsd !== null) {
        near(row.leftBuyUsd, usd(own, "leftUsd", "B"), `${row.pair.name} left buy`);
        near(row.leftSellUsd, usd(own, "leftUsd", "A"), `${row.pair.name} left sell`);
        near(row.orderedBuyUsd + row.orderedSellUsd, usd(own, "orderedUsd", null), `${row.pair.name} ordered`);
      }
      paired(row, "ofVolume", "ofVolumeReason", row.pair.name);
      paired(row, "volume24h", "volumeReason", row.pair.name);
    }
  });
  check(`${name}: the statuses add up, and a running or waiting order reports nothing executed`, () => {
    const s = raw.statuses.data;
    if (!s) return;
    assert.equal(total(s.total.rows, (row) => row.orders), s.total.orders, "orders");
    assert.equal(total(s.pairs, (pair) => pair.orders), s.total.orders, "orders of the pairs");
    near(total(s.total.rows, (row) => row.executedUsd ?? 0), s.total.executedUsd, "executed");
    assert.equal(total(s.total.errorReasons, (row) => row.orders), s.total.rows.find((row) => row.status === "error")?.orders ?? 0, "error reasons");
    for (const row of [...s.total.rows, ...s.pairs.flatMap((pair) => pair.rows)]) if (row.status === "running" || row.status === "waiting") assert.equal(row.executedUsd, null, row.status);
    assert.ok(s.window.complete ? Math.abs(s.window.hours - 24) < 0.01 : s.window.hours < 24, "window");
  });
  check(`${name}: each large class holds the ones above it, and the latest trades are samples of the pairs`, () => {
    const large = raw.large.data;
    if (large) {
      large.classes.forEach((entry, i) => {
        assert.equal(entry.takerBuy.trades + entry.takerSell.trades + entry.takerUnknown.trades, entry.trades, `${entry.floorUsd} takers`);
        near(entry.takerBuy.usd + entry.takerSell.usd + entry.takerUnknown.usd, entry.volumeUsd, `${entry.floorUsd} volume`);
        assert.ok(entry.newest.length <= large.perClass && entry.newest.length <= entry.trades, `${entry.floorUsd} newest`);
        for (const trade of entry.newest) assert.ok(trade.valueUsd >= entry.floorUsd, `${entry.floorUsd} floor`);
        if (i > 0) assert.ok(entry.floorUsd > large.classes[i - 1].floorUsd && entry.trades <= large.classes[i - 1].trades, "nested classes");
      });
      if (large.coverage.complete) assert.equal(large.coverage.holes.length, 0, "a whole window has no hole");
    }
    for (const row of raw.latest.data?.pairs ?? []) {
      assert.ok(row.trades.length <= raw.latest.data.perPair, row.pair.name);
      for (let i = 1; i < row.trades.length; i += 1) assert.ok(row.trades[i].time <= row.trades[i - 1].time, "newest first");
    }
  });
  check(`${name}: the number of the token the site no longer lists is nowhere`, () => assert.ok(!/"index":360[,}]/.test(JSON.stringify(raw))));
}

console.log(failures.length === 0 ? `\n${names.length} recorded answers fit the contract.` : `\n${failures.length} failed.`);
process.exit(failures.length === 0 ? 0 : 1);
