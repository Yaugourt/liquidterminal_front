// Parses the answers the backend recorded for GET /portfolio-margin/overview, /accounts and /history
// (scripts/fixtures/portfolio-margin/*.json, written by the API repo's route test `tests/integration/routes/portfolio-margin.routes.test.ts`
// with PM_RECORD_DIR set: the real router and services called in process; the inputs are Hyperliquid's own answers of
// 2026-12-18 for the reserves and the accounts, and the relay's reserve samples as read on 2026-12-07) with the front's
// own copy of the contract (src/services/portfolio-margin/types.ts), so a drift between the two repos fails loudly.
// No test runner in the repo: run it with `node scripts/check-portfolio-margin-contract.mjs` (Node 22 strips types).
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

const dir = path.resolve("src/services/portfolio-margin");
const types = await import(pathToFileURL(path.join(dir, "types.ts")).href);
const { parsePmOverview, parsePmAccountsPage, parsePmHistory, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);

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

check("no recording names the retired stablecoin", () => {
  for (const name of [...overviews, "overview-unavailable", "accounts-borrowers-2", "history-usdc", "history-hype"]) assert.ok(!JSON.stringify(recording(name)).includes("USDH"), name);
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

console.log(failures.length === 0 ? "\nall checks pass" : `\n${failures.length} check(s) failed`);
process.exit(failures.length === 0 ? 0 : 1);
