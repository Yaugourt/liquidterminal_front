// Parses the answers the backend recorded for the five routes of the Validators section (scripts/fixtures/validators/*.json,
// copied from the API repo's tests/fixtures/validators; index.json says what each one is) with the front's
// own copy of the contract (src/services/validators/types.ts), so a drift between the two repos fails loudly.
// No test runner in the repo: run it with `pnpm run check:validators-contract`.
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

const types = await load("services/validators/types.ts");
const parse = await load("services/validators/parse.ts");
const { againstMedianText, amountAxis, hypeText, pctText, signedHypeText } = await load("components/sections/validators/shared/format.ts");
const { isQuiet, reasonText } = await load("components/sections/validators/shared/labels.ts");
const { byDay } = await load("components/sections/validators/shared/days.ts");
const { crossedAt } = await load("components/sections/validators/shared/chart-bits.tsx");
const { nameText } = await load("components/sections/validators/shared/bits.tsx");
const { sortRows } = await load("components/sections/validators/set/columns.tsx");
const { classOf } = await load("components/sections/validators/set/labels.ts");
const { ownSummary } = await load("components/sections/validators/set/charts-model.ts");
const { besidesOwn, ownStakesFill, saidAbove, stakersFill } = await load("components/sections/validators/shared/first-fill.tsx");

const dir = path.resolve("scripts/fixtures/validators");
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
const near = (a, b, within, label) => assert.ok(Math.abs(a - b) <= within, `${label}: ${a} against ${b}`);

const PAGES = {
  overview: { schemas: types.OVERVIEW_BLOCKS, parse: parse.parseOverview },
  set: { schemas: types.SET_BLOCKS, parse: parse.parseSet },
  stakers: { schemas: types.STAKERS_BLOCKS, parse: parse.parseStakers },
  flows: { schemas: types.FLOWS_BLOCKS, parse: parse.parseFlows },
  validator: { schemas: types.VALIDATOR_BLOCKS, parse: parse.parseValidator },
};
const index = body("index.json");
const answers = index.fixtures.filter(({ status }) => status === 200).map(({ file }) => file);

check("the index names every recorded answer, and every one is here", () => {
  const files = readdirSync(dir).filter((file) => file !== "index.json").sort();
  assert.deepEqual(index.fixtures.map(({ file }) => file).sort(), files);
  assert.ok(answers.length >= 16, `${answers.length} pages`);
});

for (const file of answers) {
  const { schemas, parse: read } = PAGES[file.split(".")[0]];
  const raw = body(file).data;
  check(`${file}: the page and every block fit, and nothing is dropped`, () => {
    assert.deepEqual(Object.keys(raw).sort(), ["page", ...Object.keys(schemas)].sort());
    for (const [name, schema] of Object.entries(schemas)) {
      const parsed = schema.safeParse(raw[name]);
      assert.ok(parsed.success, `${name}: ${JSON.stringify(parsed.error?.issues?.slice(0, 3))}`);
    }
    assert.deepEqual(JSON.parse(JSON.stringify(read(raw))), raw);
  });
  check(`${file}: the page names its unavailable blocks, and every reason has words`, () => {
    const down = Object.keys(schemas).filter((name) => raw[name].data === null);
    assert.deepEqual([...raw.page.unavailableBlocks].sort(), down.sort());
    for (const name of Object.keys(schemas)) for (const code of raw[name].reasons) assert.notEqual(reasonText(code, "MISSING"), "MISSING", code);
    for (const { reason } of raw.page.notServed) assert.notEqual(reasonText(reason, "MISSING"), "MISSING", reason);
  });
  check(`${file}: a withheld validator has no name, and is written without one`, () => {
    const visit = (value) => {
      if (value === null || typeof value !== "object") return;
      if ("withheld" in value && value.withheld) {
        assert.equal(value.name, null);
        assert.match(nameText(value), /^Name withheld \(0x/);
      }
      Object.values(value).forEach(visit);
    };
    visit(raw);
  });
}

check("a block in an unknown shape becomes unavailable alone, and the page says so", () => {
  const raw = structuredClone(body("overview.ok.json").data);
  raw.glance.data.stakedHype = "a lot";
  const parsed = parse.parseOverview(raw);
  assert.deepEqual(parsed.glance.reasons, [parse.CONTRACT_MISMATCH]);
  assert.ok(parsed.page.unavailableBlocks.includes("glance"));
  assert.notEqual(parsed.largest.data, null);
});
check("the 404 and 503 bodies carry no page: the parsers throw", () => {
  for (const { file } of index.fixtures.filter(({ status }) => status !== 200)) assert.throws(() => parse.parseValidator(body(file).data), file);
});
check("a history not started and a withheld name are not failed reads; a missing register is", () => {
  assert.equal(isQuiet(body("overview.partial.json").data.history), true);
  assert.equal(isQuiet(body("validator.withheld.json").data.about), true);
  assert.equal(isQuiet(body("overview.register-down.json").data.glance), false);
});

const ok = (page) => body(`${page}.ok.json`).data;
const [overview, set, stakers, flows, validator] = ["overview", "set", "stakers", "flows", "validator"].map(ok);
check("the stake, the counts and the concentration are the same on the overview and in the set", () => {
  const rows = set.table.data.rows;
  near(rows.reduce((sum, row) => sum + row.hype, 0), overview.glance.data.stakedHype, 0.05, "staked");
  near(set.glance.data.activeHype, overview.glance.data.activeHype, 0.01, "active");
  assert.deepEqual(set.glance.data.counts, overview.glance.data.counts);
  assert.deepEqual(set.concentration.data, overview.concentration.data);
  for (const row of overview.largest.data.rows) near(rows.find((one) => one.validator.address === row.validator.address).cumulative, row.cumulative, 1e-7, "cumulative");
});
check("the cumulative share ends at the whole, and passes a third and two thirds where the thresholds say", () => {
  const ranked = set.table.data.rows.filter((row) => row.share !== null);
  near(ranked.at(-1).cumulative, 1, 1e-6, "last");
  const at = (key) => ranked.findIndex((row) => crossedAt(row.cumulative, row.cumulative - row.share) === key) + 1;
  for (const { over, validators } of set.concentration.data.thresholds) if (over !== "half") assert.equal(at(over), validators, over);
});
check("the class of a commission is the one the service counts", () => {
  const active = set.table.data.rows.filter((row) => row.status === "active");
  for (const one of set.commissions.data.classes) assert.equal(active.filter((row) => classOf(row.commission) === one.key).length, one.validators, one.key);
});
check("a sort never loses a row, and a figure that does not exist sinks whatever the direction", () => {
  for (const down of [true, false]) {
    const rows = sortRows(set.table.data.rows, { key: "uptime", down }, "month");
    assert.equal(rows.length, set.table.data.rows.length);
    const firstNull = rows.findIndex((row) => row.uptime === null);
    assert.ok(rows.slice(firstNull).every((row) => row.uptime === null));
  }
});
check("the queue of the addresses read is the same on the overview and on the flows, and its days add up", () => {
  assert.equal(overview.known.data.waitingHype, flows.queue.data.hype);
  assert.equal(overview.queue.data.hype, flows.queueAll.data.hype);
  for (const { data } of [flows.queue, flows.queueAll]) near(data.days.reduce((sum, day) => sum + day.hype, 0), data.hype, 0.1, "days");
});
check("the bars of each window add up to its figures, moves apart", () => {
  for (const [id, one] of Object.entries(flows.windows.data.windows)) {
    const sum = (key) => one.buckets.reduce((total, bucket) => total + bucket[key], 0);
    near(sum("delegatedHype"), one.delegated.hype, 1, `${id} delegated`);
    near(sum("undelegatedHype"), one.undelegated.hype, 1, `${id} undelegated`);
    near(sum("movedHype"), one.moved.hype, 1, `${id} moved`);
  }
});
check("what the addresses read delegate is the same on the stakers and on the page of a validator", () => {
  const row = stakers.backing.data.rows.find((one) => one.validator.address === validator.identity.data.validator.address);
  near(row.hype, validator.delegators.data.hype, 0.01, "hype");
  assert.equal(row.addresses, validator.delegators.data.rows.length);
});
check("during the first fill a page says how many are read, and nothing once all are", () => {
  const rows = structuredClone(set.table.data.rows);
  rows.slice(12).forEach((row) => (row.ownHype = null));
  const line = (of) => {
    const { notRead } = ownSummary(of);
    return ownStakesFill(of.length - notRead, of.length)?.props.title ?? null;
  };
  assert.equal(line(rows), "12 of 35 validators read");
  assert.equal(line(body("set.partial.json").data.table.data.rows), "0 of 35 validators read");
  assert.equal(line(set.table.data.rows), null);
  // A panel that draws no own stake is whole, unless something else is missing.
  const block = { ...set.table, status: "partial", reasons: ["VALIDATORS_OWN_NO_DATA"] };
  const other = { ...block, reasons: ["VALIDATORS_OWN_NO_DATA", "VALIDATORS_NAMES_NO_DATA"] };
  assert.deepEqual([saidAbove(block), besidesOwn(block), besidesOwn(other)].map(({ status, reasons }) => [status, reasons.length]), [["partial", 0], ["ok", 0], ["partial", 1]]);

  const made = ["known"];
  const partial = stakersFill(body("overview.partial.json").data.known, made);
  assert.deepEqual([partial.lead.props.title, partial.silent, partial.none], ["60 of the 100 largest stakers read", [], false]);
  const none = { ...overview.known, status: "unavailable", data: null, readAt: null, readTo: null, reasons: ["VALIDATORS_ADDRESSES_NO_DATA"] };
  const empty = stakersFill(none, made);
  assert.deepEqual([empty.lead.props.title, empty.silent, empty.none], ["No large staker read yet", made, true]);
  // A register that is not read is another matter: the blocks say it themselves.
  for (const block of [overview.known, body("overview.register-down.json").data.known, null]) assert.deepEqual(stakersFill(block, made), { lead: null, silent: [], none: false });
});
check("amounts, shares and gaps are written one way", () => {
  assert.deepEqual([0, 0.4, 48.07, 2995.2, 9999.7, 92_300, 999_960, 54_140_000, 999_996_000].map(hypeText), ["0", "<1", "48", "2,995", "10.0K", "92.3K", "1.00M", "54.14M", "1.00B"]);
  assert.deepEqual([0, 0.00002, 0.03, 0.99999, 1].map(pctText), ["0%", "<0.01%", "3.00%", ">99.99%", "100%"]);
  assert.equal(hypeText(null), "");
  assert.equal(signedHypeText(0.2), "+<1");
  assert.deepEqual([-0.01, 0, 0.02].map(againstMedianText), ["1.00 point under", "same", "2.00 points over"]);
  const ticks = [-1_500_000, 0, 1_500_000];
  assert.equal(new Set(ticks.map(amountAxis(ticks))).size, 3);
});
check("a day without a reading is empty in the history, never zero", () => {
  const days = byDay(overview.history.data.points, (point) => point.hype);
  assert.equal(days.values.filter((value) => value !== null).length, overview.history.data.points.length);
  assert.ok(days.values.includes(null));
});

if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  process.exit(1);
}
console.log("\nall checks passed");
