// Parses the answers the backend recorded for the four routes of the Vaults section (scripts/fixtures/vaults/*.json, copied
// from the API repo's tests/fixtures/vaults; index.json says what each one is and what was altered) with the front's own copy
// of the contract (src/services/vaults/types.ts), so a drift between the two repos fails loudly.
// No test runner in the repo: run it with `pnpm run check:vaults-contract`.
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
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
    // Next reads a JSON file from a bare import; Node asks for an import attribute.
    if (url.endsWith(".json")) return { format: "module", source: "export default " + readFileSync(fileURLToPath(url), "utf8"), shortCircuit: true };
    if (!/\\.tsx?$/.test(url)) return next(url, context);
    const source = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    return { format: "module", source, shortCircuit: true };
  }`;
register("data:text/javascript," + encodeURIComponent(hooks));
const load = (file) => import(pathToFileURL(path.resolve("src", file)).href);

// The modules read their environment when they load; nothing here calls the API.
process.env.NEXT_PUBLIC_API ??= "http://localhost";
process.env.NEXT_PUBLIC_PRIVY_AUDIENCE ??= "contract-check";

const types = await load("services/vaults/types.ts");
const parse = await load("services/vaults/parse.ts");
const { usdAxis, eventDayText, shareText } = await load("components/sections/vaults/shared/format.ts");
const { leavesZeroOut, timeMarks, valueTicks } = await load("components/sections/vaults/shared/chart-frame.ts");
const { listText } = await load("components/sections/vaults/shared/columns.tsx");
const { cohortTotals, openedIn, quarterText } = await load("components/sections/vaults/user-vaults/cohorts.ts");
const { flowAxis, flowOf, flowWindow, gainWindow, riskOf } = await load("components/sections/vaults/overview/results.ts");
const { sidesOf, spreadOf } = await load("components/sections/vaults/shared/spread.ts");
const { dayGains, dayHoursText, daySlots, lastDays } = await load("components/sections/vaults/shared/days.ts");
const { fallsOf, leaversOf, ownGainNote, partGains } = await load("components/sections/vaults/hlp/money.ts");
const { floorAt, floorsOf, gainScope } = await load("components/sections/vaults/user-vaults/gains.ts");
const { absentIn } = await load("components/sections/vaults/shared/absent.ts");
const { readVaults } = await load("components/sections/vaults/user-vaults/read-vaults.ts");
const { looksLikeAddress } = await load("components/sections/vaults/user-vaults/labels.ts");
const { OverviewReport } = await load("components/sections/vaults/overview/OverviewReport.tsx");
const { UserVaultsReport } = await load("components/sections/vaults/user-vaults/UserVaultsReport.tsx");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");

const dir = path.resolve("scripts/fixtures/vaults");
const body = (file) => JSON.parse(readFileSync(path.join(dir, file), "utf8"));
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

const PAGES = {
  overview: { schemas: types.VAULTS_OVERVIEW_BLOCKS, parse: parse.parseVaultsOverview },
  hlp: { schemas: types.VAULTS_HLP_BLOCKS, parse: parse.parseVaultsHlp },
  "user-vaults": { schemas: types.VAULTS_USER_BLOCKS, parse: parse.parseUserVaults },
  vault: { schemas: types.VAULT_BLOCKS, parse: (raw) => ({ kind: "user", ...parse.parseVault(raw).vault }) },
};
const index = body("index.json").files;
const isDoor = (file) => ["hlp", "inner"].includes(body(file).data?.kind);
const answers = index.filter(({ file, httpStatus }) => httpStatus === 200 && !isDoor(file)).map(({ file }) => file);

check("the index names every recorded answer, and every one is here", () => {
  const files = readdirSync(dir).filter((file) => file !== "index.json").sort();
  assert.deepEqual(index.map(({ file }) => file).sort(), files);
  assert.ok(answers.length >= 15, `${answers.length} pages`);
});

for (const file of answers) {
  const { schemas, parse: read } = PAGES[file.split(".")[0]];
  const raw = body(file).data;
  check(`${file}: the page and every block fit, and nothing is dropped`, () => {
    assert.deepEqual(Object.keys(raw).filter((key) => key !== "kind").sort(), ["page", ...Object.keys(schemas)].sort(), "blocks");
    for (const [name, schema] of Object.entries(schemas)) {
      const parsed = schema.safeParse(raw[name]);
      assert.ok(parsed.success, `${name}: ${JSON.stringify(parsed.error?.issues?.slice(0, 3))}`);
    }
    assert.deepEqual(JSON.parse(JSON.stringify(read(raw))), raw);
  });
  check(`${file}: the page names its unavailable blocks`, () => {
    const down = Object.keys(schemas).filter((name) => raw[name].data === null);
    assert.deepEqual([...raw.page.unavailableBlocks].sort(), down.sort());
  });
}

check("HLP and an inner vault answer a door to the HLP page", () => {
  for (const kind of ["hlp", "inner"]) assert.deepEqual(parse.parseVault(body(`vault.${kind}.json`).data), body(`vault.${kind}.json`).data);
});
check("a block in an unknown shape becomes unavailable alone, and the page says so", () => {
  const raw = structuredClone(body("overview.ok.json").data);
  raw.sizes.data.classes[0].usd = "a lot";
  const parsed = parse.parseVaultsOverview(raw);
  assert.deepEqual(parsed.sizes.reasons, [parse.CONTRACT_MISMATCH]);
  assert.ok(parsed.page.unavailableBlocks.includes("sizes"));
  assert.notEqual(parsed.glance.data, null);
});
check("the 404 and 503 bodies carry no page: the parsers throw", () => {
  for (const file of ["unknown.404.json", "down.503.json", "off.503.json"]) {
    assert.throws(() => parse.parseVaultsOverview(body(file).data), file);
    assert.throws(() => parse.parseVault(body(file).data), file);
  }
});
check("change of value = net flow + gain, in every window that has the three", () => {
  let seen = 0;
  for (const file of answers) {
    const data = body(file).data;
    const block = file.startsWith("vault.") ? data.history : null;
    for (const figures of Object.values(block?.data?.windows ?? {})) {
      if (!figures || figures.netFlowUsd === null) continue;
      assert.ok(Math.abs(figures.netFlowUsd + figures.gainUsd - figures.changeUsd) < 0.02, file);
      seen++;
    }
  }
  assert.ok(seen > 0);
});
check("HLP has one net flow: the glance, the history and the ledger agree", () => {
  const { glance, history, flows } = body("hlp.ok.json").data;
  assert.equal(glance.data.netFlow30dUsd, flows.data.month.netUsd);
  for (const window of ["day", "week", "month"]) assert.equal(history.data.windows[window].netFlowUsd, flows.data[window].netUsd, window);
});
check("a list of depositors gives a count only when it is complete", () => {
  assert.equal(listText(body("vault.ok.json").data.depositors.data), "partial list, total not read");
  const whole = body("vault.complete-list.json").data.depositors.data;
  assert.equal(whole.complete, true);
  assert.match(listText(whole), new RegExp(`^${whole.total} in all`));
});
check("an axis never writes the same amount twice, even on a value that does not move", () => {
  for (const [low, high] of [[625.4, 625.5], [625.41, 631.66], [135.1e6, 135.2e6], [-2.5e6, 0], [0, 3], [-0.02, 0.03]]) {
    const ticks = valueTicks(low, high);
    const text = usdAxis(ticks);
    assert.equal(new Set(ticks.map(text)).size, ticks.length, ticks.map(text).join(" "));
  }
});
check("the marks of a time axis are inside it, in order, and none is written twice", () => {
  const now = body("index.json").now;
  for (const days of [1, 7, 30, 200, 1400]) {
    const marks = timeMarks(now - days * 86_400_000, now, 500);
    assert.ok(marks.length >= 2, `${days} days: ${marks.length} marks`);
    assert.equal(new Set(marks.map((mark) => mark.text)).size, marks.length, marks.map((mark) => mark.text).join(" "));
  }
});
check("a day of another year is written with its year", () => {
  const read = Date.UTC(2026, 11, 21);
  assert.equal(eventDayText(Date.UTC(2026, 6, 8), read), "8 Jul");
  assert.equal(eventDayText(Date.UTC(2025, 6, 8), read), "8 Jul 2025");
});
check("the vaults by opening quarter: every open vault of the glance is in one of them, and no quarter is missing", () => {
  const { cohorts, glance, ages } = body("user-vaults.ok.json").data;
  const { quarters } = cohorts.data;
  const totals = cohortTotals(quarters);
  assert.equal(totals.openSmall + totals.openLarge, glance.data.open);
  assert.ok(totals.openLarge >= glance.data.worth10k.vaults);
  assert.equal(totals.opened, quarters.reduce((sum, row) => sum + openedIn(row), 0));
  assert.deepEqual([totals.opened, totals.closed], [9474, 6469]);
  for (let i = 1; i < quarters.length; i++) {
    const before = new Date(quarters[i - 1].from);
    assert.equal(quarters[i].from, Date.UTC(before.getUTCFullYear(), before.getUTCMonth() + 3, 1));
  }
  assert.deepEqual([quarterText(quarters[0].from), quarterText(quarters.at(-1).from)], ["Q1 2023", "Q4 2026"]);
  // The open vaults of the last four quarters are not more than the ones under a year and a quarter old.
  const recent = quarters.slice(-4).reduce((sum, row) => sum + row.openSmall + row.openLarge, 0);
  assert.ok(recent <= ages.data.underOneYear.vaults + quarters.at(-5).openSmall + quarters.at(-5).openLarge);
});
check("return against the deepest fall, on the series of 59 vaults read on 29 Dec 2026", () => {
  const results = body("overview.results.json").data.results.data;
  const risk = riskOf(results);
  // Worked out apart from the recorded series.
  assert.deepEqual([results.rows.length, risk.rows.length, risk.noReturn, risk.noFall], [59, 55, 4, 0]);
  assert.deepEqual([risk.paid, risk.hard, risk.hardAndUp], [18, 15, 4]);
  assert.equal(risk.medianFall.toFixed(3), "-0.087");
  // Three returns past 40 %, one fall past 60 %, of three vaults in all.
  assert.deepEqual([risk.returnReach, risk.fallReach, risk.outside], [0.4, 0.6, 3]);
  // A reading kept before the falls were written has none: nothing is drawn, no fall is taken for zero.
  assert.equal(riskOf(body("overview.ok.json").data.results.data), null);
});
check("a ranking opens on a window that has rows, and on none when nothing moved", () => {
  const { flows, gains } = body("overview.ok.json").data;
  assert.deepEqual([flowWindow(flows.data), gainWindow(gains.data)], ["week", "month"]);
  // 29 Dec: nothing over 24 hours and 7 days, ten vaults over 30 days.
  const late = body("overview.results.json").data.flows.data;
  assert.equal(late.windows.week.largestIn.length + late.windows.week.largestOut.length, 0);
  assert.equal(flowWindow(late), "month");
  const still = Object.fromEntries(Object.entries(late.windows).map(([key, window]) => [key, { ...window, largestIn: [], largestOut: [] }]));
  assert.equal(flowWindow({ ...late, windows: still }), null);
});
check("net flow against the return: the four sides, and the axis holds every flow", () => {
  const sides = (file) => {
    const f = flowOf(body(file).data.results.data);
    return [f.all, f.gainedIn, f.gainedOut, f.lostIn, f.lostOut, f.moved, f.withResult];
  };
  assert.deepEqual(sides("overview.results.json"), [59, 14, 16, 5, 14, 49, 28]);
  // 21 Dec, the 58 vaults read that day.
  const [all, , , lostIn] = sides("overview.ok.json");
  assert.deepEqual([all, lostIn], [58, 10]);
  const { rows } = body("overview.results.json").data.results.data;
  const axis = flowAxis(rows);
  assert.ok(rows.every((row) => row.netFlowUsd > axis.from && row.netFlowUsd < axis.to));
  assert.deepEqual(axis.ticks.map(axis.format), ["-$1M", "-$100K", "-$10K", "$0", "$10K", "$100K", "$1M"]);
});
const sum = (list) => list.reduce((total, value) => total + value, 0);
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} against ${b}`);
check("one dot per vault: who is drawn, the median vault, and the two sides of a question", () => {
  const { rows } = body("overview.results.json").data.results.data;
  const spread = spreadOf(rows);
  assert.deepEqual([spread.rows.length, spread.noReturn], [55, 4]);
  assert.equal(spread.up + spread.down + rows.filter((row) => row.return === 0).length, 55);
  // The 28th of 55, counted by hand.
  assert.equal(spread.median, rows.flatMap((row) => (row.return === null ? [] : [row.return])).sort((a, b) => a - b)[27]);
  const { first, other } = sidesOf(spread.rows, (row) => row.valueUsd >= 1e6);
  assert.equal(first.vaults + other.vaults, 55);
  // Under three vaults a median says nothing, under five dots there is no drawing.
  assert.equal(sidesOf(spread.rows.slice(0, 2), () => true).first.median, null);
  assert.equal(spreadOf(rows.slice(0, 4)), null);
});
check("the gain day by day adds up to the series, and nothing is spread over a hole", () => {
  const { month } = body("vault.ok.json").data.history.data.series;
  const days = dayGains(month);
  assert.ok(days.length >= 25, `${days.length} days`);
  const firstDay = month.findLast(([at]) => Math.floor(at / 864e5) === Math.floor(month[0][0] / 864e5));
  near(sum(days.map((day) => day.usd)), month.at(-1)[2] - firstDay[2], 0.01, "sum of the days");
  assert.equal(days.filter((day) => day.running).length, 1);
  const cut = days[10].day;
  const holed = dayGains(month.filter(([at]) => new Date(at).toISOString().slice(0, 10) !== cut));
  // The day without a point and the one after it have no result.
  assert.equal(holed.length, days.length - 2);
  assert.equal(daySlots(holed, 31).filter((slot) => slot.value === null).length, 2);
  assert.match(dayHoursText(days), /^A day runs between two readings, \d+ to \d+ hours apart$/);
});
check("HLP day by day: the table and the figures hold the days of the title, a hole included", () => {
  // 120 days, the newest last, with three days of the last ninety without a result.
  const all = Array.from({ length: 120 }, (_, i) => ({ day: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), usd: 1 })).filter((_, i) => ![100, 101, 102].includes(i));
  const shown = lastDays(all, 90);
  const slots = daySlots(shown, 90);
  assert.deepEqual([slots.length, shown.length], [90, 87]);
  assert.deepEqual([shown[0].day, shown.at(-1).day], [slots[0].day, slots.at(-1).day]);
  assert.equal(slots.filter((slot) => slot.value !== null).length, shown.length);
  assert.equal(lastDays(all.slice(0, 59), 90).length, 59);
  assert.deepEqual(lastDays([], 90), []);
});
check("HLP: the falls of its gain, its parts, its withdrawals", () => {
  const { history, composition, flows } = body("hlp.ok.json").data;
  const falls = fallsOf(history.data);
  assert.equal(falls.curve.length, history.data.series.allTime.length);
  assert.ok(falls.curve.every(([, usd]) => usd <= 0) && falls.worst.usd < 0 && falls.worst.peakAt < falls.worst.at);
  assert.equal(falls.worst.usd, Math.min(...falls.curve.map(([, usd]) => usd)));
  const parts = partGains(composition.data);
  assert.equal(parts.rows.length, composition.data.rows.length);
  // A part that is not read keeps the sum unsaid; it is never a zero.
  const missing = composition.data.rows.some((row) => row.gain30dUsd === null);
  assert.equal(parts.sumUsd === null, missing);
  const leavers = leaversOf(flows.data.month);
  assert.equal(sum(leavers.days.map((day) => day.count)), flows.data.month.withdrawals);
  near(sum(leavers.days.map((day) => day.count * (day.averageUsd ?? 0))), flows.data.month.withdrawnUsd, 1, "withdrawn");
  assert.equal(leaversOf(flows.data.day), null);
});
check("user vaults: the curve of who holds the money rises to the whole, through the shares of the page", () => {
  const { concentration, topTen, topHundred, open } = body("user-vaults.ok.json").data.glance.data;
  for (let i = 1; i < concentration.length; i += 1) assert.ok(concentration[i][0] > concentration[i - 1][0] && concentration[i][1] >= concentration[i - 1][1]);
  const at = (rank) => concentration.find(([n]) => n === rank)?.[1];
  if (open >= 10) near(at(10), topTen.share, 1e-9, "top 10");
  if (open >= 100) near(at(100), topHundred.share, 1e-9, "top 100");
  assert.equal(concentration.at(-1)[0], open);
  near(concentration.at(-1)[1], 1, 1e-9, "the whole");
  const { data, readAt } = body("user-vaults.ok.json").data.table;
  assert.equal(readVaults(data, readAt).length, data.rows.filter((row) => row.reading !== null).length);
});
check("user vaults: the gains open on every open vault, and say how many closed ones are not counted", () => {
  const { gains, cohorts, glance } = body("user-vaults.ok.json").data;
  const all = floorAt(gains.data);
  assert.deepEqual([all.floorUsd, all.vaults, all.gained.vaults, all.lost.vaults], [0, glance.data.open, 525, 2238]);
  assert.deepEqual(floorsOf(gains.data).map((floor) => floor.floorUsd), [0, 1e3, 1e4, 1e5]);
  const { closed } = cohortTotals(cohorts.data.quarters);
  assert.deepEqual(gainScope(gains.data, all, closed), ["Counted: the 3,005 open vaults. The 6,469 closed ones are not"]);
  // A higher floor says what it leaves out: 2,238 lost in all, 89 of them above it.
  assert.deepEqual(gainScope(gains.data, floorAt(gains.data, 1e4), closed), ["Counted: the 182 open vaults worth $10K or more now. The 6,469 closed ones are not", "Left out too: 2,823 open vaults worth less, 2,149 of which lost"]);
  assert.deepEqual(gainScope(gains.data, all, null), ["Counted: the 3,005 open vaults. Closed vaults are not counted"]);
  // An answer without the floor at zero opens on the widest it has, and says which.
  const cut = { floors: gains.data.floors.filter((floor) => floor.floorUsd > 0) };
  assert.match(gainScope(cut, floorAt(cut), closed)[0], /^Counted: the 400 open vaults worth \$1K or more now\./);
  const report = renderToStaticMarkup(createElement(UserVaultsReport, { data: parse.parseUserVaults(body("user-vaults.ok.json").data), onRetry: () => {} }));
  assert.match(report, /525 of the 3,005 open user vaults gained/);
  assert.match(report, /The 6,469 closed ones are not/);
});
check("a value drawn on a fitted scale says that it does not start at zero; a gain and a whole life do start there", () => {
  const { series } = body("hlp.ok.json").data.history.data;
  const values = (window, column) => series[window].map((point) => point[column]);
  assert.equal(leavesZeroOut(values("week", 1)), true);
  assert.equal(leavesZeroOut(values("week", 2), true), false);
  assert.equal(leavesZeroOut(values("allTime", 1), true), false);
  // A vault that went from nothing to something: the fitted scale holds zero.
  assert.equal(leavesZeroOut([0, 50, 100]), false);
  assert.equal(leavesZeroOut([]), false);
});
check("HLP with a part not read: the parts are counted among those read, and no note speaks of a figure that is missing", () => {
  const { composition } = body("hlp.partial.json").data;
  const parts = partGains(composition.data);
  assert.deepEqual([parts.up, parts.read, parts.rows.length, parts.sumUsd], [5, 7, 8, null]);
  assert.match(ownGainNote(composition.data), /the one of its own account is not read/);
  const whole = { rows: composition.data.rows.map((row) => (row.kind === "own" ? { ...row, gain30dUsd: 1 } : row)) };
  assert.equal(partGains(whole).read, 8);
  assert.match(ownGainNote(whole), /a gain over 30 days only/);
});
check("a view says itself what it waits for only when not one of its drawings is left", () => {
  const entries = [{ kind: "figures", id: "now" }, { kind: "chart", id: "history" }, { kind: "mixed", id: "flows" }, { kind: "table", id: "leader" }];
  const waiting = (...ids) => (entry) => ids.includes(entry.id);
  assert.deepEqual(absentIn(entries, "charts", waiting("history", "flows")).map((entry) => entry.id), ["history", "flows"]);
  assert.deepEqual(absentIn(entries, "tables", waiting("history", "flows")), []);
  assert.deepEqual(absentIn(entries, "both", waiting("history", "flows", "leader")), []);
  // A page with no chart at all is left to the kit, which says so.
  assert.deepEqual(absentIn([entries[0], entries[3]], "charts", waiting()), []);
});
check("shares: nothing and the whole say so, a search text that starts like an address is one", () => {
  assert.equal(shareText(1), "100%");
  assert.equal(shareText(0.99999), ">99.9%");
  assert.equal(shareText(0.00001), "<0.01%");
  assert.equal(looksLikeAddress(" 0x97A93a"), true);
  assert.equal(looksLikeAddress("Backing 0x"), false);
});

check("the Report of the Overview is written with the classes of size empty, cut to one or without the first one", () => {
  const answer = body("overview.ok.json").data;
  const report = (classes) => {
    const { sizes } = answer;
    const data = parse.parseVaultsOverview({ ...answer, sizes: { ...sizes, data: { ...sizes.data, classes } } });
    return renderToStaticMarkup(createElement(OverviewReport, { data, onRetry: () => {} }));
  };
  const { classes } = answer.sizes.data;
  assert.match(report(classes), /worth \$1M or more/);
  assert.match(report(classes.slice(0, 1)), /worth \$1M or more/);
  assert.doesNotMatch(report([]), /Vault size/);
  // Another class at the head of the list is not the one of $1M or more.
  const without = report(classes.slice(1));
  assert.match(without, /Vault size/);
  assert.doesNotMatch(without, /worth \$1M or more/);
});

if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  process.exit(1);
}
console.log("\nall checks passed");
