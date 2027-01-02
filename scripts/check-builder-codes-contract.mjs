// Parses the answers the backend recorded for GET /builder-codes/overview (scripts/fixtures/builder-codes/overview-*.json,
// recorded from the API repo: the real router, service and pure code called in process; the inputs are the data source's
// own answers of 2026-12-18 19:10 to 19:16 UTC, the clock is set to 19:16) with the front's own copy of the contract
// (src/services/builder-codes/types.ts), so a drift between the two repos fails loudly.
// Run it with `pnpm run check:builder-codes-contract` (the modules are compiled as they load).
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
    if (base?.endsWith(".json")) return next(base, context);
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
    // Next reads a JSON file from a bare import; Node asks for an import attribute.
    if (url.endsWith(".json")) return { format: "module", source: "export default " + readFileSync(fileURLToPath(url), "utf8"), shortCircuit: true };
    if (!/\\.tsx?$/.test(url)) return next(url, context);
    const source = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    return { format: "module", source, shortCircuit: true };
  }`;
register("data:text/javascript," + encodeURIComponent(hooks));
// The modules read their environment when they load; nothing here calls the API.
process.env.NEXT_PUBLIC_API ??= "http://localhost";
process.env.NEXT_PUBLIC_PRIVY_AUDIENCE ??= "contract-check";

const dir = path.resolve("src/services/builder-codes");
const types = await import(pathToFileURL(path.join(dir, "types.ts")).href);
const { parseBuilderCodesOverview, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);
const R = types.BUILDER_CODES_REASON;

const fixtureDir = path.resolve("scripts/fixtures/builder-codes");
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

const blockNames = Object.keys(types.BUILDER_CODES_OVERVIEW_BLOCK_SCHEMAS);
// `overview-running` is a later recording of the same reads: the running shares of the hundred largest are in it, and
// absent from the others, which stand for a back of before they were served.
const answers = ["normal", "running", "reads-apart", "stats-missing", "stale", "ranking-missing"];

for (const name of answers) {
  const raw = answer(name);
  check(`${name}: envelope fits`, () => types.builderCodesOverviewEnvelopeSchema.parse(raw));
  for (const block of blockNames) check(`${name}: ${block} fits its schema`, () => types.BUILDER_CODES_OVERVIEW_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`${name}: parseBuilderCodesOverview keeps every block as the back sent it`, () => {
    const parsed = parseBuilderCodesOverview(raw);
    for (const block of blockNames) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`${name}: data is null exactly when a block is unavailable`, () => {
    for (const block of blockNames) assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
  });
  check(`${name}: the share of Hyperliquid volume is never given, always with its reason`, () => {
    const activity = raw.activity.data;
    if (activity) assert.deepEqual(activity.shareOfHyperliquidVolume, { value: null, reason: R.VOLUME_PERIMETER_UNCONFIRMED });
  });
  check(`${name}: unique users are never summed across builders`, () => {
    const users = raw.topBuilders.data?.users;
    if (users) {
      assert.equal(users.sum.value, null);
      assert.equal(users.sum.reason, R.USERS_NOT_ADDITIVE);
      assert.equal(users.share.value, null);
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
check("normal: the ranking by builder fees is the source's own sort (descending), ten rows", () => {
  const rows = normal.topBuilders.data.builderFees.rows;
  assert.equal(rows.length, 10);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].builderFees >= rows[i].builderFees, `row ${i}`);
});
check("normal: shares of the rankings are given (same minute) and at most 1", () => {
  for (const key of ["builderFees", "volume"]) {
    const share = normal.topBuilders.data[key].share.value;
    assert.ok(share !== null && share > 0 && share <= 1, key);
  }
  for (const key of ["volume", "builderFees"]) for (const tier of normal.concentration.data[key].tiers) assert.ok(tier.share.value !== null && tier.share.value <= 1, `${key} top ${tier.top}`);
});
check("normal: the windows table holds 1h, 7d, 30d (24h is the ribbon) and withholds the 7 day change", () => {
  const rows = normal.windows.data.rows;
  assert.deepEqual(rows.map((row) => row.window), ["1h", "7d", "30d"]);
  assert.deepEqual(rows[1].builderFeesChange, { value: null, reason: R.PREVIOUS_WEEK_UNVERIFIED });
  assert.deepEqual(rows[0].perDay, { value: null, reason: R.WINDOW_UNDER_A_DAY });
});

const apart = answer("reads-apart");
check("reads apart: every share of a ranking is withheld with READS_APART, the sums stay", () => {
  for (const key of ["builderFees", "volume"]) {
    assert.deepEqual(apart.topBuilders.data[key].share, { value: null, reason: R.READS_APART }, key);
    assert.ok(apart.topBuilders.data[key].sum.value !== null, key);
  }
  for (const key of ["volume", "builderFees"]) for (const tier of apart.concentration.data[key].tiers) assert.equal(tier.share.reason, R.READS_APART);
});

const missing = answer("stats-missing");
check("stats missing: ribbon, windows, fee split and concentration unavailable with STATS_NOT_READ; rankings partial", () => {
  for (const block of ["activity", "windows", "feeSplit", "concentration"]) {
    assert.equal(missing[block].status, "unavailable", block);
    assert.deepEqual(missing[block].reasons, [R.STATS_NOT_READ], block);
  }
  assert.equal(missing.topBuilders.status, "partial");
  assert.equal(missing.topBuilders.data.volume.share.reason, R.STATS_NOT_READ);
});

const stale = answer("stale");
check("stale: the blocks of the totals are stale with STATS_STALE and keep their figures", () => {
  for (const block of ["activity", "windows", "feeSplit"]) {
    assert.equal(stale[block].status, "stale", block);
    assert.deepEqual(stale[block].reasons, [R.STATS_STALE], block);
    assert.ok(stale[block].data !== null, block);
  }
});

check("ranking missing: the panel keeps two rankings (partial, RANKING_NOT_READ)", () => {
  const one = answer("ranking-missing").topBuilders;
  assert.equal(one.status, "partial");
  assert.deepEqual(one.reasons, [R.RANKING_NOT_READ]);
  assert.equal(one.data.volume, null);
  assert.equal(one.data.builderFees.rows.length, 10);
});

check("not modified: 304 with no body and the ETag of the normal answer", () => {
  const modified = recording("not-modified");
  assert.equal(modified.response.status, 304);
  assert.equal(modified.response.body, null);
  assert.equal(modified.response.headers.etag, recording("normal").response.headers.etag);
  assert.equal(modified.request.headers["If-None-Match"], modified.response.headers.etag);
});
check("nothing read: 503 BUILDER_CODES_OVERVIEW_UNAVAILABLE with Retry-After 5", () => {
  const none = recording("unavailable").response;
  assert.equal(none.status, 503);
  assert.equal(none.body.code, "BUILDER_CODES_OVERVIEW_UNAVAILABLE");
  assert.equal(none.headers["retry-after"], "5");
});
check("section off: 503 BUILDER_CODES_DISABLED", () => {
  const off = recording("section-off").response;
  assert.equal(off.status, 503);
  assert.equal(off.body.code, "BUILDER_CODES_DISABLED");
});

check("a block that drifts becomes unavailable, the others stay", () => {
  const parsed = parseBuilderCodesOverview({ ...normal, topBuilders: { ...normal.topBuilders, data: { nonsense: true } } });
  assert.deepEqual(parsed.topBuilders.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.topBuilders.data, null);
  assert.equal(parsed.activity.status, "ok");
});
check("a bad envelope throws", () => {
  assert.throws(() => parseBuilderCodesOverview({ ...normal, asOf: "now" }));
});

// The Builders tab: GET /builder-codes/builders?window=&sort=
const { parseBuilderCodesBuilders } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);
const builders = (name) => JSON.parse(readFileSync(path.join(fixtureDir, `builders-${name}.json`), "utf8"));
for (const name of ["fees-30d", "volume-30d", "stats-missing"]) {
  const raw = builders(name).response.body.data;
  check(`builders ${name}: envelope and blocks fit, parse keeps them`, () => {
    types.builderCodesBuildersEnvelopeSchema.parse(raw);
    for (const block of Object.keys(types.BUILDER_CODES_BUILDERS_BLOCK_SCHEMAS)) types.BUILDER_CODES_BUILDERS_BLOCK_SCHEMAS[block].parse(raw[block]);
    const parsed = parseBuilderCodesBuilders(raw);
    assert.deepEqual(parsed.ranking, raw.ranking);
    assert.deepEqual(parsed.names, raw.names);
  });
  check(`builders ${name}: 100 rows ranked 1 to 100 in the order of the measure`, () => {
    const { rows, sort } = raw.ranking.data;
    assert.equal(rows.length, 100);
    rows.forEach((row, index) => assert.equal(row.rank, index + 1));
    for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1][sort] >= rows[i][sort], `row ${i} by ${sort}`);
  });
  check(`builders ${name}: names add up to the rows listed`, () => {
    const n = raw.names.data;
    assert.equal(n.withCode + n.withoutCode + n.withheld, n.listed);
  });
}
check("builders stats missing: partial, every share withheld with STATS_NOT_READ", () => {
  const ranking = builders("stats-missing").response.body.data.ranking;
  assert.equal(ranking.status, "partial");
  assert.ok(ranking.data.rows.every((row) => row.shareOfFees.reason === R.STATS_NOT_READ && row.shareOfFees.value === null));
});
check("builders: no ranking 503 with Retry-After, unknown window 400, section off 503", () => {
  const none = builders("unavailable").response;
  assert.equal(none.status, 503);
  assert.equal(none.body.code, "BUILDER_CODES_BUILDERS_UNAVAILABLE");
  assert.equal(none.headers["retry-after"], "5");
  assert.equal(builders("bad-window").response.status, 400);
  assert.equal(builders("section-off").response.body.code, "BUILDER_CODES_DISABLED");
});

// The page of one builder: GET /builder-codes/builders/:address?window=
const { parseBuilderCodesBuilder } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);
const trendsOf = (name) => JSON.parse(readFileSync(path.join(fixtureDir, `trends-${name}.json`), "utf8")).response.body.data;
const builder = (name) => JSON.parse(readFileSync(path.join(fixtureDir, `builder-${name}.json`), "utf8"));
for (const name of ["normal", "days", "stats-missing", "users-missing"]) {
  const raw = builder(name).response.body.data;
  check(`builder ${name}: envelope and blocks fit, parse keeps them`, () => {
    types.builderCodesBuilderEnvelopeSchema.parse(raw);
    for (const block of Object.keys(types.BUILDER_CODES_BUILDER_BLOCK_SCHEMAS)) types.BUILDER_CODES_BUILDER_BLOCK_SCHEMAS[block].parse(raw[block]);
    const parsed = parseBuilderCodesBuilder(raw);
    for (const block of ["profile", "markets", "users", "history"]) assert.deepEqual(parsed[block], raw[block], block);
  });
}
check("builder normal: share of all builders given (same minute), markets ordered by builder fees, users stale (read 4 min before)", () => {
  const raw = builder("normal").response.body.data;
  assert.ok(raw.profile.data.shareOfFees.value > 0 && raw.profile.data.shareOfFees.value <= 1);
  const rows = raw.markets.data.rows;
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].builderFees >= rows[i].builderFees, `market ${i}`);
  assert.equal(raw.users.status, "stale");
});
check("builder stats missing: profile partial, share withheld with STATS_NOT_READ", () => {
  const p = builder("stats-missing").response.body.data.profile;
  assert.equal(p.status, "partial");
  assert.deepEqual(p.data.shareOfFees, { value: null, reason: R.STATS_NOT_READ });
});
check("builder: nothing read 503, bad address 400, section off 503", () => {
  assert.equal(builder("unavailable").response.body.code, "BUILDER_CODES_BUILDER_UNAVAILABLE");
  assert.equal(builder("bad-address").response.status, 400);
  assert.equal(builder("section-off").response.body.code, "BUILDER_CODES_DISABLED");
});

const { historyView, historyWeeks } = await import(pathToFileURL(path.resolve("src/components/sections/builder-codes/builder/history.ts")).href);
check("builder normal: the five weeks are the days of the files, the last one is still to come, and every figure is recounted", () => {
  const h = builder("normal").response.body.data.history.data;
  assert.equal(h.days.length, 36);
  for (let i = 1; i < h.days.length; i++) assert.equal(Date.parse(h.days[i]) - Date.parse(h.days[i - 1]), 86_400_000, h.days[i]);
  assert.deepEqual([h.fees.at(-1), h.users.at(-1), h.lastDay], [null, null, h.days.at(-2)]);
  const middle = (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    return (sorted[Math.ceil(sorted.length / 2) - 1] + sorted[Math.floor(sorted.length / 2)]) / 2;
  };
  const near = (a, b) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${a} ${b}`);
  for (const [change, series] of [[h.feesMedian, h.fees], [h.usersMedian, h.users]]) {
    near(change.before, middle(series.slice(0, 28)));
    near(change.recent, middle(series.slice(28, 35)));
    near(change.change, change.recent / change.before - 1);
  }
  const sum = (values) => values.reduce((total, value) => total + value, 0);
  const runs = h.days.slice(0, 29).map((from, i) => ({ from, fees: sum(h.fees.slice(i, i + 7)) })).sort((a, b) => b.fees - a.fees);
  assert.equal(h.best.from, runs[0].from);
  near(h.best.share, runs[0].fees / sum(h.fees.slice(0, 35)));
  // The two parts of the drawing are the whole, and no day is in both.
  const view = historyView(h);
  h.fees.forEach((fees, i) => assert.deepEqual([view.bestFees[i], view.otherFees[i]].filter((part) => part !== null), fees === null ? [] : [fees]));
  assert.equal(view.bestFees.filter((fees) => fees !== null).length, 7);
  assert.deepEqual([view.toCome, view.missed, view.beforeDays], [["2026-12-20"], [], 28]);
  const weeks = historyWeeks(h);
  assert.deepEqual([weeks.length, weeks[0].from, weeks[4].to], [5, h.days[0], h.lastDay]);
  near(sum(weeks.map((week) => week.fees)), h.totalFees);
  near(weeks[4].medianFees, h.feesMedian.recent);
  // The same rows as the Trends page: its days are the same files.
  const same = trendsOf("normal").fees.data;
  const line = same.builders.find((one) => one.address === builder("normal").response.body.data.profile.data.address);
  same.days.forEach((day, i) => near(line.fees[i], h.fees[h.days.indexOf(day)]));
});
check("builder: an address whose files are not read, and a table that did not answer, say so and give no figure", () => {
  const of = (name) => builder(name).response.body.data.history;
  assert.deepEqual([of("users-missing").reasons, of("users-missing").data], [[R.NOT_TRACKED], null]);
  assert.deepEqual([of("stats-missing").reasons, of("stats-missing").data], [[R.HISTORY_NOT_READ], null]);
});

// The Trends tab: GET /builder-codes/trends?range=  (recorded with the real router, service, repository and SQL on a scratch
// Postgres holding real builder_daily rows of 15 builders, 2026-11-15 to 2026-12-19; the totals are the data source's own
// answer of 2026-12-18; the clock is 2026-12-20 10:00 UTC)
const { parseBuilderCodesTrends } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);
const trends = (name) => JSON.parse(readFileSync(path.join(fixtureDir, `trends-${name}.json`), "utf8"));
const trendsBlocks = Object.keys(types.BUILDER_CODES_TRENDS_BLOCK_SCHEMAS);
const dailyBlocks = ["coverage", "fees", "pairs", "active", "concentration", "rates", "weeks"];
for (const name of ["normal", "new-pairs", "partial-days", "empty", "stale", "history-missing", "stats-missing", "week-late"]) {
  const raw = trends(name).response.body.data;
  check(`trends ${name}: envelope and blocks fit, parse keeps every block as the back sent it`, () => {
    types.builderCodesTrendsEnvelopeSchema.parse(raw);
    for (const block of trendsBlocks) types.BUILDER_CODES_TRENDS_BLOCK_SCHEMAS[block].parse(raw[block]);
    const parsed = parseBuilderCodesTrends(raw);
    for (const block of trendsBlocks) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`trends ${name}: data is null exactly when a block is unavailable`, () => {
    for (const block of trendsBlocks) assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
  });
}

const tn = trends("normal").response.body.data;
check("trends normal: every block ok with a read time; the files blocks cite Hyperliquid and Liquid Terminal, recent cites the data source", () => {
  for (const block of trendsBlocks) {
    assert.equal(tn[block].status, "ok", block);
    assert.deepEqual(tn[block].reasons, [], block);
    assert.ok(Number.isInteger(tn[block].readAt), block);
  }
  for (const block of dailyBlocks) assert.deepEqual(tn[block].source, ["hyperliquid", "liquidterminal"], block);
  assert.deepEqual(tn.recent.source, ["hypedexer"]);
});
check("trends normal: coverage says 30 of 30 days read, every daily block has the same days and aligned series", () => {
  const c = tn.coverage.data;
  assert.equal(c.daysInRange, 30);
  assert.equal(c.daysRead, 30);
  assert.deepEqual(c.missingDays, []);
  const days = tn.fees.data.days;
  assert.equal(days.length, 30);
  for (const block of ["pairs", "active", "concentration"]) assert.deepEqual(tn[block].data.days, days, block);
  const lengths = [tn.fees.data.total, tn.fees.data.others.fees, ...tn.fees.data.builders.map((b) => b.fees), tn.pairs.data.pairs, tn.active.data.active, tn.concentration.data.top1, tn.concentration.data.top5, tn.concentration.data.top10].map((a) => a.length);
  assert.ok(lengths.every((n) => n === days.length));
  assert.equal(c.lastReadDay, days[days.length - 1]);
});
check("trends normal: the largest builders first (at most 12), and the builders plus the others add up to the day", () => {
  const f = tn.fees.data;
  assert.ok(f.builders.length <= 12);
  for (let i = 1; i < f.builders.length; i++) assert.ok(f.builders[i - 1].total >= f.builders[i].total, `builder ${i}`);
  f.days.forEach((_, i) => {
    const sum = f.builders.reduce((t, b) => t + b.fees[i], 0) + f.others.fees[i];
    assert.ok(Math.abs(sum - f.total[i]) < 1e-3, `day ${i}`);
  });
});
check("trends normal: the concentration is a share, the largest 1 under 5 under 10, at most 1", () => {
  const c = tn.concentration.data;
  c.days.forEach((_, i) => {
    assert.ok(c.top1[i] > 0 && c.top1[i] <= c.top5[i] && c.top5[i] <= c.top10[i] && c.top10[i] <= 1, `day ${i}`);
  });
});
const { ratesView } = await import(pathToFileURL(path.resolve("src/components/sections/builder-codes/trends/rates.ts")).href);
const ratesOf = (raw) => raw.rates.data;
check("trends normal: a rate is the fees over the volume; the fees of each builder are the ones of the fees block, the median and the average are its days'", () => {
  const r = ratesOf(tn);
  const f = tn.fees.data;
  assert.deepEqual(r.days, f.days);
  assert.deepEqual(r.builders.map((b) => b.address), f.builders.map((b) => b.address));
  assert.deepEqual(r.limitsBp, { perps: 10, spot: 100 });
  r.builders.forEach((b, n) => {
    assert.equal(b.bp.length, r.days.length);
    assert.ok(Math.abs(b.fees - f.builders[n].total) < 1e-3, b.address);
    assert.ok(Math.abs((b.fees / b.volume) * 1e4 - b.averageBp) < 1e-3, b.address);
    // Another way to the volume: the fees of each day over its rate must add up to it.
    const volume = b.bp.reduce((sum, bp, i) => sum + (bp ? (f.builders[n].fees[i] / bp) * 1e4 : 0), 0);
    assert.ok(Math.abs(volume / b.volume - 1) < 1e-4, `${b.address} volume`);
    const read = b.bp.filter((v) => v !== null);
    const [under, over] = [read.filter((v) => v < b.medianBp).length, read.filter((v) => v > b.medianBp).length];
    assert.ok(under <= read.length / 2 && over <= read.length / 2, `${b.address} median`);
    assert.ok(read.every((v) => v > 0 && v <= r.limitsBp.spot), `${b.address} within the limit`);
  });
  const view = ratesView(r);
  assert.ok(view.top > r.limitsBp.perps && r.builders.flatMap((b) => b.bp).filter((v) => v > view.top).length === view.past);
  assert.ok(view.rows.every((row) => row.medianBp >= view.lowest.medianBp && row.medianBp <= view.highest.medianBp && row.low <= row.medianBp && row.high >= row.medianBp));
});
check("trends: a builder without one day read is left out of the rates, instead of an infinite one", () => {
  const r = ratesOf(tn);
  const [first, ...others] = r.builders;
  for (const bp of [[], first.bp.map(() => null)]) {
    const view = ratesView({ ...r, builders: [{ ...first, bp }, ...others] });
    assert.deepEqual(view.rows.map((row) => row.address), others.map((row) => row.address));
    assert.ok(view.rows.every((row) => Number.isFinite(row.low) && Number.isFinite(row.high)));
  }
  assert.equal(ratesView({ ...r, builders: [{ ...first, bp: [] }] }).lowest, null);
});
check("trends partial days: a day not read has no rate", () => {
  const raw = trends("partial-days").response.body.data;
  for (const day of raw.coverage.data.missingDays) for (const b of ratesOf(raw).builders) assert.equal(b.bp[ratesOf(raw).days.indexOf(day)], null, day);
});
check("trends normal: 13 weeks, newest first; figures only on complete weeks; a change only between two complete weeks", () => {
  const rows = tn.weeks.data.rows;
  assert.equal(rows.length, 13);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].start > rows[i].start);
  rows.forEach((row, i) => {
    assert.equal(row.complete, row.daysRead === 7);
    if (row.complete) assert.ok(row.builderFees.value > 0 && row.pairsPerDay.value > 0, row.start);
    else {
      const reason = row.daysRead < row.daysDue ? R.WEEK_PARTIAL : R.WEEK_RUNNING;
      assert.deepEqual(row.builderFees, { value: null, reason });
      assert.deepEqual(row.change, { value: null, reason });
    }
    if (row.change.value !== null) assert.ok(row.complete && rows[i + 1].complete, row.start);
  });
  // The newest week is not over: all its days so far were read, so nothing of it is missing.
  assert.deepEqual([rows[0].daysRead, rows[0].daysDue, rows[0].builderFees.reason], [6, 6, R.WEEK_RUNNING]);
  assert.equal(tn.weeks.data.partial, rows.filter((row) => row.daysRead < row.daysDue).length);
  assert.equal(tn.weeks.data.complete + tn.weeks.data.partial, 12);
});
check("trends normal: three recent windows from the data source, the 7 day change withheld like the Overview's", () => {
  const rows = tn.recent.data.rows;
  assert.deepEqual(rows.map((r) => r.window), ["24h", "7d", "30d"]);
  assert.deepEqual(rows[1].change, { value: null, reason: R.PREVIOUS_WEEK_UNVERIFIED });
  assert.ok(rows[0].change.value !== null && rows[2].change.value !== null);
});

const weeksOf = (name) => trends(name).response.body.data.weeks.data;
const coverageOf = (name) => trends(name).response.body.data.coverage.data;
const { hatchText, partialLine, pendingLine, weeksStory, weeksView } = await import(pathToFileURL(path.resolve("src/components/sections/builder-codes/trends/weeks.ts")).href);
const { coverageGaps } = await import(pathToFileURL(path.resolve("src/components/sections/builder-codes/trends/model.ts")).href);
check("trends weeks: the recordings cut to some blocks fit the front schema", () => {
  for (const name of ["week-running", "builders-behind"]) for (const block of ["coverage", "fees", "weeks"]) types.BUILDER_CODES_TRENDS_BLOCK_SCHEMAS[block].parse(trends(name).response.body.data[block]);
});
check("trends weeks: a week that is over and waits for its last files is not fully read yet; one whose Sunday has not closed is in progress", () => {
  const late = weeksView(weeksOf("week-late"));
  assert.deepEqual([late.pending.start, late.pending.builderFees.reason, late.partial.some((week) => week.start === "2026-12-14")], ["2026-12-14", R.WEEK_LATE, false]);
  assert.match(pendingLine(late.pending), /is over but not fully read yet: 6 of its 7 days are in/);
  assert.equal(hatchText({ pending: late.pending, partial: [] }), "Not fully read yet: 6 of 7 days in");
  assert.equal(hatchText(late), "Not fully read: no figure");
  const running = weeksView(weeksOf("week-running"));
  assert.deepEqual([running.pending.start, running.pending.builderFees.reason], ["2026-12-14", R.WEEK_RUNNING]);
  assert.match(pendingLine(running.pending), /is in progress: 6 of its 7 days so far/);
  for (const name of ["week-late", "week-running"]) assert.doesNotMatch(weeksStory(weeksOf(name), "the builders followed").text, /not over/);
});
check("trends weeks: a week without the files of every builder has no figure, and no rise or fall is told of it", () => {
  const data = weeksOf("builders-behind");
  const view = weeksView(data);
  const [first, ...before] = view.partial;
  assert.deepEqual([first.start, first.daysRead, first.buildersMissing, first.builderFees.reason], ["2026-12-07", 7, 1, R.WEEK_BUILDERS_MISSING]);
  // The recording starts on 15 November: the weeks before it hold no stored day, or one.
  assert.ok(before.every((week) => week.builderFees.reason === R.WEEK_PARTIAL && week.end <= "2026-11-15"));
  assert.match(partialLine(view.partial), /7 Dec to 13 Dec \(the files of 1 builder missing\)/);
  const story = weeksStory(data, "the builders followed");
  assert.match(story.text, /The last complete week ran 30 Nov to 6 Dec/);
  assert.match(story.text, /9 of the last 13 weeks are not fully read and have no figure/);
  // No week fully read: no title at all.
  assert.equal(weeksStory({ ...data, rows: data.rows.map((row) => ({ ...row, complete: false })) }, ""), null);
});
check("trends coverage: each builder behind is counted once, with the day it is missing since; the screen and the Report print the same words", () => {
  const data = coverageOf("builders-behind");
  assert.deepEqual(data.behind, { builders: 3, from: "2026-12-11", sinceFrom: 1 });
  assert.equal(coverageGaps(data), `From 11 Dec 2026 on the sums are too low: 1 of the ${data.tracked} builders is missing since that day, and 3 on the last day read.`);
  assert.match(coverageGaps({ ...data, behind: { builders: 171, from: "2026-12-11" } }), /at least one builder is missing since that day, and 171 of the/);
  assert.equal(coverageGaps(coverageOf("week-late")), null);
  for (const file of ["panels/CoveragePanel.tsx", "report/BuilderCodesTrendsReport.tsx"]) assert.match(readFileSync(path.resolve("src/components/sections/builder-codes/trends", file), "utf8"), /\{?coverageGaps\(data/, file);
});

const tp = trends("partial-days").response.body.data;
check("trends partial days: the days not read are null in every series (never 0), listed once in the coverage, and the weeks that hold them have no figure", () => {
  const c = tp.coverage.data;
  assert.deepEqual(c.missingDays, ["2026-12-07", "2026-12-08", "2026-12-19"]);
  assert.equal(c.daysRead, 27);
  assert.equal(c.lastReadDay, "2026-12-18");
  const f = tp.fees.data;
  for (const day of c.missingDays) {
    const i = f.days.indexOf(day);
    for (const series of [f.total, f.others.fees, ...f.builders.map((b) => b.fees), tp.pairs.data.pairs, tp.active.data.active, tp.concentration.data.top1, tp.concentration.data.top5, tp.concentration.data.top10]) assert.equal(series[i], null, day);
  }
  const nulls = f.total.filter((v) => v === null).length;
  assert.equal(nulls, 3);
  const week = tp.weeks.data.rows.find((r) => r.start === "2026-12-07");
  assert.equal(week.complete, false);
  assert.equal(week.builderFees.value, null);
});

const te = trends("empty").response.body.data;
check("trends empty: the daily blocks are unavailable with HISTORY_EMPTY, the recent windows stand", () => {
  for (const block of dailyBlocks) assert.deepEqual([te[block].status, te[block].reasons], ["unavailable", [R.HISTORY_EMPTY]], block);
  assert.equal(te.recent.status, "ok");
});
const ts = trends("stale").response.body.data;
check("trends stale: the daily blocks are stale with HISTORY_STALE, keep their figures and their own older read time", () => {
  for (const block of dailyBlocks) {
    assert.equal(ts[block].status, "stale", block);
    assert.deepEqual(ts[block].reasons, [R.HISTORY_STALE], block);
    assert.ok(ts[block].data !== null, block);
    assert.equal(ts[block].readAt, ts.asOf.historyAt, block);
  }
  assert.ok(ts.asOf.statsAt - ts.asOf.historyAt >= 3 * 60_000);
  assert.equal(ts.recent.status, "ok");
});
const th = trends("history-missing").response.body.data;
check("trends history missing: the daily blocks are unavailable with HISTORY_NOT_READ, the recent windows stand", () => {
  for (const block of dailyBlocks) assert.deepEqual([th[block].status, th[block].reasons], ["unavailable", [R.HISTORY_NOT_READ]], block);
  assert.equal(th.recent.status, "ok");
});
const tm = trends("stats-missing").response.body.data;
check("trends stats missing: the recent windows are unavailable with STATS_NOT_READ, the daily blocks stand", () => {
  assert.deepEqual([tm.recent.status, tm.recent.reasons], ["unavailable", [R.STATS_NOT_READ]]);
  for (const block of dailyBlocks) assert.equal(tm[block].status, "ok", block);
});
check("trends: nothing read 503 with Retry-After, section off 503, an unknown range 400", () => {
  const none = trends("unavailable").response;
  assert.equal(none.status, 503);
  assert.equal(none.body.code, "BUILDER_CODES_TRENDS_UNAVAILABLE");
  assert.equal(none.headers["retry-after"], "5");
  assert.equal(trends("section-off").response.body.code, "BUILDER_CODES_DISABLED");
  assert.equal(trends("bad-range").response.status, 400);
});
check("trends: a block that drifts becomes unavailable, the others stay", () => {
  const parsed = parseBuilderCodesTrends({ ...tn, fees: { ...tn.fees, data: { nonsense: true } } });
  assert.deepEqual(parsed.fees.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.fees.data, null);
  assert.equal(parsed.weeks.status, "ok");
});
check("trends: a withheld code keeps its address and no name, no placeholder in the answer", () => {
  const text = readFileSync(path.join(fixtureDir, "trends-normal.json"), "utf8");
  assert.ok(!/WITHHELD\d{2}/.test(text), "a placeholder code is shown");
  const flagged = tn.fees.data.builders.filter((b) => b.name.withheld);
  assert.ok(flagged.length > 0, "no builder flagged withheld");
  for (const b of flagged) assert.deepEqual(b.name, { text: null, source: null, withheld: true });
});

check("withheld codes: every row flagged withheld keeps its address with no name, no placeholder code shown", () => {
  const isWithheld = (value) => value && typeof value === "object" && value.withheld === true && "text" in value;
  let flagged = 0;
  const walk = (value) => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    if (typeof value.address === "string" && isWithheld(value.name)) {
      flagged++;
      assert.match(value.address, /^0x[0-9a-f]{40}$/);
      assert.deepEqual(value.name, { text: null, source: null, withheld: true });
    }
    Object.values(value).forEach(walk);
  };
  for (const name of ["overview-normal", "builders-fees-30d", "builders-volume-30d"]) {
    const text = readFileSync(path.join(fixtureDir, `${name}.json`), "utf8");
    assert.ok(!/"WITHHELD\d{2}"/.test(text), `${name} shows a placeholder code`);
    walk(JSON.parse(text));
  }
  assert.ok(flagged > 0, "no row flagged withheld");
  assert.ok(builders("fees-30d").response.body.data.names.data.withheld > 0);
});

// ---- What the charts and tables of the three views take from the answers, counted another way ----
const load = (file) => import(pathToFileURL(path.resolve("src/components/sections/builder-codes", file)).href);
const ratios = await load("shared/ratios.ts");
const tables = await load("trends/tables.ts");
const { daysView, bestMonth, userParts } = await load("builder/days.ts");
const close = (a, b) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${a} ${b}`);
const mid = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[Math.ceil(sorted.length / 2) - 1] + sorted[Math.floor(sorted.length / 2)]) / 2;
};

check("overview running: the line rises rank after rank and passes by the shares of the table", () => {
  const { volume, builderFees } = answer("running").concentration.data;
  for (const measure of [volume, builderFees]) {
    measure.running.forEach((value, i) => assert.ok(value <= 1 && (i === 0 || value >= measure.running[i - 1]), `rank ${i + 1}`));
    for (const tier of measure.tiers) close(measure.running[Math.min(tier.top, measure.running.length) - 1], tier.share.value);
  }
  assert.equal(answer("normal").concentration.data.volume.running, undefined);
});
check("builders: what users pay is the app's part and the exchange's, and the scale holds only what is far past it", () => {
  const rows = builders("fees-30d").response.body.data.ranking.data.rows;
  const costs = ratios.costRows(rows);
  assert.equal(costs.length, rows.filter((row) => row.volume > 0).length);
  costs.forEach((cost, i) => {
    close(cost.app + cost.exchange, (cost.row.totalFees / cost.row.volume) * 1e4);
    assert.ok(i === 0 || costs[i - 1].all >= cost.all, `row ${i}`);
  });
  const each = ratios.perUserRows(rows);
  assert.equal(each.length, rows.filter((row) => row.users >= ratios.LEAST_USERS).length);
  each.forEach(({ row, value }) => close(value * row.users, row.builderFees));
  const { bins, median, read } = ratios.rateBins(rows);
  assert.equal(bins.reduce((sum, bin) => sum + bin.rows.length, 0), read);
  // The table of the same classes: every app once, its volume and its fees once.
  const lines = ratios.rateLines(bins);
  const sum = (list, of) => list.reduce((total, row) => total + of(row), 0);
  assert.equal(sum(lines, (line) => line.count), read);
  close(sum(lines, (line) => line.volume), 1);
  close(sum(lines, (line) => line.fees), sum(rows.filter((row) => row.volume > 0), (row) => row.builderFees));
  for (const line of lines) assert.ok(line.fees >= line.first.builderFees && line.count > 0, `line ${line.from}`);
  close(median, mid(rows.filter((row) => row.volume > 0).map((row) => (row.builderFees / row.volume) * 1e4)));
  assert.deepEqual(ratios.heldScale([10, 9, 8, 7]), { max: 10, held: 0 });
  assert.equal(ratios.heldScale([90, 10, 9, 8, 7]).held, 1);
  // Exactly 10 bp is the most a perpetual may be charged: with the perpetual ones. No volume: no rate, not 0.
  const app = (builderFees, volume) => ({ ...rows[0], builderFees, volume });
  assert.deepEqual(ratios.rateBins([app(10, 10_000), app(11, 10_000), app(5, 0)]).bins.map((bin) => bin.rows.length), [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1]);
});
check("trends new pairs: a new pair is one of the day's pairs, the table has every day once, the weeks are whole", () => {
  const raw = trends("new-pairs").response.body.data;
  const p = raw.pairs.data;
  p.newPairs.forEach((value, i) => assert.ok(value === null ? p.pairs[i] === null : value >= 0 && value <= p.pairs[i], p.days[i]));
  const rows = tables.dayRows(raw);
  assert.deepEqual(rows.map((row) => row.day), [...p.days].reverse());
  rows.forEach((row) => row.perPair !== null && close(row.perPair * row.pairs, row.fees));
  const largest = tables.largestRows(raw.fees.data);
  close(largest.reduce((sum, row) => sum + row.share, 0), 1);
  const { weeks, shares, left } = tables.weekShares(raw.fees.data, null);
  assert.deepEqual([weeks.length, left, weeks.every((week) => new Date(week.start).getUTCDay() === 1)], [3, 0, true]);
  weeks.forEach((_, i) => assert.ok(shares.reduce((sum, row) => sum + row[i], 0) <= 1 + 1e-9));
  // A builder whose own file was not read on a day of a week has no part of that week: null, never 0.
  const late = { ...raw.fees.data, builders: raw.fees.data.builders.map((row, i) => (i === 0 ? { ...row, fees: row.fees.map((value, day) => (raw.fees.data.days[day] === weeks[1].end ? null : value)) } : row)) };
  assert.deepEqual(tables.weekShares(late, null).shares[0].map((share) => share === null), [false, true, false]);
  assert.deepEqual(tables.weekShares(late, null).shares.slice(1), shares.slice(1));
  // Days not read: no part of a week is drawn as a week.
  assert.ok(tables.weekShares(tp.fees.data, null).left > 0);
  // Some builders missing from 11 December on: the weeks that hold that day or a later one are left out.
  const behind = trends("builders-behind").response.body.data;
  const whole = tables.weekShares(behind.fees.data, behind.coverage.data.behind.from);
  assert.deepEqual([whole.weeks.map((week) => week.start), whole.left], [["2026-11-23", "2026-11-30"], 1]);
  assert.ok(tables.dayRows(tp).filter((row) => tp.coverage.data.missingDays.includes(row.day)).every((row) => row.fees === null && row.pairs === null && row.perPair === null));
});
check("builder days: new users are part of the day's users, the months add up to the days, the best month is a whole one", () => {
  const h = builder("days").response.body.data.history.data;
  const view = daysView(h);
  h.days.forEach((day, i) => {
    if (h.users[i] === null) return assert.deepEqual([h.newUsers[i], view.returning[i], view.perUser[i]], [null, null, null], day);
    assert.ok(h.newUsers[i] >= 0 && h.newUsers[i] <= h.users[i], day);
    assert.equal(view.returning[i] + h.newUsers[i], h.users[i], day);
  });
  assert.equal(view.rows[0].day, h.lastDay);
  const lastMonth = h.months.at(-1);
  assert.equal(lastMonth.whole, false);
  close(lastMonth.fees, h.days.reduce((sum, day, i) => sum + (day.startsWith(lastMonth.month) ? (h.fees[i] ?? 0) : 0), 0));
  const best = bestMonth(h.months);
  assert.ok(best.whole && h.months.every((month) => !month.whole || month.fees <= best.fees));
  // An answer of before these figures: none is made up.
  const before = daysView(builder("normal").response.body.data.history.data);
  assert.deepEqual([before.newUsers, before.bp, before.found, before.returning], [null, null, null, null]);
});
check("builder history: the users by day are drawn once, by the panel of new users when it is served", () => {
  const split = builder("days").response.body.data.history.data;
  assert.equal(historyView(split).usersChart, null);
  // An answer without new users has no such panel: the history keeps its own chart.
  const alone = builder("normal").response.body.data.history.data;
  assert.deepEqual(historyView(alone).usersChart, alone.users);
});
check("builder: the other users are given only when the users and the total were read in the same minute", () => {
  const raw = builder("days").response.body.data;
  const parts = userParts(raw);
  close(parts.top * raw.profile.data.builderFees, parts.rows.reduce((sum, row) => sum + row.builderFees, 0));
  assert.equal(parts.others.count, raw.profile.data.users - parts.rows.length);
  assert.deepEqual([userParts(builder("normal").response.body.data).top, userParts(builder("normal").response.body.data).others], [null, null]);
});

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nbuilder codes contract: all checks passed");
