// Parses the answers the backend recorded for GET /traders/overview (scripts/fixtures/traders/overview-*.json: the API
// repo's real router, service and pure code called in process on 2026-12-18; the inputs are real reads of that evening,
// from Hyperliquid's ranking file, vault list and clearinghouse states and from the data source's rankings, 24 h count
// and liquidation feed; the clock is set to the last read; Redis and the databases are unreachable dummies) with the
// front's own copy of the contract (src/services/traders/types.ts), so a drift between the two repos fails loudly.
// Run it with `node scripts/check-traders-contract.mjs` (Node 22 strips types).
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

const dir = path.resolve("src/services/traders");
const types = await import(pathToFileURL(path.join(dir, "types.ts")).href);
const { parseTradersOverview, parseTradersLeaderboard, parseTradersActivity, parseTradersDistribution, parseTradersExposure, parseTradersDays, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);
const lb = await import(pathToFileURL(path.join(dir, "leaderboard-types.ts")).href);
const act = await import(pathToFileURL(path.join(dir, "activity-types.ts")).href);
const dist = await import(pathToFileURL(path.join(dir, "distribution-types.ts")).href);
const expo = await import(pathToFileURL(path.join(dir, "exposure-types.ts")).href);
const daily = await import(pathToFileURL(path.join(dir, "days-types.ts")).href);

const fixtureDir = path.resolve("scripts/fixtures/traders");
/** The recording: the request, the clock, and the response the route gave (status, headers, body). */
const recording = (name, page = "overview") => JSON.parse(readFileSync(path.join(fixtureDir, `${page}-${name}.json`), "utf8"));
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

const blockNames = Object.keys(types.TRADERS_OVERVIEW_BLOCK_SCHEMAS);
const answers = ["normal", "file-missing", "stale", "vaults-missing"];

for (const name of answers) {
  const raw = answer(name);
  check(`${name}: envelope fits`, () => types.tradersOverviewEnvelopeSchema.parse(raw));
  for (const block of blockNames) check(`${name}: ${block} fits its schema`, () => types.TRADERS_OVERVIEW_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`${name}: parseTradersOverview keeps every block as the back sent it`, () => {
    const parsed = parseTradersOverview(raw);
    for (const block of blockNames) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`${name}: data is null exactly when a block is unavailable; every reason is a known code`, () => {
    const known = new Set(Object.values(types.TRADERS_REASON));
    for (const block of blockNames) {
      assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
      for (const reason of raw[block].reasons) assert.ok(known.has(reason), `${block}: ${reason}`);
    }
  });
}

const normal = answer("normal");
check("normal: every block with an input read is ok; the hourly series is the real 'no sample' state of this recording", () => {
  for (const block of blockNames.filter((b) => b !== "activeSeries")) {
    assert.equal(normal[block].status, "ok", block);
    assert.deepEqual(normal[block].reasons, [], block);
    assert.ok(Number.isInteger(normal[block].readAt), block);
  }
  assert.equal(normal.activeSeries.status, "unavailable");
  assert.deepEqual(normal.activeSeries.reasons, [types.TRADERS_REASON.seriesEmpty]);
});
check("normal: the windows add up (in gain + in loss + at zero = traded) and the classes cover every listed account", () => {
  const w = normal.winners.data;
  for (const row of w.windows) assert.equal(row.inGain + row.inLoss + row.atZero, row.traded, row.window);
  const s = normal.accountSize.data;
  assert.equal(s.classes.reduce((sum, c) => sum + c.accounts, 0), s.listed);
  assert.equal(s.listed, normal.glance.data.listed.accounts);
  assert.equal(w.windows.find((row) => row.window === "week").traded, normal.glance.data.listed.tradedWeek, "listed accounts that traded, 7d");
  assert.ok(Math.abs(s.classes.reduce((sum, c) => sum + c.value, 0) - s.valueListed) < 1);
});
check("normal: the concentration shares rise with the rank and stay within 0..1, null only when the rank reaches the population", () => {
  const c = normal.concentration.data;
  let last = 0;
  for (const row of c.rows) {
    if (row.top >= c.traded) assert.equal(row.volumeShare, null, `top ${row.top}`);
    if (row.volumeShare !== null) {
      assert.ok(row.volumeShare >= last && row.volumeShare <= 1, `top ${row.top}`);
      last = row.volumeShare;
    }
  }
});
check("normal: the Top 5 is in rank order with fills and round trips apart, and the rows carry their marks", () => {
  const rows = normal.top5.data.rows;
  assert.ok(rows.length <= 5);
  rows.forEach((row, index) => assert.equal(row.rank, index + 1));
  for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i].net <= rows[i - 1].net, "net order");
  for (const row of rows) assert.ok(typeof row.vault === "boolean" && Number.isInteger(row.fills) && Number.isInteger(row.roundTrips));
});
check("normal: liquidations add up (longs + shorts = events, wallets <= events, the largest <= the notional)", () => {
  const l = normal.liquidated.data;
  assert.equal(l.longs + l.shorts, l.events);
  assert.ok(l.wallets <= l.events && l.walletsRepeat <= l.wallets);
  assert.ok(l.largest <= l.notional);
});
check("normal: the largest positions are sorted, at most five, from the wallets read", () => {
  const p = normal.positions.data;
  assert.ok(p.rows.length <= 5 && p.addressesRead <= p.cohortSize);
  for (let i = 1; i < p.rows.length; i += 1) assert.ok(p.rows[i].value <= p.rows[i - 1].value);
});

const noFile = answer("file-missing");
check("file missing: the listed-account blocks are unavailable, the glance is partial with null cells, the names are gone", () => {
  for (const block of ["winners", "accountSize", "concentration"]) {
    assert.equal(noFile[block].status, "unavailable", block);
    assert.deepEqual(noFile[block].reasons, [types.TRADERS_REASON.fileNoCopy], block);
  }
  assert.equal(noFile.glance.status, "partial");
  assert.equal(noFile.glance.data.listed, null);
  assert.equal(noFile.glance.data.listedValue, null);
  assert.ok(noFile.glance.data.traded24h !== null);
  for (const row of [...noFile.top5.data.rows, ...noFile.positions.data.rows]) assert.equal(row.name, null);
});
const stale = answer("stale");
check("stale: 40 minutes later the file blocks and the cohort are stale and keep their figures", () => {
  for (const block of ["winners", "accountSize", "concentration"]) {
    assert.equal(stale[block].status, "stale", block);
    assert.ok(stale[block].data !== null, block);
  }
  assert.equal(stale.positions.status, "stale");
  assert.ok(stale.positions.reasons.includes(types.TRADERS_REASON.cohortStale));
});
const noVaults = answer("vaults-missing");
check("vaults missing: the vault mark is null on every address row, never false", () => {
  for (const row of [...noVaults.top5.data.rows, ...noVaults.positions.data.rows]) assert.equal(row.vault, null);
  assert.ok(noVaults.top5.reasons.includes(types.TRADERS_REASON.vaultsNoCopy));
});

check("not modified: 304 with no body and the ETag of the normal answer", () => {
  const modified = recording("not-modified");
  assert.equal(modified.response.status, 304);
  assert.equal(modified.response.body, null);
  assert.equal(modified.response.headers.etag, recording("normal").response.headers.etag);
  assert.equal(modified.request.headers["If-None-Match"], modified.response.headers.etag);
});
check("nothing read: 503 TRADERS_OVERVIEW_UNAVAILABLE with Retry-After 5", () => {
  const missing = recording("unavailable").response;
  assert.equal(missing.status, 503);
  assert.equal(missing.body.code, "TRADERS_OVERVIEW_UNAVAILABLE");
  assert.equal(missing.headers["retry-after"], "5");
});
check("section off: 503 TRADERS_DISABLED", () => {
  const off = recording("section-off").response;
  assert.equal(off.status, 503);
  assert.equal(off.body.code, "TRADERS_DISABLED");
});
check("a block that drifts becomes unavailable, the others stay", () => {
  const parsed = parseTradersOverview({ ...normal, top5: { ...normal.top5, data: { nonsense: true } } });
  assert.deepEqual(parsed.top5.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.top5.data, null);
  assert.equal(parsed.glance.status, "ok");
});
check("a bad envelope throws", () => {
  assert.throws(() => parseTradersOverview({ ...normal, asOf: "now" }));
});

// ---- GET /traders/leaderboard (scripts/fixtures/traders/leaderboard-*.json, recorded the same way from the reads of
// 2026-12-18 21:03 to 21:04 UTC: the ranking file and vault list, the data source's first 100 per window and order).
const lbAnswer = (name) => recording(name, "leaderboard").response.body.data;
const lbBlocks = Object.keys(lb.TRADERS_LEADERBOARD_BLOCK_SCHEMAS);
const lbOk = ["normal", "losses-day", "roi-month", "no-volume", "search", "ranked", "ranked-normalized", "ranking-missing", "file-missing-ranked", "stale", "vaults-missing"];
for (const name of lbOk) {
  const raw = lbAnswer(name);
  check(`leaderboard ${name}: envelope and blocks fit, the parser keeps them, data null exactly when unavailable`, () => {
    lb.tradersLeaderboardEnvelopeSchema.parse(raw);
    const parsed = parseTradersLeaderboard(raw);
    const known = new Set(Object.values(types.TRADERS_REASON));
    for (const block of lbBlocks) {
      lb.TRADERS_LEADERBOARD_BLOCK_SCHEMAS[block].parse(raw[block]);
      assert.deepEqual(parsed[block], raw[block], block);
      assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
      for (const reason of raw[block].reasons) assert.ok(known.has(reason), `${block}: ${reason}`);
    }
  });
  check(`leaderboard ${name}: rows ranked 1..n, no more than asked, no name on the data source's rows`, () => {
    const t = raw.table.data;
    if (!t) return;
    assert.ok(t.rows.length <= raw.request.limit && t.rows.length <= t.max && t.rows.length <= t.total);
    t.rows.forEach((row, index) => assert.equal(row.rank, index + 1));
    if (t.source === "ranked") for (const row of t.rows) assert.equal(row.name, null);
  });
}
const lbNormal = lbAnswer("normal");
check("leaderboard normal: listed, week, largest gains first; the glance counts the table's population once", () => {
  const { glance, table } = lbNormal;
  assert.deepEqual([glance.status, table.status, lbNormal.staying.status], ["ok", "ok", "ok"]);
  assert.equal(table.data.total, glance.data.traded);
  assert.equal(glance.data.traded + glance.data.noVolume, glance.data.listed);
  for (let i = 1; i < table.data.rows.length; i += 1) assert.ok(table.data.rows[i].result <= table.data.rows[i - 1].result);
  for (const row of table.data.rows) assert.ok(row.account !== null && row.fills === null && row.winRate === null);
  assert.equal(table.data.accountReadAt, table.readAt);
});
check("leaderboard: ROI above the floor only, with the reason under it; the ROI order holds only accounts above it", () => {
  for (const row of lbNormal.table.data.rows) assert.equal(row.roi === null, row.roiReason !== null);
  const roi = lbAnswer("roi-month");
  assert.equal(roi.table.data.total, roi.glance.data.roiFloor.eligible);
  for (const row of roi.table.data.rows) assert.ok(row.roi !== null && row.account >= roi.glance.data.roiFloor.value && row.volume >= roi.glance.data.roiFloor.volume);
});
check("leaderboard: losses are as easy to reach as gains; no-volume accounts are kept apart and cannot be ranked by ROI", () => {
  const losses = lbAnswer("losses-day").table.data;
  assert.ok(losses.rows[0].result < 0);
  for (let i = 1; i < losses.rows.length; i += 1) assert.ok(losses.rows[i].result >= losses.rows[i - 1].result);
  const idle = lbAnswer("no-volume");
  assert.equal(idle.table.data.total, idle.glance.data.noVolume);
  for (const row of idle.table.data.rows) assert.equal(row.volume, 0);
  assert.equal(idle.table.data.sorts.find((s) => s.value === "roi").available, false);
});
check("leaderboard search: every row holds the fragment, the search is said applied", () => {
  const found = lbAnswer("search");
  assert.ok(found.table.data.rows.length > 0);
  for (const row of found.table.data.rows) assert.ok(row.address.includes(found.request.q));
  assert.deepEqual(found.table.data.search, { applied: true, reason: null });
});
check("leaderboard ranked: fills and round trips apart, win rate from 10 round trips, one account value from the file", () => {
  const ranked = lbAnswer("ranked");
  assert.deepEqual(ranked.table.source, ["hypedexer", "hyperliquid"]);
  for (const row of ranked.table.data.rows) {
    assert.ok(Number.isInteger(row.fills) && Number.isInteger(row.roundTrips));
    if (row.roundTrips < 10) assert.equal(row.winRate, null);
    assert.equal(row.roi, null);
  }
  assert.ok(ranked.table.data.rows.some((row) => row.account === null), "an address the file does not list has no account value");
  assert.equal(ranked.table.data.max, 100);
  assert.deepEqual(ranked.table.data.sorts.filter((s) => !s.available).map((s) => s.value), ["losses", "value", "roi"]);
});
check("leaderboard ranked: a choice the source cannot give is answered with the one applied, and the search says why not", () => {
  const n = lbAnswer("ranked-normalized");
  assert.deepEqual([n.request.window, n.request.sort], ["week", "gains"]);
  assert.equal(n.table.data.search.applied, false);
  assert.equal(n.table.data.search.reason, "The data source cannot be searched by address");
});
check("leaderboard: without the data source the ranked table is unavailable and the glance partial; without the file the ranked rows lose the account value only", () => {
  const missing = lbAnswer("ranking-missing");
  assert.equal(missing.table.status, "unavailable");
  assert.deepEqual(missing.table.reasons, [types.TRADERS_REASON.rankingNotRead]);
  assert.equal(missing.glance.status, "partial");
  assert.equal(missing.glance.data.ranked, null);
  const noFile = lbAnswer("file-missing-ranked");
  assert.equal(noFile.glance.status, "unavailable");
  assert.equal(noFile.table.status, "partial");
  for (const row of noFile.table.data.rows) assert.equal(row.account, null);
});
check("leaderboard stale and vaults missing: stale keeps the figures; the vault mark is null, never false", () => {
  const stale = lbAnswer("stale");
  assert.equal(stale.table.status, "stale");
  assert.ok(stale.table.data !== null);
  const noVaults = lbAnswer("vaults-missing");
  for (const row of noVaults.table.data.rows) assert.equal(row.vault, null);
  assert.ok(noVaults.table.reasons.includes(types.TRADERS_REASON.vaultsNoCopy));
});
check("leaderboard staying: six pairs and all four, each within the top", () => {
  const s = lbNormal.staying.data;
  assert.equal(s.pairs.length, 6);
  for (const pair of s.pairs) assert.ok(pair.count >= s.allFour && pair.count <= s.top);
});
check("leaderboard: 304 with the normal ETag; 503 when the file is missing and nothing else can be served; 400 for a bad search; 503 when off", () => {
  const nm = recording("not-modified", "leaderboard");
  assert.equal(nm.response.status, 304);
  assert.equal(nm.response.headers.etag, recording("normal", "leaderboard").response.headers.etag);
  const none = recording("file-missing", "leaderboard").response;
  assert.equal(none.status, 503);
  assert.equal(none.body.code, "TRADERS_LEADERBOARD_UNAVAILABLE");
  assert.equal(none.headers["retry-after"], "5");
  assert.equal(recording("bad-query", "leaderboard").response.status, 400);
  assert.equal(recording("section-off", "leaderboard").response.body.code, "TRADERS_DISABLED");
});
check("leaderboard: a block that drifts becomes unavailable, the others stay", () => {
  const parsed = parseTradersLeaderboard({ ...lbNormal, staying: { ...lbNormal.staying, data: { pairs: "x" } } });
  assert.deepEqual(parsed.staying.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.table.status, "ok");
});

// ---- GET /traders/activity (scripts/fixtures/traders/activity-*.json: the data source's counts and most active lists
// read 2026-12-18; the hourly samples are the copy read from our API on 2026-12-07 17:51 UTC, our database not being
// reachable for the recording).
const actAnswer = (name) => recording(name, "activity").response.body.data;
const actBlocks = Object.keys(act.TRADERS_ACTIVITY_BLOCK_SCHEMAS);
for (const name of ["normal", "all-1h", "week-7d", "series-fresh", "series-empty", "list-missing", "counts-missing"]) {
  const raw = actAnswer(name);
  check(`activity ${name}: envelope and blocks fit, the parser keeps them, data null exactly when unavailable`, () => {
    act.tradersActivityEnvelopeSchema.parse(raw);
    const parsed = parseTradersActivity(raw);
    const known = new Set(Object.values(types.TRADERS_REASON));
    for (const block of actBlocks) {
      act.TRADERS_ACTIVITY_BLOCK_SCHEMAS[block].parse(raw[block]);
      assert.deepEqual(parsed[block], raw[block], block);
      assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
      for (const reason of raw[block].reasons) assert.ok(known.has(reason), `${block}: ${reason}`);
    }
  });
}
const actNormal = actAnswer("normal");
check("activity normal: the glance shares are the counts divided, the series is stale with its reason, the list is 100 rows read", () => {
  const g = actNormal.glance.data;
  assert.equal(actNormal.glance.status, "ok");
  assert.ok(Math.abs(g.shares.dayOfWeek - g.traded24h.count / g.traded7d.count) < 1e-12);
  assert.ok(Math.abs(g.shares.monthOfAll - g.traded30d.count / g.tradedAll.count) < 1e-12);
  assert.equal(actNormal.series.status, "stale");
  assert.deepEqual(actNormal.series.reasons, [types.TRADERS_REASON.seriesStale]);
  assert.equal(actNormal.series.data.hourInProgress, null);
  const m = actNormal.mostActive.data;
  assert.equal(m.rowsRead, m.rows.length);
  assert.ok(m.rows.length <= 100);
  m.rows.forEach((row, i) => assert.equal(row.rank, i + 1));
  for (const row of m.rows) assert.ok(Math.abs(row.fillsPerMinute - row.fills / (m.hours * 60)) < 1e-9);
});
check("activity series: one slot per hour, the window ends at the last sample, peak and low on complete hours, gaps counted", () => {
  for (const name of ["normal", "all-1h", "week-7d", "series-fresh"]) {
    const s = actAnswer(name).series.data;
    for (let i = 1; i < s.points.length; i += 1) assert.ok(s.points[i].time > s.points[i - 1].time && (s.points[i].time - s.points[i - 1].time) % 3_600_000 === 0);
    const complete = s.points.filter((p) => p.time !== s.hourInProgress);
    assert.equal(s.peak.value, Math.max(...complete.map((p) => p.value)), name);
    assert.equal(s.low.value, Math.min(...complete.map((p) => p.value)), name);
    assert.equal(s.missingHours, s.gaps.reduce((sum, gap) => sum + gap.hours, 0));
  }
  const fresh = actAnswer("series-fresh").series;
  assert.equal(fresh.status, "ok");
  assert.equal(fresh.data.hourInProgress, fresh.data.points.at(-1).time);
  assert.ok(fresh.data.change.to.time < fresh.data.hourInProgress);
});
check("activity weekday: Monday first, each weekday from complete days, the days add up", () => {
  const w = actNormal.weekday.data;
  assert.equal(w.days.reduce((sum, d) => sum + d.days, 0), w.daysComplete);
  for (let i = 1; i < w.days.length; i += 1) assert.ok(w.days[i].weekday > w.days[i - 1].weekday);
});
check("activity: no sample is the real empty state; a missing list or count is said, the rest served", () => {
  const empty = actAnswer("series-empty");
  assert.deepEqual(empty.series.reasons, [types.TRADERS_REASON.seriesEmpty]);
  assert.equal(empty.weekday.data, null);
  assert.deepEqual(actAnswer("list-missing").mostActive.reasons, [types.TRADERS_REASON.activeListNotRead]);
  const counts = actAnswer("counts-missing").glance;
  assert.equal(counts.status, "partial");
  assert.equal(counts.data.traded24h, null);
  assert.equal(counts.data.shares.dayOfWeek, null);
});
check("activity: 304 with the normal ETag, 503 with Retry-After when nothing is read, 400 for a window it does not serve, 503 when off", () => {
  assert.equal(recording("not-modified", "activity").response.headers.etag, recording("normal", "activity").response.headers.etag);
  const none = recording("unavailable", "activity").response;
  assert.equal(none.status, 503);
  assert.equal(none.body.code, "TRADERS_ACTIVITY_UNAVAILABLE");
  assert.equal(none.headers["retry-after"], "5");
  assert.equal(recording("bad-query", "activity").response.status, 400);
  assert.equal(recording("section-off", "activity").response.body.code, "TRADERS_DISABLED");
});

// ---- GET /traders/distribution (scripts/fixtures/traders/distribution-*.json: Hyperliquid's ranking file and vault
// list read 2026-12-18, through the API's real router; "never-traded" from both files read 2027-01-01, through the API's
// own calculation: the first recording with the accounts that never traded counted apart).
const distAnswer = (name) => recording(name, "distribution").response.body.data;
const distBlocks = Object.keys(dist.TRADERS_DISTRIBUTION_BLOCK_SCHEMAS);
const WINDOWS = ["day", "week", "month", "allTime"];
for (const name of ["normal", "stale", "vaults-missing", "never-traded"]) {
  const raw = distAnswer(name);
  check(`distribution ${name}: every block fits, the parser keeps it, data null exactly when unavailable`, () => {
    const parsed = parseTradersDistribution(raw);
    const known = new Set(Object.values(types.TRADERS_REASON));
    for (const block of distBlocks) {
      dist.TRADERS_DISTRIBUTION_BLOCK_SCHEMAS[block].parse(raw[block]);
      assert.deepEqual(parsed[block], raw[block], block);
      assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
      for (const reason of raw[block].reasons) assert.ok(known.has(reason), `${block}: ${reason}`);
    }
  });
}
const distNormal = distAnswer("normal");
check("distribution normal: only Hyperliquid, no address and no name anywhere in the answer", () => {
  for (const block of distBlocks) assert.deepEqual(distNormal[block].source, ["hyperliquid"], block);
  const text = JSON.stringify(distNormal);
  assert.ok(!/0x[0-9a-f]{6}/i.test(text), "an address leaked");
  assert.ok(!/"name"/.test(text), "a name field leaked");
});
check("distribution sizes: the classes hold every listed account and all the value, shares add to one", () => {
  const g = distNormal.glance.data;
  const classes = distNormal.sizes.data.classes;
  assert.equal(classes.reduce((sum, c) => sum + c.accounts, 0), g.listed);
  assert.ok(Math.abs(classes.reduce((sum, c) => sum + c.value, 0) - g.valueListed) < 1);
  assert.ok(Math.abs(classes.reduce((sum, c) => sum + c.accountShare, 0) - 1) < 1e-9);
  assert.ok(Math.abs(classes.reduce((sum, c) => sum + c.valueShare, 0) - 1) < 1e-9);
  const million = classes.filter((c) => c.min >= 1_000_000);
  assert.equal(million.reduce((sum, c) => sum + c.accounts, 0), g.millionPlus.accounts);
  assert.ok(g.mean >= g.median);
});
check("distribution, each window: results by size, the spread and the concentration count the same accounts that traded", () => {
  for (const w of WINDOWS) {
    const r = distNormal.resultBySize.data.windows[w];
    const s = distNormal.spread.data.windows[w];
    const c = distNormal.concentration.data.windows[w];
    assert.equal(r.classes.reduce((sum, x) => sum + x.traded, 0), r.traded, w);
    assert.equal(s.traded, r.traded, w);
    assert.equal(c.volume.population, r.traded, w);
    assert.equal(s.classes.reduce((sum, x) => sum + x.accounts, 0), s.traded, w);
    assert.ok(Math.abs(s.classes.reduce((sum, x) => sum + x.sum, 0) - r.classes.reduce((sum, x) => sum + x.net, 0)) < 1, w);
    assert.equal(c.gains.population, r.classes.reduce((sum, x) => sum + x.inGain, 0), w);
    assert.equal(c.losses.population, r.classes.reduce((sum, x) => sum + x.inLoss, 0), w);
    for (const m of [c.volume, c.gains, c.losses]) {
      for (const t of m.tops) assert.equal(t.share === null, t.top >= m.population, `${w} top ${t.top}`);
      const shares = m.tops.map((t) => t.share).filter((x) => x !== null);
      for (let i = 1; i < shares.length; i += 1) assert.ok(shares[i] >= shares[i - 1], w);
      if (m.half !== null) assert.ok(m.half >= 1 && m.half <= m.population, w);
    }
  }
});
check("distribution never-traded: the classes, the glance and the second concentration count the same accounts", () => {
  const { glance, sizes, concentration } = distAnswer("never-traded");
  const never = glance.data.neverTraded;
  const sum = (key) => sizes.data.classes.reduce((total, c) => total + c.neverTraded[key], 0);
  assert.equal(sum("accounts"), never.accounts);
  assert.ok(Math.abs(sum("value") - never.value) < 1);
  for (const c of sizes.data.classes) assert.ok(c.neverTraded.accounts <= c.accounts && c.neverTraded.value <= c.value + 1e-6, c.key);
  assert.ok(Math.abs(concentration.data.value.total - never.value - concentration.data.valueTraded.total) < 1);
});
check("liquidated wallets: the hours without a liquidation are kept, and an answer without them is still read", () => {
  const raw = recording("normal").response.body.data;
  const withHours = { ...raw, liquidated: { ...raw.liquidated, data: { ...raw.liquidated.data, emptyHours: 5 } } };
  assert.equal(parseTradersOverview(withHours).liquidated.data.emptyHours, 5);
  assert.equal(parseTradersOverview(raw).liquidated.data.emptyHours, undefined);
});
check("distribution: stale keeps the figures, no vault list leaves the vault counts null, 304, 503 when the file is missing or the section off", () => {
  const stale = distAnswer("stale");
  for (const block of distBlocks) assert.equal(stale[block].status, "stale", block);
  assert.deepEqual(stale.glance.data, distNormal.glance.data);
  const noVaults = distAnswer("vaults-missing").sizes;
  assert.equal(noVaults.status, "partial");
  assert.ok(noVaults.data.classes.every((c) => c.vaults === null));
  assert.equal(recording("not-modified", "distribution").response.status, 304);
  const none = recording("unavailable", "distribution").response;
  assert.equal(none.status, 503);
  assert.equal(none.body.code, "TRADERS_DISTRIBUTION_UNAVAILABLE");
  assert.equal(none.headers["retry-after"], "5");
  assert.equal(recording("section-off", "distribution").response.body.code, "TRADERS_DISABLED");
});

// ---- GET /traders/exposure (scripts/fixtures/traders/exposure-*.json: 40 real clearinghouse states read from
// Hyperliquid's public info API on 2026-12-21, through the API's real router; the cases named SYNTHETIC in their scenario
// are built on those states: stale, marks missing, no member read, no copy, nothing readable, section off).
const expoAnswer = (name) => recording(name, "exposure").response.body.data;
const expoBlocks = Object.keys(expo.TRADERS_EXPOSURE_BLOCK_SCHEMAS);
for (const name of ["normal", "stale", "marks-missing", "rates-missing", "empty", "positions-missing"]) {
  const raw = expoAnswer(name);
  check(`exposure ${name}: every block fits, the parser keeps it, data null exactly when unavailable, every reason is known`, () => {
    const parsed = parseTradersExposure(raw);
    const known = new Set(Object.values(types.TRADERS_REASON));
    for (const block of expoBlocks) {
      expo.TRADERS_EXPOSURE_BLOCK_SCHEMAS[block].parse(raw[block]);
      assert.deepEqual(parsed[block], raw[block], block);
      assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
      for (const reason of raw[block].reasons) assert.ok(known.has(reason), `${block}: ${reason}`);
    }
  });
}
const expoNormal = expoAnswer("normal");
check("exposure normal: the positions are sorted by value, each wallet once, every row points at a wallet", () => {
  const p = expoNormal.positions.data;
  for (let i = 1; i < p.rows.length; i += 1) assert.ok(p.rows[i].value <= p.rows[i - 1].value, "order");
  assert.equal(new Set(p.wallets.map((w) => w.address)).size, p.wallets.length);
  for (const row of p.rows) assert.ok(p.wallets[row.wallet], "wallet index");
});
check("exposure normal: a missing liquidation price is null (never 0) and has no distance; the mark is value over size", () => {
  const p = expoNormal.positions.data;
  assert.ok(p.rows.some((row) => row.liquidationPx === null), "the recording has positions without a price");
  for (const row of p.rows) {
    assert.ok(row.liquidationPx === null || row.liquidationPx > 0);
    assert.equal(row.distance === null, row.liquidationPx === null);
    assert.ok(Math.abs(row.markPx - row.value / row.size) < 1e-6 * row.markPx);
  }
});
check("exposure normal: the glance adds up with the list; sides and margin partition the positions; distances add up", () => {
  const g = expoNormal.glance.data;
  const p = expoNormal.positions.data;
  assert.equal(g.longPositions + g.shortPositions, p.rows.length);
  assert.ok(Math.abs(g.longValue - p.rows.filter((r) => r.side === "long").reduce((s, r) => s + r.value, 0)) < 1);
  assert.equal(g.largest.value, p.rows[0].value);
  assert.equal(g.withPosition, p.wallets.length);
  const m = expoNormal.margin.data;
  assert.equal(m.cross.positions + m.isolated.positions, p.rows.length);
  assert.equal(expoNormal.leverage.data.buckets.reduce((s, b) => s + b.positions, 0), p.rows.length);
  const d = expoNormal.distance.data;
  assert.equal(d.counted + d.noPrice + d.above + d.pastMark, p.rows.length);
  assert.equal(d.buckets.reduce((s, b) => s + b.positions, 0), d.counted);
  assert.equal(d.noPrice, p.rows.filter((r) => r.liquidationPx === null).length);
  assert.equal(d.above, p.rows.filter((r) => r.distance !== null && r.distance > 1).length);
});
check("exposure normal: the markets hold the whole value; the liquidations are our table's counts", () => {
  const p = expoNormal.positions.data;
  const k = expoNormal.markets.data;
  assert.ok(Math.abs(k.rows.reduce((s, r) => s + r.value, 0) - p.rows.reduce((s, r) => s + r.value, 0)) < 1);
  assert.equal(k.markets, k.rows.length);
  const l = expoNormal.liquidated.data;
  assert.equal(l.longs + l.shorts, l.events);
  assert.deepEqual(expoNormal.liquidated.source, ["liquidterminal"]);
});
check("exposure: stale keeps the figures, no marks leave null marks and a partial list, an empty copy gives empty lists, no copy leaves only the liquidations", () => {
  const stale = expoAnswer("stale");
  assert.equal(stale.glance.status, "stale");
  assert.deepEqual(stale.glance.reasons, [types.TRADERS_REASON.positionsStale]);
  assert.deepEqual(stale.positions.data.rows, expoNormal.positions.data.rows);
  const bare = expoAnswer("marks-missing");
  assert.equal(bare.positions.status, "partial");
  assert.ok(bare.positions.data.wallets.every((w) => w.vault === null && w.name === null));
  const empty = expoAnswer("empty");
  assert.deepEqual(empty.positions.data.rows, []);
  assert.equal(empty.glance.data.largest, null);
  const none = expoAnswer("positions-missing");
  const unrated = expoAnswer("rates-missing");
  assert.deepEqual([unrated.funding.data, unrated.funding.reasons], [null, [types.TRADERS_REASON.ratesNoCopy]]);
  assert.equal(unrated.markets.status, "ok");
  for (const block of ["glance", "leverage", "margin", "distance", "positions", "markets", "funding"]) {
    assert.equal(none[block].status, "unavailable", block);
    assert.deepEqual(none[block].reasons, [types.TRADERS_REASON.positionsNoCopy], block);
  }
  assert.equal(none.liquidated.status, "ok");
});
check("exposure: 304 on the same ETag, 503 with Retry-After when nothing is readable, 503 when the section is off", () => {
  assert.equal(recording("not-modified", "exposure").response.status, 304);
  assert.equal(recording("not-modified", "exposure").response.headers.etag, recording("normal", "exposure").response.headers.etag);
  const none = recording("unavailable", "exposure").response;
  assert.equal(none.status, 503);
  assert.equal(none.body.code, "TRADERS_EXPOSURE_UNAVAILABLE");
  assert.equal(none.headers["retry-after"], "5");
  assert.equal(recording("section-off", "exposure").response.body.code, "TRADERS_DISABLED");
});
check("exposure: a block that drifts becomes unavailable, the others stay", () => {
  const raw = structuredClone(expoNormal);
  raw.distance.data.counted = "many";
  const parsed = parseTradersExposure(raw);
  assert.equal(parsed.distance.status, "unavailable");
  assert.deepEqual(parsed.distance.reasons, [CONTRACT_MISMATCH]);
  assert.deepEqual(parsed.glance, expoNormal.glance);
});

// ---- GET /traders/days (days-normal.json, recorded by the backend's route test from the samples of 2026-12-07) ----
const days = recording("normal", "days").response.body.data;
check("days: every block fits its schema, with reasons the front knows", () => {
  const known = new Set(Object.values(types.TRADERS_REASON));
  for (const [block, schema] of Object.entries(daily.TRADERS_DAYS_BLOCK_SCHEMAS)) {
    schema.parse(days[block]);
    assert.deepEqual(parseTradersDays(days)[block], days[block], block);
    for (const reason of days[block].reasons) assert.ok(known.has(reason), `${block}: ${reason}`);
  }
});
check("days: one row a UTC day, oldest first; a series that was not read is null, never zero", () => {
  const { rows } = days.active.data;
  assert.ok(rows.length > 20 && rows.every((row, index) => row.day % 86_400_000 === 0 && row.count > 0 && (index === 0 || row.day > rows[index - 1].day)));
  for (const block of ["fees", "liquidated", "btc"]) {
    assert.deepEqual([days[block].status, days[block].data], ["unavailable", null], block);
    assert.ok(days[block].reasons.length > 0, block);
  }
});
check("days: a block that drifts becomes unavailable, the others stay", () => {
  const parsed = parseTradersDays({ ...days, active: { ...days.active, data: { rows: "many" } } });
  assert.deepEqual([parsed.active.status, parsed.active.reasons], ["unavailable", [CONTRACT_MISMATCH]]);
  assert.deepEqual(parsed.fees, days.fees);
});

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\ntraders contract: all checks passed");
