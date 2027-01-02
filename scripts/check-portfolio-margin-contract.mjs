// Parses the answers the backend recorded for GET /portfolio-margin/overview, /accounts and /history
// (scripts/fixtures/portfolio-margin/*.json, written by the API repo's route test `tests/integration/routes/portfolio-margin.routes.test.ts`
// with PM_RECORD_DIR set: the real router and services called in process; the inputs are Hyperliquid's own answers of
// 2026-12-18 for the reserves and the accounts, and the relay's reserve samples as read on 2026-12-07) with the front's
// own copy of the contract (src/services/portfolio-margin/types.ts), so a drift between the two repos fails loudly.
// No test runner in the repo: run it with `node scripts/check-portfolio-margin-contract.mjs`.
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
    // Next resolves its own entry points without their extension; Node does not.
    return next(/^next\\/[a-z]+$/.test(specifier) ? specifier + ".js" : specifier, context);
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

// The modules read their environment when they load; nothing here calls the API.
process.env.NEXT_PUBLIC_API ??= "http://localhost";
process.env.NEXT_PUBLIC_PRIVY_AUDIENCE ??= "contract-check";

const dir = path.resolve("src/services/portfolio-margin");
const types = await import(pathToFileURL(path.join(dir, "types.ts")).href);
const { parsePmOverview, parsePmAccountsPage, parsePmHistory, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);

const { fallDays, inRange, largestStep, pastAt, pastCountText, pastNear, pastText, slotAt, slotsOf, stepText } = await import(pathToFileURL(path.resolve("src/components/sections/portfolio-margin/overview/model.ts")).href);

const { countedText, coverOf, dailyRows, daysIn, daySlotsOf, daysPastKink, grownDays, movedOver, rateAt } = await import(pathToFileURL(path.resolve("src/components/sections/portfolio-margin/overview/daily.ts")).href);

const fixtureDir = path.resolve("scripts/fixtures/portfolio-margin");
const recording = (name) => JSON.parse(readFileSync(path.join(fixtureDir, `${name}.json`), "utf8"));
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
const near = (a, b, label) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${label}: ${a} vs ${b}`);

const blockNames = Object.keys(types.PM_OVERVIEW_BLOCK_SCHEMAS);
const overviews = ["overview-normal", "overview-ratios-on", "overview-stale", "overview-accounts-missing"];

for (const name of overviews) {
  const raw = answer(name);
  check(`${name}: envelope fits`, () => types.pmOverviewEnvelopeSchema.parse(raw));
  for (const block of blockNames) check(`${name}: ${block} fits its schema`, () => types.PM_OVERVIEW_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`${name}: parsePmOverview keeps every block as the back sent it`, () => {
    const parsed = parsePmOverview(raw);
    for (const block of blockNames) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(parsed[block], raw[block], block);
    }
  });
  check(`${name}: data is null exactly when a block is unavailable`, () => {
    for (const block of [...blockNames, ...Object.keys(types.PM_NOT_BUILT_BLOCKS)]) assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
  });
  check(`${name}: the liquidations are still not stored (the day they are, this page has a panel to build)`, () => {
    for (const [block, reason] of Object.entries(types.PM_NOT_BUILT_BLOCKS)) {
      assert.equal(raw[block].status, "unavailable", block);
      assert.deepEqual(raw[block].reasons, [reason], block);
    }
  });
}

check("no recording holds the retired stablecoin (spot token 360)", () => {
  for (const name of [...overviews, "overview-unavailable", "accounts-borrowers-2", "history-usdc", "history-hype"]) assert.doesNotMatch(JSON.stringify(recording(name)), /"token(Id)?":360\b/, name);
});

const normal = answer("overview-normal");
check("normal: every block is ok, the read times are set, the ratios are off", () => {
  for (const block of blockNames) {
    assert.equal(normal[block].status, "ok", block);
    assert.ok(Number.isInteger(normal[block].readAt), block);
  }
  assert.equal(normal.asOf.ratiosAt, null);
  assert.equal(normal.accounts.data.stats.ratiosRead, 0);
});
check("normal: the glance adds up from the reserves (borrowed, lent, collateral, never lent + collateral)", () => {
  const rows = normal.reserves.data.rows;
  const g = normal.glance.data;
  near(g.borrowed.usd, rows.reduce((s, r) => s + r.borrowedUsd, 0), "borrowed");
  near(g.lent.usd, rows.filter((r) => r.role === "lent").reduce((s, r) => s + r.suppliedUsd, 0), "lent");
  near(g.collateral.usd, rows.filter((r) => r.role === "collateral").reduce((s, r) => s + r.suppliedUsd, 0), "collateral");
  near(g.accounts.coverage, normal.accounts.data.stats.debtUsd / g.borrowed.usd, "coverage");
});
check("normal: a collateral reserve has no utilization, rate or free liquidity; a lent one has all of them", () => {
  for (const row of normal.reserves.data.rows) {
    const figures = [row.utilization, row.borrowRate, row.supplyRate, row.freeLiquidity];
    if (row.role === "collateral") {
      assert.ok(row.ltv > 0 && figures.every((v) => v === null), row.name);
      near(row.liquidationThreshold, 0.5 + 0.5 * row.ltv, `${row.name} threshold`);
    } else assert.ok(row.ltv === 0 && figures.every((v) => typeof v === "number") && row.liquidationThreshold === null, row.name);
    if (row.capUsed.supply !== null) near(row.capUsed.supply, row.supplied / row.caps.supply.global, `${row.name} supply cap`);
    if (row.capUsed.borrow !== null) near(row.capUsed.borrow, row.borrowed / row.caps.borrow.global, `${row.name} borrow cap`);
  }
});
check("normal: the borrowers come by debt, the suppliers by what they lend, 20 at most; the stats add up", () => {
  const a = normal.accounts.data;
  assert.ok(a.borrowers.length <= a.pageSize && a.suppliers.length <= a.pageSize);
  for (let i = 1; i < a.borrowers.length; i += 1) assert.ok(a.borrowers[i].debtUsd <= a.borrowers[i - 1].debtUsd);
  for (let i = 1; i < a.suppliers.length; i += 1) assert.ok(a.suppliers[i].lentUsd <= a.suppliers[i - 1].lentUsd);
  for (const row of a.borrowers) near(row.debtUsd, row.borrows.reduce((s, b) => s + b.usd, 0), row.address);
  near(a.stats.topShare.share, a.borrowers.slice(0, a.stats.topShare.of).reduce((s, r) => s + r.debtUsd, 0) / a.stats.debtUsd, "top share");
  assert.ok(a.stats.withDebt <= a.stats.found && a.stats.found <= a.stats.checked);
});
check("normal: a hedge is a short on the perp of a collateral token the account holds", () => {
  for (const row of [...normal.accounts.data.borrowers, ...normal.accounts.data.suppliers]) {
    for (const short of row.shorts) {
      assert.ok(short.size < 0, row.address);
      assert.ok(row.collateral.some((c) => c.name === short.coin || (c.name === "UBTC" && short.coin === "BTC")), row.address);
    }
  }
});

const ratios = answer("overview-ratios-on");
check("ratios on: every borrower of the first page has a ratio and its read time", () => {
  assert.ok(ratios.accounts.data.borrowers.every((r) => typeof r.marginRatio === "number" && Number.isInteger(r.ratioAt)));
  assert.ok(Number.isInteger(ratios.asOf.ratiosAt));
});
check("stale: the reserves say so with the reason, and keep their figures", () => {
  const stale = answer("overview-stale");
  assert.equal(stale.reserves.status, "stale");
  assert.deepEqual(stale.reserves.reasons, ["PM_RESERVES_STALE"]);
  assert.deepEqual(stale.reserves.data.rows.map((r) => r.name), normal.reserves.data.rows.map((r) => r.name));
});
check("accounts missing: the glance is partial with no accounts, the accounts block unavailable", () => {
  const missing = answer("overview-accounts-missing");
  assert.equal(missing.glance.status, "partial");
  assert.equal(missing.glance.data.accounts, null);
  assert.deepEqual(missing.accounts, { status: "unavailable", readAt: null, source: [], reasons: ["PM_ACCOUNTS_NO_COPY"], data: null });
});
check("unavailable: 503 with Retry-After and its code", () => {
  const r = recording("overview-unavailable").response;
  assert.equal(r.status, 503);
  assert.equal(r.headers["retry-after"], "5");
  assert.equal(r.body.code, "PM_OVERVIEW_UNAVAILABLE");
});
check("accounts page 2: fits, rows 21 to 40 of the borrowers", () => {
  const page = parsePmAccountsPage(answer("accounts-borrowers-2"));
  assert.equal(page.list.data.page, 2);
  assert.equal(page.list.data.rows.length, Math.min(20, page.list.data.total - 20));
  assert.ok(page.list.data.rows[0].debtUsd <= normal.accounts.data.borrowers.at(-1).debtUsd);
});
for (const name of ["history-usdc", "history-hype"]) {
  check(`${name}: fits, samples in time order, the caps of the documentation`, () => {
    const h = parsePmHistory(answer(name));
    const points = h.history.data.points;
    assert.ok(points.length > 0);
    for (let i = 1; i < points.length; i += 1) assert.ok(points[i].t > points[i - 1].t);
    assert.equal(h.history.data.kink === null, h.role === "collateral");
    if (h.role === "collateral") assert.equal(h.history.data.caps.borrow, null);
  });
}

check("normal: the estimate of a fall covers the borrowers of the page, each at most once, the first to pass first", () => {
  const d = normal.stress.data;
  assert.equal(d.borrowers, normal.accounts.data.stats.withDebt);
  near(d.debtUsd, normal.accounts.data.stats.debtUsd, "debt");
  near(d.coverage, normal.glance.data.accounts.coverage, "coverage");
  near(d.oraclePx, normal.reserves.data.rows.find((r) => r.name === d.token).oraclePx, "price");
  assert.equal(new Set(d.crossings.map((c) => c.address)).size, d.crossings.length);
  for (let i = 1; i < d.crossings.length; i += 1) assert.ok(d.crossings[i].fall >= d.crossings[i - 1].fall);
  for (const c of d.crossings) {
    assert.ok(c.fall >= 0 && c.fall <= d.maxFall, c.address);
    const row = normal.accounts.data.borrowers.find((r) => r.address === c.address);
    if (row) near(c.debtUsd, row.debtUsd, c.address);
  }
  const { usd, accounts } = pastAt(d, 0.2);
  // Worked out apart, from the recorded accounts and the documentation's formula.
  assert.deepEqual([accounts, (usd / 1e6).toFixed(1)], [7, "33.8"]);
  assert.equal(pastAt(d, 0).usd, 0);
  // Two accounts of $21.4M and $15.4M cross at -18.2% and -20.1%: -20% is a range, the other round falls are figures.
  assert.deepEqual([0, 0.1, 0.2, 0.3, 0.5].map((fall) => pastText(pastNear(d, fall))), ["$0", "$0", "$7.77M to $49.2M", "$50.2M", "$63.4M"]);
  assert.equal(pastCountText(pastNear(d, 0.2)), "5 to 8");
  assert.equal(stepText(largestStep(d)), "$21.4M at about -18%");
  assert.equal(largestStep({ ...d, crossings: d.crossings.filter((c) => c.debtUsd < 5e6) }), null);
});
check("history-hype: the days the price fell 5% or more, and what the supply did, counted day by day another way", () => {
  const points = answer("history-hype").history.data.points;
  const readAt = answer("history-hype").history.readAt;
  const days = fallDays(points, readAt);
  // The 20:00 UTC samples are the last ones of a day: compare each with the one 24 hours before.
  const at20 = points.filter((p) => new Date(p.t).getUTCHours() === 20);
  const expected = at20.flatMap((p) => {
    const before = at20.find((q) => q.t === p.t - 86_400_000);
    return before && Date.parse(new Date(p.t).toISOString().slice(0, 10)) + 86_400_000 <= readAt && p.oraclePx / before.oraclePx <= 0.95 ? [[new Date(p.t).toISOString().slice(0, 10), p.supplied < before.supplied]] : [];
  });
  assert.deepEqual(days.map((d) => [new Date(d.day).toISOString().slice(0, 10), d.supplied < 0]), expected);
  assert.deepEqual([days.length, days.filter((d) => d.supplied < 0).length], [7, 3]);
  // A day still running, a missing price and a missing day are not compared.
  assert.equal(fallDays(points.map((p) => ({ ...p, oraclePx: null })), readAt).length, 0);
  // The samples were read at 22:14 on 7 December: the 20:00 one is there and 5% down, but that day is not over.
  const today = Date.parse("2026-12-07");
  assert.ok(readAt < today + 86_400_000);
  assert.equal(fallDays(points, today + 86_400_000).length, 8);
  assert.equal(fallDays(points.slice(0, -1), today + 86_400_000).length, 7);
});

check("history-usdc: every reading is on the documented curve, and the days add up", () => {
  const { data: { points }, readAt } = answer("history-usdc").history;
  for (const p of points) assert.ok(Math.abs(p.borrowRate - rateAt(p.utilization)) < 1e-6, new Date(p.t).toISOString());
  assert.equal(rateAt(1).toFixed(4), "1.0000");
  const days = dailyRows(points, readAt);
  assert.equal(days.reduce((n, day) => n + day.readings, 0), points.length);
  // The changes of every day but the first are the move from the first day's last reading to the last one.
  const moved = days.slice(1).reduce((total, day) => total + day.suppliedChange, 0);
  assert.ok(Math.abs(moved - (days.at(-1).supplied - days[0].supplied)) < 0.01);
  // One day worked out apart: six readings, borrowed x price x rate / 365, averaged.
  const day = days[10];
  const list = points.filter((p) => new Date(p.t).toISOString().slice(0, 10) === day.day);
  assert.equal(list.length, 6);
  assert.ok(Math.abs(day.interestUsd - list.reduce((n, p) => n + p.borrowed * p.oraclePx * p.borrowRate, 0) / 6 / 365) < 0.01);
  // The first day (from 12:00) and the one still running are not whole: neither is among the days counted.
  assert.deepEqual([days.length, days.filter((row) => row.partial).map((row) => row.day)], [76, ["2026-09-23", "2026-12-07"]]);
  const pastWhole = days.slice(1, -1).filter((row) => points.some((p) => new Date(p.t).toISOString().slice(0, 10) === row.day && p.utilization > 0.8)).length;
  assert.deepEqual(daysPastKink(days), { past: pastWhole, days: 74 });
  // A day without a reading is an empty slot, and the day after it has no change.
  const holed = dailyRows(points.filter((p) => new Date(p.t).toISOString().slice(0, 10) !== day.day), readAt);
  assert.equal(daySlotsOf(holed, (row) => row.interestUsd, 200).filter((slot) => slot.value === null).length, 1);
  assert.equal(holed[10].suppliedChange, null);
  assert.equal(dailyRows(points.map((p) => ({ ...p, oraclePx: null })), readAt)[3].interestUsd, null);
});
check("normal: the borrowers' cover on HYPE, from the 20 rows of the page", () => {
  const cover = coverOf(normal.accounts.data.borrowers, "HYPE");
  assert.deepEqual([cover.rows.length, cover.bare], [19, 7]);
  assert.deepEqual([Math.round(cover.rows[0].heldUsd / 1e5) / 10, cover.rows[0].shortUsd], [33.9, 0]);
  assert.equal(Math.round(cover.rows[1].shortUsd / 1e5) / 10, 21.6);
  assert.equal(coverOf(normal.accounts.data.borrowers, "NONE"), null);
  // A short covers its own account only. Three accounts are short more than they post: adding the shorts up gives 39.0%.
  const over = cover.rows.filter((row) => row.shortUsd > row.heldUsd);
  assert.deepEqual([over.length, cover.over], [3, 3]);
  for (const row of cover.rows) assert.equal(row.coveredUsd, Math.min(row.heldUsd, row.shortUsd));
  assert.equal(((100 * cover.rows.reduce((total, row) => total + row.shortUsd, 0)) / cover.heldUsd).toFixed(1), "39.0");
  assert.equal(((100 * cover.coveredUsd) / cover.heldUsd).toFixed(1), "37.0");
  assert.equal((cover.coveredUsd / 1e6).toFixed(1), "69.7");
});
check("a short larger than what its account posts covers that account alone", () => {
  const row = (address, held, short) => ({ address, debtUsd: 1, collateral: [{ name: "HYPE", usd: held }], shorts: short > 0 ? [{ coin: "HYPE", notionalUsd: short }] : [] });
  const cover = coverOf([row("a", 100, 300), row("b", 100, 0)], "HYPE");
  assert.deepEqual([cover.coveredUsd, cover.heldUsd, cover.over, cover.bare], [100, 200, 1, 1]);
});

check("normal: the cover says it counts the first page of borrowers, out of how many", () => {
  const { borrowers, stats } = normal.accounts.data;
  assert.ok(stats.withDebt > borrowers.length, "the recording holds more borrowers than a page");
  assert.equal(countedText(borrowers.length, stats.withDebt), `20 of ${stats.withDebt}, by debt`);
  assert.equal(countedText(7, 7), "7, by debt");
});
check("history-usdc: the day still running is not one of the days the supply grew on", () => {
  const { points, readAt } = { points: answer("history-usdc").history.data.points, readAt: answer("history-usdc").history.readAt };
  const days = dailyRows(points, readAt);
  const today = days.at(-1);
  assert.ok(today.at + 86_400_000 > readAt && today.suppliedChange !== null, "the last day of the recording is running");
  const whole = days.slice(1, -1);
  assert.deepEqual(grownDays(days, readAt), { grew: whole.filter((day) => day.suppliedChange > 0).length, of: whole.length });
  // Once the day is over it counts.
  assert.equal(grownDays(days, today.at + 86_400_000).of, whole.length + 1);
});

check("history-hype: from 20:00 on, the day still running is not a whole day", () => {
  const { data: { points }, readAt } = answer("history-hype").history;
  const today = dailyRows(points, readAt).at(-1);
  assert.deepEqual([today.day, today.readings, today.partial], ["2026-12-07", 6, true]);
  assert.equal(dailyRows(points, today.at + 86_400_000).at(-1).partial, false);
});
check("history-usdc: a range holds whole days, the first compared with the day before it", () => {
  const { data: { points }, readAt } = answer("history-usdc").history;
  const all = dailyRows(points, readAt);
  for (const [range, length] of [["7d", 7], ["30d", 30], ["all", 76]]) {
    const days = daysIn(all, range);
    assert.equal(days.length, length, range);
    assert.deepEqual(days, all.slice(-length), range);
    // What the head figure says is the sum of the bars.
    for (const side of ["supplied", "borrowed"]) {
      const bars = days.reduce((total, row) => total + (row[`${side}Change`] ?? 0), 0);
      assert.ok(Math.abs(movedOver(days, side).change - bars) < 0.01, `${range} ${side}`);
    }
  }
  const week = daysIn(all, "7d");
  assert.deepEqual([week[0].readings, week[0].partial, week[0].suppliedChange !== null], [6, false, true]);
  assert.equal(movedOver([], "supplied"), null);
});
check("history-usdc: a missing sample keeps its place on the axis, empty", () => {
  const { points } = answer("history-usdc").history.data;
  const whole = slotsOf(points);
  assert.deepEqual(whole.map((slot) => slot.point), points);
  const holed = slotsOf(points.filter((_, i) => i < 100 || i > 105));
  assert.equal(holed.length, points.length);
  assert.deepEqual(holed.flatMap((slot, i) => (slot.point === null ? [i] : [])), [100, 101, 102, 103, 104, 105]);
  assert.deepEqual(holed.map((slot) => slot.t), points.map((p) => p.t));
  assert.equal(slotAt(holed, points[106].t), 106);
  assert.deepEqual(slotsOf([]), []);
  assert.equal(slotsOf(inRange(points, "7d")).length, inRange(points, "7d").length);
});
check("accounts off: the scan switched off is said in its own words, never as a reading on its way", () => {
  const off = parsePmOverview(answer("overview-accounts-off"));
  assert.deepEqual([off.accounts.reasons, off.accounts.data, off.stress.reasons], [[types.PM_REASON.accountsOff], null, [types.PM_REASON.accountsOff]]);
  assert.equal(off.reserves.status, "ok");
  assert.deepEqual(parsePmOverview(answer("overview-accounts-missing")).accounts.reasons, [types.PM_REASON.accountsNoCopy]);
});

console.log(failures.length === 0 ? "\nall checks pass" : `\n${failures.length} check(s) failed`);
process.exit(failures.length === 0 ? 0 : 1);
