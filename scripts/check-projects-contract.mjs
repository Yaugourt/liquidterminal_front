// Parses the answers the backend recorded for GET /projects/overview (scripts/fixtures/projects/overview-*.json: the
// real service and pure code of the API repo called in process on the production read of 2026-12-07 12:28 UTC, the
// clock set to that read) with the front's own copy of the contract (src/services/projects/types.ts), so a drift
// between the two repos fails loudly. Run it with `node scripts/check-projects-contract.mjs` (Node 22 strips types).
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

const dir = path.resolve("src/services/projects");
const types = await import(pathToFileURL(path.join(dir, "types.ts")).href);
const { parseProjectsOverview, CONTRACT_MISMATCH } = await import(pathToFileURL(path.join(dir, "parse.ts")).href);

const { againstHype, movesView } = await import(pathToFileURL(path.resolve("src/components/sections/projects/overview/model.ts")).href);

const fixtureDir = path.resolve("scripts/fixtures/projects");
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

/** `parsed` with the changes over 7 days of `raw`, once each is checked: kept when the answer says the day they end on, left out with a reason when it does not (an older back relayed the index's own). */
function changesAs(raw, parsed) {
  if (!raw) return parsed;
  const index = (row) => row.index ?? row;
  parsed.rows.forEach((row, i) => {
    const [got, sent] = [index(row), index(raw.rows[i])];
    if (raw.change7dTo !== undefined || sent.change7d === null) assert.deepEqual([got.change7d, got.change7dGap], [sent.change7d, sent.change7dGap], row.title);
    else assert.deepEqual([got.change7d, got.change7dGap], [null, "not_stored"], row.title);
  });
  return { ...parsed, rows: parsed.rows.map((row, i) => (row.index ? { ...row, index: raw.rows[i].index } : { ...row, change7d: raw.rows[i].change7d, change7dGap: raw.rows[i].change7dGap })) };
}

const everyBlock = Object.keys(types.PROJECTS_OVERVIEW_BLOCK_SCHEMAS);
// The recordings but `history` are of before the stored days were served: they stand for an older back.
const blocksOf = (raw) => everyBlock.filter((block) => raw[block] !== undefined);
const ABSENT = { status: "unavailable", readAt: null, source: [], reasons: [], data: null };
const blockNames = everyBlock.filter((name) => name !== "history");
for (const name of ["normal", "moves", "history", "index-missing", "stale", "empty"]) {
  const raw = answer(name);
  const blockNames = blocksOf(raw);
  check(`${name}: a block the back does not send is absent, not broken`, () => {
    const parsed = parseProjectsOverview(raw);
    for (const block of everyBlock) if (!blockNames.includes(block)) assert.deepEqual(parsed[block], ABSENT, block);
    assert.deepEqual(everyBlock.filter((block) => !blockNames.includes(block)), name === "history" ? [] : ["history"]);
  });
  check(`${name}: envelope fits`, () => types.projectsOverviewEnvelopeSchema.parse(raw));
  for (const block of blockNames) check(`${name}: ${block} fits its schema`, () => types.PROJECTS_OVERVIEW_BLOCK_SCHEMAS[block].parse(raw[block]));
  check(`${name}: parseProjectsOverview keeps every block as the back sent it`, () => {
    const parsed = parseProjectsOverview(raw);
    for (const block of blockNames) {
      assert.notEqual(parsed[block].reasons[0], CONTRACT_MISMATCH, `${block} was replaced by a mismatch block`);
      assert.deepEqual(block === "byValue" ? { ...parsed[block], data: changesAs(raw[block].data, parsed[block].data) } : parsed[block], raw[block], block);
    }
  });
  check(`${name}: data is null exactly when a block is unavailable`, () => {
    for (const block of blockNames) assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
  });
  check(`${name}: the index block never names a source of ours, the directory blocks name Liquid Terminal`, () => {
    if (raw.byValue.data) {
      assert.deepEqual(raw.byValue.source, []);
      assert.equal(raw.byValue.data.origin, "third-party-index");
    }
    for (const block of ["glance", "byCategory", "batches"]) if (raw[block].data) assert.deepEqual(raw[block].source, ["liquidterminal"], block);
  });
}

const normal = answer("normal");
check("normal: every block is ok and dated, but the daily reading of the histories, which the recording is older than", () => {
  for (const block of blockNames.filter((name) => name !== "moves")) {
    assert.equal(normal[block].status, "ok", block);
    assert.ok(Number.isInteger(normal[block].readAt), block);
  }
});
check("normal: the counts hold together (batches add up to the rows, the largest category first, links within the rows)", () => {
  const g = normal.glance.data;
  const b = normal.batches.data;
  assert.equal(b.rows[0].day, g.lastBatch.day);
  assert.equal(b.rows[0].added, g.lastBatch.added);
  if (b.rows.length === b.days) assert.equal(b.rows.reduce((sum, row) => sum + row.added, 0), g.listed);
  const cats = normal.byCategory.data.rows;
  assert.equal(cats.length, g.categories);
  for (let i = 1; i < cats.length; i += 1) assert.ok(cats[i].projects <= cats[i - 1].projects, "sorted");
  assert.ok(g.linkedToIndex <= g.listed && g.sitesListed <= g.listed);
  assert.equal(g.sitesChecked, null);
});
check("normal: the index list is sorted by TVL on Hyperliquid, above the floor, within the linked rows", () => {
  const v = normal.byValue.data;
  assert.ok(v.rows.length <= 10);
  for (let i = 1; i < v.rows.length; i += 1) assert.ok(v.rows[i].hlTvl <= v.rows[i - 1].hlTvl);
  for (const row of v.rows) {
    assert.ok(row.hlTvl >= v.floorUsd, row.title);
    assert.equal(row.change7d === null, row.change7dGap !== null, row.title);
  }
  assert.equal(v.linked, normal.glance.data.linkedToIndex);
  assert.ok(v.withTvl + v.underFloor <= v.linked && v.withFees <= v.linked);
});

check("moves: no copy yet is said, with no figure", () => {
  assert.equal(normal.moves.status, "unavailable");
  assert.deepEqual(normal.moves.reasons, [types.PROJECTS_REASON.movesNoCopy]);
  assert.equal(normal.moves.data, null);
});
// Real figures: the TVL histories of the 28 linked projects with value, read once on 29 December 2026.
check("moves: the changes, the scale and the counts against HYPE, recomputed from both ends of each project", () => {
  const { data, status } = answer("moves").moves;
  assert.equal(status, "ok");
  assert.equal(data.to - data.from, data.days * 86_400_000);
  // Every linked project with value is somewhere: drawn, or counted with the reason it is not.
  assert.equal(data.rows.length + data.underFloor + data.withoutPoint + data.notRead, 28);
  const hype = data.hype.toUsd / data.hype.fromUsd - 1;
  assert.ok(Math.abs(data.hype.change - hype) < 1e-12);
  let [beside, above, under, past] = [0, 0, 0, 0];
  for (const [i, row] of data.rows.entries()) {
    const change = (row.toUsd - row.fromUsd) / row.fromUsd;
    assert.ok(Math.abs(row.change - change) < 1e-12 && row.fromUsd >= data.floorUsd, row.title);
    assert.ok(i === 0 || data.rows[i - 1].change >= row.change, "largest rise first");
    // Counted in HYPE: what a holder of HYPE alone would read as zero.
    assert.ok(Math.abs(againstHype(row.change, hype) - (row.toUsd / data.hype.toUsd / (row.fromUsd / data.hype.fromUsd) - 1)) < 1e-12, row.title);
    if (Math.abs(change - hype) <= 0.02) beside += 1;
    if (change - hype > 0.02) above += 1;
    if (change < 0) under += 1;
    if (Math.abs(change) > 0.5) past += 1;
  }
  const view = movesView(data);
  assert.deepEqual([view.beside, view.above, view.under, view.past], [beside, above, under, past]);
  assert.deepEqual([beside, above, under, past], [1, 1, 7, 1]);
  assert.deepEqual(view.domain.map((value) => Math.round(value * 100)), [-50, 50]);
  // A phone draws the 12 largest, in the same order, and the counts stay those of all of them.
  const phone = movesView(data, 12);
  const largest = [...data.rows].sort((a, b) => b.toUsd - a.toUsd).slice(0, 12);
  assert.deepEqual(phone.rows, data.rows.filter((row) => largest.includes(row)));
  assert.deepEqual([phone.beside, phone.above, phone.under], [beside, above, under]);
  // A project that moved exactly like HYPE did not gain more than it, whatever the last decimal says; a flat month has a scale.
  const first = data.rows[0];
  const withHype = movesView({ ...data, rows: [{ ...first, toUsd: first.fromUsd * (1 + hype), change: hype + 1e-15 }] });
  assert.deepEqual([withHype.beside, withHype.above], [1, 0]);
  const flat = movesView({ ...data, hype: { fromUsd: data.hype.fromUsd, toUsd: data.hype.fromUsd, change: 0 }, rows: [{ ...first, toUsd: first.fromUsd, change: 0 }] });
  assert.ok(flat.domain[1] > flat.domain[0]);
});

const empty = answer("empty");
check("empty: zeros are real zeros, nothing else is invented", () => {
  const g = empty.glance.data;
  assert.equal(g.listed, 0);
  assert.equal(g.lastBatch, null);
  assert.equal(g.lastWriteAt, null);
  assert.deepEqual(empty.byCategory.data.rows, []);
  assert.deepEqual(empty.byValue.data.rows, []);
});
check("index-missing: the directory blocks stand, byValue is unavailable with its reason", () => {
  const raw = answer("index-missing");
  assert.equal(raw.byValue.status, "unavailable");
  assert.deepEqual(raw.byValue.reasons, [types.PROJECTS_REASON.indexUnavailable]);
  assert.equal(raw.glance.status, "ok");
});
check("stale: byValue is stale with its reason and keeps its rows", () => {
  const raw = answer("stale");
  assert.equal(raw.byValue.status, "stale");
  assert.deepEqual(raw.byValue.reasons, [types.PROJECTS_REASON.indexStale]);
  assert.ok(raw.byValue.data.rows.length > 0);
});
for (const [name, code] of [["directory-missing", "PROJECTS_OVERVIEW_UNAVAILABLE"], ["section-off", "PROJECTS_DISABLED"]]) {
  check(`${name}: a 503 with its code, no data`, () => {
    const res = recording(name).response;
    assert.equal(res.status, 503);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, code);
  });
}

// ---- Directory and project page (GET /projects/directory, GET /projects/:slug) ----
const cat = await import(pathToFileURL(path.join(dir, "catalogue-types.ts")).href);
const { parseProjectsDirectory, parseProjectPage } = await import(pathToFileURL(path.join(dir, "catalogue-parse.ts")).href);
const file = (name) => JSON.parse(readFileSync(path.join(fixtureDir, `${name}.json`), "utf8"));
const rowsOf = (raw) => raw.list.data?.rows ?? [];
const noDescription = (rows) => rows.every((row) => !("desc" in row) && !("description" in row));

for (const name of ["directory-normal", "directory-figures", "directory-filtered", "directory-page-2", "directory-index-missing", "directory-empty"]) {
  const raw = file(name).response.body.data;
  check(`${name}: the list fits its schema and parses unchanged`, () => {
    cat.DIRECTORY_BLOCK_SCHEMAS.list.parse(raw.list);
    const parsed = parseProjectsDirectory(raw);
    assert.notEqual(parsed.list.reasons[0], CONTRACT_MISMATCH);
    assert.deepEqual({ ...parsed.list, data: changesAs(raw.list.data, parsed.list.data) }, raw.list);
  });
  check(`${name}: a page holds at most its limit, counts come from the rows, no description is sent`, () => {
    const list = raw.list.data;
    assert.ok(list.rows.length <= list.limit);
    assert.equal(list.pages, Math.max(1, Math.ceil(list.total / list.limit)));
    assert.equal(list.attached.index + list.attached.none, list.category || list.query ? list.attached.index + list.attached.none : list.listed);
    assert.ok(noDescription(list.rows));
    for (const row of list.rows) if (row.index.state !== "figures") assert.equal(row.index.hlTvl, null, row.slug);
  });
}
check("directory-normal: 462 rows by name in pages of 50, from the first letter", () => {
  const list = file("directory-normal").response.body.data.list.data;
  assert.equal(list.total, list.listed);
  assert.equal(list.rows.length, 50);
  const keys = list.rows.map((row) => row.title.replace(/^[^\p{L}\p{N}]+/u, "").toLocaleLowerCase("en"));
  assert.deepEqual([...keys].sort((a, b) => a.localeCompare(b)), keys);
});
check("directory-filtered: one category, linked rows only, sorted by value", () => {
  const list = file("directory-filtered").response.body.data.list.data;
  assert.equal(list.category.unknown, false);
  for (const row of list.rows) {
    assert.ok(row.categories.includes(list.category.label));
    assert.notEqual(row.index.state, "not_linked");
  }
  const tvl = list.rows.map((row) => row.index.hlTvl ?? -1);
  assert.deepEqual([...tvl].sort((a, b) => b - a), tvl);
});
check("directory-page-2: page 2 by import day, newest first", () => {
  const list = file("directory-page-2").response.body.data.list.data;
  assert.equal(list.page, 2);
  const days = list.rows.map((row) => row.addedDay);
  assert.deepEqual([...days].sort().reverse(), days);
});
check("directory-index-missing: partial, linked rows say not_read", () => {
  const raw = file("directory-index-missing").response.body.data;
  assert.equal(raw.list.status, "partial");
  assert.deepEqual(raw.list.reasons, ["PROJECTS_INDEX_UNAVAILABLE"]);
  assert.ok(rowsOf(raw).every((row) => row.index.state === "not_read" || row.index.state === "not_linked"));
});
check("directory-empty: ok and empty", () => {
  const list = file("directory-empty").response.body.data.list.data;
  assert.deepEqual([list.total, list.listed, list.rows.length, list.categories.length], [0, 0, 0, 0]);
});
for (const name of ["project-linked", "project-history", "project-not-linked", "project-index-missing"]) {
  const raw = file(name).response.body.data;
  check(`${name}: every block fits and parses unchanged`, () => {
    const parsed = parseProjectPage(raw);
    for (const block of Object.keys(cat.PROJECT_PAGE_BLOCK_SCHEMAS)) {
      if (raw[block] === undefined) {
        assert.ok(name !== "project-history" && ["peers", "history"].includes(block), block);
        assert.deepEqual(parsed[block], ABSENT, block);
        continue;
      }
      cat.PROJECT_PAGE_BLOCK_SCHEMAS[block].parse(raw[block]);
      if (block === "index" && raw.index.data && raw.index.data.change7dTo === undefined) {
        // An older back: its change is the index's own, unchecked, so it is not shown.
        assert.equal(parsed.index.data.index.change7d, null);
        assert.equal(parsed.index.data.index.change7dGap, raw.index.data.index.change7d === null ? raw.index.data.index.change7dGap : "not_stored");
        assert.equal(parsed.index.data.index.hlTvl, raw.index.data.index.hlTvl);
      } else assert.deepEqual(parsed[block], raw[block], block);
      assert.equal(raw[block].data === null, raw[block].status === "unavailable", block);
    }
    assert.ok(noDescription([raw.facts.data.row]));
    if (raw.index.data) assert.deepEqual(raw.index.source, []);
  });
}
check("project-linked: figures on Hyperliquid with a rank among the linked rows that show one", () => {
  const index = file("project-linked").response.body.data.index.data;
  assert.equal(index.index.state, "figures");
  assert.ok(index.rank >= 1 && index.rank <= index.withTvl && index.withTvl <= index.linked);
});
check("project-not-linked: no figure, the reason is not_linked, no rank", () => {
  const index = file("project-not-linked").response.body.data.index.data;
  assert.equal(index.index.state, "not_linked");
  assert.equal(index.rank, null);
});
for (const [name, status, code] of [
  ["directory-directory-missing", 503, "PROJECTS_DIRECTORY_UNAVAILABLE"],
  ["directory-section-off", 503, "PROJECTS_DISABLED"],
  ["project-missing", 404, "PROJECT_NOT_FOUND"],
  ["project-directory-missing", 503, "PROJECTS_DIRECTORY_UNAVAILABLE"],
  ["project-section-off", 503, "PROJECTS_DISABLED"],
]) {
  check(`${name}: a ${status} with its code, no data`, () => {
    const res = file(name).response;
    assert.equal(res.status, status);
    assert.equal(res.body.code, code);
  });
}

// Public goods: the summary and the approved list (publicgoods-*.json, the production read of 2026-12-07: 0 approved).
const pg = await import(pathToFileURL(path.join(dir, "publicgoods-types.ts")).href);
check("publicgoods-summary: fits the front schema, approved equals the sum of the category counts", () => {
  const data = pg.publicGoodsSummarySchema.parse(file("publicgoods-summary").response.body.data);
  assert.equal(data.categories.reduce((sum, row) => sum + row.count, 0), data.approved);
  assert.equal(data.developmentStatus.reduce((sum, row) => sum + row.count, 0), data.approved);
});
check("publicgoods-list: pagination fits, total agrees with the summary, pages = ceil(total / limit)", () => {
  const body = file("publicgoods-list").response.body;
  const pagination = pg.paginationSchema.parse(body.pagination);
  assert.equal(pagination.limit, pg.PUBLIC_GOODS_PAGE_SIZE);
  assert.equal(pagination.total, file("publicgoods-summary").response.body.data.approved);
  assert.equal(pagination.totalPages, Math.ceil(pagination.total / pagination.limit));
  assert.ok(body.data.length <= pagination.limit);
  for (const row of body.data) {
    pg.publicGoodRowSchema.parse(row);
    for (const key of ["leadDeveloperContact", "discordContact", "telegramContact", "submittedBy", "submitterId", "reviewNotes"]) assert.equal(key in row, false, key);
  }
});
check("publicgoods-summary-error: a 500 with its code, no data", () => {
  const res = file("publicgoods-summary-error").response;
  assert.equal(res.status, 500);
  assert.equal(res.body.data, undefined);
});

// ---- What the charts of the three views take from the answers (recorded on 2026-12-29), counted another way ----
const load = (name) => import(pathToFileURL(path.resolve("src/components/sections/projects", name)).href);
const { earnRows, lastWeek, medianOf, peaksView, weekCount, weekMove } = await load("overview/figures.ts");
const { largestDays } = await load("overview/model.ts");
const { indexNotRead, hypeNotRead } = await load("shared/reasons.ts");
const { earners, holders } = await load("directory/figures.ts");
const { endsItsMonth, growthOf, monthMoves, monthRows, monthUnderWay } = await load("project/growth.ts");
const near = (a, b) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${a} ${b}`);

check("history: a project's part of its best day, the nearest first, and its weeks counted in HYPE", () => {
  const { history, byValue } = answer("history");
  const h = history.data;
  h.peaks.forEach((row, i) => {
    near(row.share, row.nowUsd / row.peakUsd);
    assert.ok(row.share <= 1 && row.peakUsd >= h.floorUsd && row.peakDay >= row.firstDay && row.peakDay <= h.to, row.title);
    assert.ok(i === 0 || h.peaks[i - 1].share >= row.share, row.title);
  });
  assert.deepEqual([h.weekDays.length, h.hype.length], [13, 13]);
  for (const row of h.weeks) {
    assert.deepEqual([row.usd.length, row.changes.length], [13, 12]);
    row.changes.forEach((change, i) => {
      if (row.usd[i] === null || row.usd[i + 1] === null) assert.equal(change, null);
      else if (change !== null) near(change, row.usd[i + 1] / h.hype[i + 1] / (row.usd[i] / h.hype[i]) - 1);
    });
  }
  const counted = weekCount(h.weeks, 11);
  assert.ok(counted.up + counted.down + counted.price === counted.read && counted.read <= h.weeks.length);
  const view = peaksView(h, 10);
  assert.equal(view.rows.length, 10);
  assert.equal(view.half, h.peaks.filter((row) => row.nowUsd * 2 < row.peakUsd).length);
  // The ten drawn are the largest, not the ten nearest to their best day.
  assert.equal(Math.max(...view.rows.map((row) => row.nowUsd)), Math.max(...h.peaks.map((row) => row.nowUsd)));
  assert.ok(byValue.data.rows.length > 10 && byValue.data.rows.length <= 40);
});
check("history: a project gained or lost only when dollars and HYPE agree; where they do not, HYPE's price alone may explain it", () => {
  const h = answer("history").history.data;
  // HYPE fell 15 % in the week of 2 November: counted in HYPE alone, 12 projects gained, and 11 of them had lost dollars.
  const fall = h.weekDays.indexOf("2026-11-02");
  assert.equal(h.weeks.filter((row) => row.changes[fall] > 0).length, 12);
  assert.deepEqual(weekCount(h.weeks, fall), { up: 1, down: 3, price: 11, read: 15 });
  // The last week, HYPE rose: 5 of the 9 that lost in HYPE rose in dollars.
  assert.deepEqual(lastWeek(h), { up: 6, down: 4, price: 5, read: 15 });
  for (const row of h.weeks) {
    row.changes.forEach((change, i) => {
      const move = weekMove(row, i);
      if (change === null) return assert.equal(move, null);
      near(move.usd, row.usd[i + 1] / row.usd[i] - 1);
      assert.equal(move.side, Math.sign(move.usd) !== Math.sign(change) ? "price" : change > 0 ? "gained" : "lost");
      near(move.size, Math.min(Math.abs(move.usd), Math.abs(change)));
    });
  }
});
check("history: the change over 7 days is the last week of the stored days, never the index's own", () => {
  const { byValue, history } = answer("history");
  assert.equal(byValue.data.change7dTo, history.data.to);
  let both = 0;
  for (const row of history.data.weeks) {
    const listed = byValue.data.rows.find(({ projectId }) => projectId === row.projectId);
    if (!listed || row.usd[11] === null || row.usd[12] === null) continue;
    near(listed.change7d, row.usd[12] / row.usd[11] - 1);
    both += 1;
  }
  assert.ok(both >= 10);
  // The index said -47.2 % for this one the same day.
  assert.equal(Math.round(byValue.data.rows.find((row) => row.title === "Liminal").change7d * 1000) / 10, -4.4);
});
check("batches: the largest days are looked for over every day; an older back that cut the list gives none", () => {
  const { rows, largest, days } = answer("history").batches.data;
  assert.deepEqual(largestDays({ rows, largest, days }), { days: 3, added: 127 });
  assert.deepEqual(largestDays({ rows, days }), { days: 3, added: 127 });
  // The same days once the two newest alone are sent: the largest of those two is not the largest.
  assert.deepEqual(largestDays({ rows: rows.slice(0, 2), largest, days }), { days: 3, added: 127 });
  assert.equal(largestDays({ rows: rows.slice(0, 2), days }), null);
});
check("history: the fees of a day per million deposited; a project without fees or under the floor is counted, never drawn at 0", () => {
  const rows = answer("history").byValue.data.rows;
  const view = earnRows(rows);
  assert.equal(view.rows.length + view.noFees + view.small, rows.length);
  view.rows.forEach(({ row, perMillion }, i) => {
    near(perMillion * row.hlTvl, row.fees24h * 1e6);
    assert.ok(i === 0 || view.rows[i - 1].perMillion >= perMillion);
  });
  // The rule of the count of the whole section: above zero. The others with fees have no TVL shown.
  const { withFees } = answer("history").byValue.data;
  assert.equal(view.withFees, rows.filter((row) => row.fees24h > 0).length);
  assert.deepEqual([view.withFees, withFees], [14, 19]);
  assert.equal(earnRows(rows.map((row) => ({ ...row, fees24h: 0 }))).withFees, 0);
  assert.equal(medianOf([]), null);
});
check("directory-figures: the figures are those of the whole filtered list, the contacts are parts of it", () => {
  const list = file("directory-figures").response.body.data.list.data;
  assert.equal(list.figures.length, list.attached.withFigures);
  assert.equal(list.contacts.all.rows, list.total);
  for (const row of [list.contacts.all, ...list.contacts.categories]) for (const [key, value] of Object.entries(row)) if (typeof value === "number") assert.ok(value <= row.rows, key);
});
check("directory-earners: the fees chart draws the earners the back sends, with a TVL or not, from the whole list and not from its page", () => {
  const list = cat.directoryListSchema.parse(file("directory-earners").response.body.data.list.data);
  const drawn = earners(list);
  assert.ok(drawn.every((row, i) => row.fees24h > 0 && (i === 0 || drawn[i - 1].fees24h >= row.fees24h)));
  // 23 rows earn fees and 10 of them have no TVL shown: the page of 25 by TVL gives the fees of the others only.
  const withTvl = drawn.filter((row) => row.hlTvl !== null);
  assert.deepEqual([drawn.length, drawn.length - withTvl.length], [23, 10]);
  // An older back gives the rows with a TVL alone: the same figures, without the others.
  const older = earners({ ...list, earners: undefined });
  assert.deepEqual(older.map(({ slug, hlTvl, fees24h }) => ({ slug, hlTvl, fees24h })), withTvl.map(({ slug, hlTvl, fees24h }) => ({ slug, hlTvl, fees24h })));
  for (const row of list.rows) if (row.index.fees24h > 0) assert.equal(drawn.find((entry) => entry.slug === row.slug)?.fees24h, row.index.fees24h, row.slug);
  assert.equal(holders(list).length, list.attached.withFigures);
});
check("directory: a row left out as another spelling is found by its name and leaves its number on the row kept", () => {
  const found = cat.directoryListSchema.parse(file("directory-second-name").response.body.data.list.data);
  const row = found.rows.find((entry) => entry.slug === "across");
  assert.deepEqual([row.id, row.mergedIds], [82, [215]]);
  const whole = cat.directoryListSchema.parse(file("directory-earners").response.body.data.list.data);
  assert.deepEqual([whole.total, whole.listed], [456, 456]);
});
check("old list and site search: the other names of a row are searched, and the search reads the whole list", () => {
  const source = (name) => readFileSync(path.resolve("src", name), "utf8");
  assert.match(source("services/search/api.ts"), /await fetchAllProjects\(\)/);
  assert.match(source("services/search/api.ts"), /aliases: p\.alsoKnownAs/);
  assert.match(source("components/ecosystem/project/ProjectsDirectory.tsx"), /\.\.\.\(p\.alsoKnownAs \?\? \[\]\)/);
});
check("weekly changes: the title, its legend and the FAQ speak of value, never of deposits, and name the price that can explain it", () => {
  const source = (name) => readFileSync(path.resolve("src/components/sections/projects/overview", name), "utf8");
  const panel = source("panels/GainersPanel.tsx");
  assert.doesNotMatch(panel, /whatever it holds|gaining deposits/);
  assert.match(panel, /The price of another coin it holds can still explain it/);
  assert.match(source("faq.ts"), /a project that holds BTC or ETH can be up in both only because that coin rose/);
});
check("project-history: both lines start at 100 on one day, HYPE's part taken out, and the months end on a stored day", () => {
  const raw = file("project-history").response.body.data;
  const h = raw.history.data;
  assert.deepEqual([h.tvlUsd.length, h.inHype.length], [h.days.length, h.days.length]);
  const g = growthOf(h);
  assert.deepEqual([g.usd[0], g.hype[0]], [100, 100]);
  const [first, last] = [h.days.indexOf(g.days[0]), h.days.indexOf(g.lastDay)];
  near(g.usdChange, h.tvlUsd[last] / h.tvlUsd[first] - 1);
  near(g.hypeChange, h.inHype[last] / h.inHype[first] - 1);
  const months = monthRows(h);
  assert.equal(months[0].day, h.days.filter((_, i) => h.tvlUsd[i] !== null).at(-1));
  assert.equal(months.at(-1).usdChange, null);
  assert.equal(new Set(months.map((row) => row.month)).size, months.length);
  // Too few days, or none above the floor: no curve.
  assert.equal(growthOf({ ...h, days: h.days.slice(0, 5), tvlUsd: h.tvlUsd.slice(0, 5), inHype: h.inHype.slice(0, 5) }), null);
  assert.equal(growthOf({ ...h, tvlUsd: h.tvlUsd.map(() => 300) }), null);
  // The moves are those of the table, in HYPE and oldest first; the last twelve at most.
  const moves = monthMoves(h);
  assert.deepEqual(moves.map((move) => move.month), months.slice(0, 12).map((row) => row.month).reverse());
  moves.forEach((move, i) => near(move.change, months[11 - i].hype - months[12 - i].hype));
  const inDecember = Date.parse("2026-12-20T12:00:00Z");
  assert.equal(monthUnderWay(months, inDecember)?.month, "2026-12");
  assert.equal(monthUnderWay(months.slice(1), inDecember), null);
  // A month with no figure: no move for it nor for the next one, never the move of two months.
  const holed = { ...h, tvlUsd: h.tvlUsd.map((value, i) => (h.days[i].startsWith("2026-06") ? null : value)) };
  assert.deepEqual(monthMoves(holed).filter((move) => move.change === null).map((move) => move.month), ["2026-06", "2026-07"]);
  assert.equal(monthRows(holed).find((row) => row.month === "2026-07").hypeChange, null);
  assert.deepEqual(monthMoves({ ...h, days: h.days.slice(-60), tvlUsd: h.tvlUsd.slice(-60), inHype: h.inHype.slice(-60) }), []);
  // A month stored in part is not whole, and neither is the next one: its change starts before it does.
  const short = { ...h, tvlUsd: h.tvlUsd.map((value, i) => (h.days[i] > "2026-06-20" && h.days[i] < "2026-07-01" ? null : value)) };
  assert.deepEqual(monthMoves(short).filter((move) => !endsItsMonth(move.row) || !move.startsWhole).map((move) => move.month), ["2026-06", "2026-07", "2026-12"]);
  const peers = raw.peers.data.rows;
  assert.equal(peers.filter((row) => row.self).length, 1);
  peers.forEach((row, i) => assert.ok(i === 0 || row.rank > peers[i - 1].rank));
});

check("months: the month under way is that of today, so stored days that stop in a past month are a part of it, not a running month", () => {
  const h = file("project-history").response.body.data.history.data;
  const upTo = h.days.indexOf("2026-10-12") + 1;
  const stopped = monthRows({ ...h, days: h.days.slice(0, upTo), tvlUsd: h.tvlUsd.slice(0, upTo), inHype: h.inHype.slice(0, upTo) });
  assert.equal(monthUnderWay(stopped, Date.parse("2026-12-31T12:00:00Z")), null);
  assert.equal(monthUnderWay(stopped, Date.parse("2026-10-31T23:59:00Z"))?.month, "2026-10");
  assert.deepEqual([endsItsMonth(stopped[0]), endsItsMonth(stopped[1])], [false, true]);
});
check("index not read: the list says so, so no count of its figures is made", () => {
  assert.equal(indexNotRead(file("directory-index-missing").response.body.data.list), true);
  assert.equal(indexNotRead(file("directory-figures").response.body.data.list), false);
});
check("weeks not computed: without HYPE's price there is no count of last week, never 0 of 0", () => {
  const h = answer("history").history.data;
  assert.deepEqual(lastWeek(h), weekCount(h.weeks, h.weekDays.length - 2));
  // What the back sends without the closes: no price, no week.
  assert.equal(lastWeek({ weeks: [], weekDays: h.weekDays }), null);
  assert.equal(hypeNotRead({ reasons: [types.PROJECTS_REASON.historyNoHype] }), true);
  assert.equal(hypeNotRead(answer("history").history), false);
});

// The refusals of POST /project and POST /project/with-upload, in the shapes the back answers with.
const { creationFailure, categoryFailure } = await import(pathToFileURL(path.resolve("src/services/ecosystem/project/creation-failure.ts")).href);
const refusal = (data, status = 400) => creationFailure({ success: false, message: "Bad request", code: "BAD_REQUEST", response: { status, data } });
const GENERAL = "Failed to create project";
check("creation: a refusal says why, a sentence per field", () => {
  assert.equal(refusal({ success: false, error: "This project already exists", code: "PROJECT_ALREADY_EXISTS" }), "This project is already listed, under this name or another spelling of it.");
  const details = [{ path: "body.title", message: "Title is required" }, { path: "body.website", message: "Website URL must be valid" }, { path: "body.website", message: "Website URL must be an https address" }];
  assert.equal(refusal({ error: "Validation Error", details }), "Title is required. Website URL must be valid.");
  assert.equal(refusal({ success: false, error: "Le fichier est trop volumineux. Taille maximum: 5MB", code: "FILE_TOO_LARGE" }), "The image is too large: 5 MB at most.");
  assert.equal(refusal({ success: false, error: "Trop de fichiers. Maximum: 1 logo, 1 banner", code: "TOO_MANY_FILES" }), "A project takes one logo file and one banner file, no more.");
});
check("creation: no validator output, no path, nothing of an unknown field or another failure", () => {
  const raw = JSON.stringify([{ code: "too_big", path: ["desc"], message: "Description cannot exceed 255 characters" }]);
  assert.equal(refusal({ success: false, error: raw, code: "PROJECT_VALIDATION_ERROR" }), GENERAL);
  assert.equal(refusal({ error: "Validation Error", details: [{ path: "body.categoryIds.0", message: "Invalid input: expected number, received string" }] }), "Categories: this value is not accepted.");
  assert.equal(refusal({ error: "Validation Error", details: [{ path: "body.internalFlag", message: "internalFlag is wrong" }, { path: "constructor", message: "x" }, null] }), GENERAL);
  for (const [data, status] of [[null, 400], ["<html>", 400], [{ code: "toString" }, 400], [{ code: "PROJECT_ALREADY_EXISTS" }, 500]]) assert.equal(refusal(data, status), GENERAL);
  assert.equal(creationFailure(new TypeError("x is undefined")), GENERAL);
  assert.equal(creationFailure(null), GENERAL);
});
check("creation: a category that is refused says why", () => {
  const category = (data, status = 400) => categoryFailure({ success: false, message: "Bad request", code: "BAD_REQUEST", response: { status, data } });
  assert.equal(category({ error: "Validation Error", details: [{ path: "body.name", message: "Name must be at least 2 characters" }, { path: "body.description", message: "Description cannot exceed 255 characters" }] }), "Name must be at least 2 characters. Description cannot exceed 255 characters.");
  assert.equal(category({ success: false, error: "Category with this name already exists", code: "CATEGORY_ALREADY_EXISTS" }), "A category with this name already exists.");
  assert.equal(category({ success: false, error: "[{}]", code: "CATEGORY_VALIDATION_ERROR" }), "Failed to create category");
  assert.equal(category({ code: "CATEGORY_ALREADY_EXISTS" }, 500), "Failed to create category");
});

// Whatever is chosen for the logo and the banner is part of what is sent: nothing, a link or a file for each.
const { creationInput, creationRequest } = await import(pathToFileURL(path.resolve("src/services/ecosystem/project/creation-request.ts")).href);
const FILLED = { title: "Made up", desc: " A made up project. ", logo: "", banner: "", twitter: "https://x.com/madeup", discord: "https://discord.gg/madeup", telegram: "https://t.me/madeup", website: "https://madeup.example", token: "0x1", categoryIds: [2, 3] };
const chosen = (image) => [["nothing", "", null], ["a link", `https://example.com/${image}.png`, null], ["a file", "", new File([image], `${image}.png`, { type: "image/png" })]];
for (const [logoIs, logoLink, logoFile] of chosen("logo")) {
  for (const [bannerIs, bannerLink, bannerFile] of chosen("banner")) {
    if (logoIs === "nothing") continue; // The form asks for a logo before it sends.
    check(`creation: ${logoIs} for the logo, ${bannerIs} for the banner: both are sent`, () => {
      const { path: route, body } = creationRequest(creationInput({ ...FILLED, logo: logoLink, banner: bannerLink }, { logo: logoFile, banner: bannerFile }));
      const withFile = Boolean(logoFile || bannerFile);
      assert.equal(route, withFile ? "/project/with-upload" : "/project");
      const sent = withFile ? Object.fromEntries(body.entries()) : JSON.parse(JSON.stringify(body));
      for (const [name, link, file] of [["logo", logoLink, logoFile], ["banner", bannerLink, bannerFile]]) {
        if (file) assert.deepEqual([sent[name]?.name, sent[name]?.size, sent[name]?.type], [file.name, file.size, file.type], name);
        else assert.equal(sent[name], link || undefined, name);
      }
      const texts = { ...FILLED, desc: "A made up project.", categoryIds: withFile ? "[2,3]" : [2, 3], logo: sent.logo };
      delete texts.banner;
      assert.deepEqual(sent, bannerIs === "nothing" ? texts : { ...texts, banner: sent.banner });
    });
  }
}
check("creation: a field left empty is not sent", () => {
  const empty = Object.fromEntries(Object.keys(FILLED).map((name) => [name, name === "categoryIds" ? [] : ""]));
  const { body } = creationRequest(creationInput({ ...empty, title: "Made up", desc: "A made up project." }, { logo: new File(["x"], "x.png"), banner: null }));
  assert.deepEqual([...body.keys()].sort(), ["desc", "logo", "title"]);
});

if (failures.length > 0) {
  console.log(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nall checks passed");
