// Parses the answers the backend recorded for GET /priority-fees/overview (scripts/fixtures/priority-fees/overview-*.json:
// the real router, service and pure code of the API repo called in process, with copies made from the upstream answers
// read on 2026-12-18 between 19:12 and 19:18 UTC, a fake store and a fixed clock; the winners of the gossip auctions are
// addresses kept for documentation, masked and given their key by the code of the API) with the front's own copy of the
// contract (src/services/priority-fees/types.ts), so a drift between the two repos fails loudly.
// Run it with `node scripts/check-priority-fees-contract.mjs`.
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { isIP } from "node:net";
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
  }
  // Compiled rather than stripped: some shared formatters import types without the \`type\` word.
  import { readFileSync } from "node:fs";
  import ts from ${JSON.stringify(import.meta.resolve("typescript"))};
  export async function load(url, context, next) {
    if (!/\\.tsx?$/.test(url)) return next(url, context);
    const source = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    return { format: "module", source, shortCircuit: true };
  }`;
register("data:text/javascript," + encodeURIComponent(hooks));

const dir = path.resolve("src/services/priority-fees");
const types = await import(pathToFileURL(path.join(dir, "types.ts")).href);
const { parsePriorityFeesOverview, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);

const overviewDir = path.resolve("src/components/sections/priority-fees/overview");
const { absentSlots, absentWords, gossipPrices, payersOff, priorityUse, unpricedWords, USE_DAYS } = await import(pathToFileURL(path.join(overviewDir, "model.ts")).href);
const { priorityFeesFaq } = await import(pathToFileURL(path.join(overviewDir, "faq.ts")).href);

const fixtureDir = path.resolve("scripts/fixtures/priority-fees");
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

const blockNames = Object.keys(types.PRIORITY_FEES_BLOCK_SCHEMAS);
for (const name of ["normal", "stale", "partial", "payers-off"]) {
  const raw = answer(name);
  for (const block of blockNames) check(`${name}: ${block} fits its schema`, () => types.PRIORITY_FEES_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`${name}: parsePriorityFeesOverview keeps every block as the back sent it`, () => {
    const parsed = parsePriorityFeesOverview(raw);
    for (const block of blockNames) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`${name}: data is null exactly when a block is unavailable`, () => {
    for (const block of blockNames) assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
  });
  check(`${name}: no whole IP address in the answer`, () => assert.deepEqual((JSON.stringify(raw).match(/[0-9A-Fa-f:.]{3,}/g) ?? []).filter((text) => isIP(text) !== 0), []));
  check(`${name}: no block outside the contract`, () => assert.deepEqual(Object.keys(raw).sort(), [...blockNames].sort()));
}

const normal = answer("normal");
check("normal: every order priority block and the live auctions are ok with a read time", () => {
  for (const block of blockNames.filter((b) => b !== "gossipCycles")) {
    assert.equal(normal[block].status, "ok", block);
    assert.ok(Number.isInteger(normal[block].readAt), block);
  }
});
check("normal: the gossip copy holds one hour, so its block is partial and says it is short", () => {
  assert.equal(normal.gossipCycles.status, "partial");
  assert.deepEqual(normal.gossipCycles.reasons, ["PF_GOSSIP_HISTORY_SHORT"]);
  const g = normal.gossipCycles.data;
  assert.equal(g.priced + g.unpriced, g.auctions);
  assert.ok(g.from <= g.to);
  assert.ok(g.winners.reduce((n, w) => n + w.won, 0) <= g.auctions);
  for (const w of g.winners) assert.ok(w.priced <= w.won, w.ip);
});
check("normal: the 24 hourly slices add up to the 24 hour window (one rollup, slices differenced)", () => {
  const sum = normal.hourly.data.slices.reduce((s, x) => s + x.hype, 0);
  assert.equal(normal.hourly.data.answered, 24);
  assert.ok(Math.abs(sum - normal.window24h.data.hype) < 1e-6, `${sum} vs ${normal.window24h.data.hype}`);
});
check("normal: payers are sorted, at most 100, and never sum above the window", () => {
  for (const key of ["payers24h", "payers7d"]) {
    const rows = normal[key].data.rows;
    assert.ok(rows.length <= 100, key);
    for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i].hype <= rows[i - 1].hype, key);
  }
  const sum24 = normal.payers24h.data.rows.reduce((s, r) => s + r.hype, 0);
  assert.ok(sum24 <= normal.window24h.data.hype * 1.01, "the 100 payers of 24h paid more than the window");
});
check("normal: fills are newest first, each paid a fee and has a value", () => {
  const rows = normal.fills.data.rows;
  for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i].time <= rows[i - 1].time);
  for (const f of rows) assert.ok(f.hype > 0 && f.notional > 0);
});
check("normal: days are in order, one per day, the 7 day window is wider than the 24 hour one", () => {
  const days = normal.daily.data.days.map((d) => d.day);
  for (let i = 1; i < days.length; i += 1) assert.ok(days[i] > days[i - 1]);
  assert.ok(normal.window7d.data.hype >= normal.window24h.data.hype);
});
check("normal: a live slot with no previous winner has no key either", () => {
  const { slots } = normal.gossipLive.data;
  assert.ok(slots.some((s) => s.previousWinner === null));
  for (const s of slots) assert.equal(s.previousWinner === null, s.previousWinnerKey === null);
});
check("normal: one key per winner, the same in the table, in the auctions over and in the live ones", () => {
  const { winners, recent } = normal.gossipCycles.data;
  const ipOf = new Map(winners.map((w) => [w.key, w.ip]));
  assert.equal(ipOf.size, winners.length);
  for (const c of recent) if (c.winnerKey !== null) assert.equal(ipOf.get(c.winnerKey), c.winner);
  for (const s of normal.gossipLive.data.slots) if (s.previousWinnerKey !== null) assert.equal(ipOf.get(s.previousWinnerKey), s.previousWinner);
});
check("contract: two winners of one network are two rows, and a whole address is refused", () => {
  const block = normal.gossipCycles;
  const [first] = block.data.winners;
  const twin = { ...first, key: "0123456789abcdef" };
  const parse = (winners) => parsePriorityFeesOverview({ ...normal, gossipCycles: { ...block, data: { ...block.data, winners } } }).gossipCycles;
  assert.deepEqual(parse([first, twin]).data.winners, [first, twin]);
  for (const ip of ["192.0.2.10", "2001:db8::6", "::ffff:192.0.2.10"]) assert.equal(parse([{ ...first, ip }]).reasons[0], CONTRACT_MISMATCH, ip);
  for (const ip of ["192.0.2.x", "2001:db8:0:1:x", "hidden"]) assert.equal(parse([{ ...first, ip }]).data.winners[0].ip, ip);
});

// The figures of "Fills and addresses that pay" are worked out again from the raw days, by another way than the page's.
const counted = normal.daily.data.days.filter((d) => !d.partial && d.fills !== null && d.allFills);
const lower = (values) => values.find((value) => values.filter((other) => other < value).length < values.length / 2 && values.filter((other) => other <= value).length >= values.length / 2);
const middleOf = (values) => (lower(values) - lower(values.map((value) => -value))) / 2;
check("use: a share is the fills that paid over every fill, and a day without its counts is a hole, never a zero", () => {
  const use = priorityUse(normal.daily.data.days);
  const raw = new Map(normal.daily.data.days.map((d) => [d.day, d]));
  for (const d of use.days) {
    const { fills, allFills, payers } = raw.get(d.day);
    if (fills === null) assert.deepEqual([d.share, d.payers], [null, null], d.day);
    else assert.ok(Math.abs(d.share * allFills - fills) < 1e-3 && d.payers === payers && d.share > 0 && d.share < 1, d.day);
  }
  assert.deepEqual([use.days.length, use.notCounted, use.days.length - use.notCounted], [249, 17, counted.length]);
  assert.deepEqual(use.days.filter((d) => d.share === null).map((d) => d.day).filter((_, i, all) => i === 0 || i === all.length - 1), ["2026-11-26", "2026-12-12"]);
});
check("use: the medians, the highest day and the last one", () => {
  const use = priorityUse(normal.daily.data.days);
  const latest = counted.slice(-USE_DAYS);
  const first = counted.slice(0, USE_DAYS);
  for (const [median, days] of [[use.latest, latest], [use.first, first]]) {
    assert.equal(median.share, middleOf(days.map((d) => d.fills / d.allFills)));
    assert.equal(median.payers, middleOf(days.map((d) => d.payers)));
  }
  assert.equal(use.highest.share, Math.max(...counted.map((d) => d.fills / d.allFills)));
  assert.equal(use.last.day, "2026-12-17");
  console.log(`     latest ${(use.latest.share * 100).toFixed(2)}% and ${use.latest.payers} addresses, first ${(use.first.share * 100).toFixed(2)}% and ${use.first.payers}, highest ${(use.highest.share * 100).toFixed(2)}% on ${use.highest.day}`);
});
check("use: an answer without the counts gives no chart", () => {
  assert.equal(priorityUse(normal.daily.data.days.map(({ day, hype, partial, closeUsd, btcRange }) => ({ day, hype, partial, closeUsd, btcRange }))), null);
});

const stale = answer("stale");
check("stale: the copies past three cadences are stale with PF_COPY_STALE and keep their data", () => {
  for (const block of ["window24h", "window7d", "hourly", "payers24h", "payers7d", "fills", "gossipLive"]) {
    assert.equal(stale[block].status, "stale", block);
    assert.deepEqual(stale[block].reasons, ["PF_COPY_STALE"], block);
    assert.deepEqual(stale[block].data, normal[block].data, block);
  }
  assert.equal(stale.daily.status, "ok", "hourly cadence: not stale after 51 minutes");
});

check("gossip prices: a price is the one of the recent auctions, and the totals add the same ones", () => {
  const g = normal.gossipCycles.data;
  const view = gossipPrices(g.costs);
  const recent = new Map(g.recent.map((c) => [`${c.slot}|${c.start}`, c.price]));
  for (const row of view.rows) {
    const kept = recent.get(`${row.slot}|${row.start}`);
    assert.equal(row.price, kept);
    assert.ok(row.price >= view.floor);
  }
  assert.deepEqual([view.auctions, view.rows.length, view.stored, view.recovered], [g.auctions, 40, 12, 28]);
  assert.deepEqual([g.priced, g.unpriced], [view.rows.length + view.unsold, view.waiting + view.unread]);
  const sum = view.rows.reduce((total, row) => total + row.price, 0);
  for (const total of [g.burned, ...[g.byDay, g.bySlot, g.winners].map((rows) => rows.reduce((all, row) => all + row.burned, 0))]) assert.ok(Math.abs(total - sum) < 1e-8, `${total} against ${sum}`);
  for (const slot of view.slots) {
    const prices = view.rows.filter((row) => row.slot === slot.slot).map((row) => row.price);
    assert.equal(slot.median, middleOf(prices));
    assert.deepEqual([slot.lowest, slot.highest], [Math.min(...prices), Math.max(...prices)]);
  }
  assert.deepEqual(unpricedWords(view), []);
  // Three slots run, two are in the stored readings: every panel that adds them up says which one is missing.
  assert.deepEqual(absentSlots(normal), [2]);
  assert.deepEqual(absentWords([2]), ["Slot 2: not in the stored readings"]);
  assert.deepEqual([absentSlots({ ...normal, gossipLive: { ...normal.gossipLive, data: null } }), absentWords([])], [[], []]);
  console.log(`     ${view.slots.map((s) => `slot ${s.slot}: median ${s.median}, ${s.lowest} to ${s.highest}`).join("; ")}`);
});
check("gossip prices: an auction that waits for the next one has no price, and an older back gives no panel", () => {
  const view = gossipPrices(stale.gossipCycles.data.costs);
  assert.deepEqual([view.auctions, view.rows.length, view.waiting], [42, 40, 2]);
  assert.deepEqual(unpricedWords(view), ["2 auctions waiting for the next one: no price yet"]);
  // Unread is not a missing reading: the source kept no price, and the next auction started at the floor or was not kept either.
  assert.deepEqual(unpricedWords({ unsold: 0, waiting: 0, unread: 1 }), ["1 auction without a price: neither stored nor given by the next one"]);
  assert.equal(gossipPrices(undefined), null);
});

const partial = answer("partial");
check("partial: the blocks with no copy are unavailable with their reason, the others are served", () => {
  const reasons = { window7d: "PF_WINDOW_7D_NO_DATA", daily: "PF_DAILY_NO_DATA", payers24h: "PF_PAYERS_NO_DATA", payers7d: "PF_PAYERS_NO_DATA", fills: "PF_FILLS_NO_DATA", gossipCycles: "PF_GOSSIP_HISTORY_NO_DATA" };
  for (const [block, reason] of Object.entries(reasons)) {
    assert.equal(partial[block].status, "unavailable", block);
    assert.deepEqual(partial[block].reasons, [reason], block);
  }
  for (const block of ["window24h", "hourly", "gossipLive"]) assert.ok(partial[block].data !== null, block);
});

check("payers off: the two rankings say they are switched off, and only that reason is a switch", () => {
  const off = answer("payers-off");
  for (const block of ["payers24h", "payers7d"]) assert.deepEqual(off[block], { status: "unavailable", readAt: null, source: [], reasons: [types.PAYERS_OFF_REASON], data: null }, block);
  assert.equal(payersOff(parsePriorityFeesOverview(off)), true);
  // A ranking that could not be read is a failure with its Retry, and a page with no answer yet says nothing.
  for (const name of ["normal", "stale", "partial"]) assert.equal(payersOff(answer(name)), false, name);
  assert.equal(payersOff(null), false);
  assert.equal(payersOff({ ...normal, payers24h: off.payers24h }), false, "one window still has its ranking");
});
check("payers off: the questions about the ranking leave the page, the others stay", () => {
  const all = priorityFeesFaq(false).map((entry) => entry.q);
  const left = priorityFeesFaq(true).map((entry) => entry.q);
  assert.deepEqual(all.filter((q) => !left.includes(q)), ["Do the largest payers pay more each time?", "Who are the payers?"]);
  assert.ok(left.every((q) => all.includes(q)));
});

check("not modified: 304 with no body and the ETag of the normal answer", () => {
  const modified = recording("not-modified");
  assert.equal(modified.response.status, 304);
  assert.equal(modified.response.body, null);
  assert.equal(modified.response.headers.etag, recording("normal").response.headers.etag);
});
check("empty: no copy at all, 503 PRIORITY_FEES_OVERVIEW_UNAVAILABLE with Retry-After 5", () => {
  const empty = recording("empty").response;
  assert.equal(empty.status, 503);
  assert.equal(empty.body.code, "PRIORITY_FEES_OVERVIEW_UNAVAILABLE");
  assert.equal(empty.headers["retry-after"], "5");
});
check("section off: 503 PRIORITY_FEES_DISABLED", () => {
  const off = recording("section-off").response;
  assert.equal(off.status, 503);
  assert.equal(off.body.code, "PRIORITY_FEES_DISABLED");
});
check("a block that drifts becomes unavailable, the others stay", () => {
  const parsed = parsePriorityFeesOverview({ ...normal, fills: { ...normal.fills, data: { nonsense: true } } });
  assert.deepEqual(parsed.fills.reasons, [CONTRACT_MISMATCH]);
  assert.equal(parsed.fills.data, null);
  assert.equal(parsed.window24h.status, "ok");
});
check("a body that is not an object throws", () => {
  assert.throws(() => parsePriorityFeesOverview("nope"));
});

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\npriority-fees contract: all checks passed");
