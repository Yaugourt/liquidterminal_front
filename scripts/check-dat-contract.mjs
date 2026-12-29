// Parses the answers the backend recorded for the DAT page (scripts/fixtures/dat/*.json, copied from the API repo's
// tests/fixtures/dat) with the front's own copy of the contract (src/services/dat/types.ts), so a drift between the two repos
// fails loudly, and checks how the figures are written: a rounded one is never printed to the unit.
// No test runner in the repo: run it with `pnpm run check:dat-contract`.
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
const load = (file) => import(pathToFileURL(path.resolve("src", file)).href);

// The modules read their environment when they load; nothing here calls the API.
process.env.NEXT_PUBLIC_API ??= "http://localhost";
process.env.NEXT_PUBLIC_PRIVY_AUDIENCE ??= "contract-check";

const { datOverviewSchema } = await load("services/dat/types.ts");
const { amountText, changeWords, daySpanText, shareText, signedDigits } = await load("components/sections/dat/format.ts");

const { closeOverCost, costChart } = await load("components/sections/dat/costs.ts");
const { DatReport } = await load("components/sections/dat/DatReport.tsx");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");

const dir = path.resolve("scripts/fixtures/dat");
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

const index = body("index.json");
check("the index names every recorded answer, and every one is here", () => {
  assert.deepEqual(index.files.map(({ file }) => file).sort(), readdirSync(dir).filter((file) => file !== "index.json").sort());
});
for (const { file, httpStatus } of index.files) {
  if (httpStatus === 200) check(`${file}: it fits the contract, and nothing is dropped`, () => assert.deepEqual(datOverviewSchema.parse(body(file).data), body(file).data));
  else check(`${file}: it carries no page, the parser throws`, () => assert.throws(() => datOverviewSchema.parse(body(file).data)));
}

const data = body("overview.ok.json").data;
const row = (id) => data.statements.find((one) => one.id === id);
const written = (id) => amountText(row(id));
const changed = (id) => changeWords(row(id).change) ?? `${row(id).change.roundedTo > 1 ? "about " : ""}${signedDigits(row(id).change)}`;

check("twelve statements of three companies, each with a document, its days and a sentence", () => {
  assert.deepEqual([data.statements.length, data.companies.length, data.sum.companies], [12, 3, 3]);
  for (const one of data.statements) for (const text of [one.document.url, one.document.title, one.sentence, one.place, one.asOf, one.publishedOn]) assert.ok(text.length > 0, one.id);
});
check("a rounded figure is written with its digits and marked, an exact one to the unit", () => {
  assert.deepEqual(
    ["purr-2026-10-29", "purr-2026-08-19", "purr-2026-06-30", "purr-2026-04-29", "purr-2026-09-30", "hypd-2026-09-30", "hypd-2026-09-30-release", "lghl-2026-09-30", "lghl-2026-08-24"].map(written),
    ["about 38.9M", "about 29.4M", "about 29.3M", "about 20.0M", "38,523,858", "1,848,000", "about 1.85M", "about 232,900", "about 195,000"]
  );
});
check("a change is to the unit only between two exact figures", () => {
  assert.deepEqual(
    ["hypd-2026-09-30", "purr-2026-10-29", "purr-2026-09-30", "purr-2026-08-19", "lghl-2026-09-30", "lghl-2026-09-21", "hypd-2026-09-30-release", "hypd-2026-06-30"].map(changed),
    ["-194,113", "about +0.4M", "about +9.1M", "about +0.1M", "about +38,000", "same figure", "same day", "first listed"]
  );
});
check("the sum is rounded, dated, and says what it mixes", () => {
  assert.deepEqual([amountText(data.sum), daySpanText(data.sum.from, data.sum.to), amountText(data.sum.withLiquidStaking), amountText(data.sum.notExact)], ["about 41.0M", "30 Sep to 29 Oct 2026", "1,848,000", "about 39.1M"]);
  assert.deepEqual([shareText(data.sum.shareOfCirculating), shareText(data.sum.shareOfTotal)], ["13.6%", "4.1%"]);
});
check("without a market reading every estimate is null, and the statements are the same", () => {
  const none = body("overview.unavailable.json").data;
  for (const one of [none.sum, ...none.companies]) assert.deepEqual([one.shareOfCirculating, one.shareOfTotal, one.valueUsd], [null, null, null]);
  assert.deepEqual(none.statements, data.statements);
  assert.equal(shareText(null), "");
});


check("the cost lines hold what each document states, from its day on, and nothing before the first", () => {
  const chart = costChart(data);
  assert.deepEqual(chart.lines.map(({ company, stated }) => [company.ticker, ...stated.map((one) => `${one.asOf} ${one.perHypeUsd}`)]), [
    ["PURR", "2026-06-30 46.57", "2026-08-19 46.61", "2026-10-29 56.35"],
    ["HYPD", "2026-06-30 39.7", "2026-09-30 40"],
  ]);
  assert.deepEqual([chart.without.map((one) => one.ticker), chart.totalOnly], [["LGHL"], [{ ticker: "PURR", asOf: "2026-09-30" }]]);
  for (const line of chart.lines) {
    chart.days.forEach((day, i) => {
      // The other way round: from the raw statements, the newest one dated that day or before that gives a cost each.
      const raw = data.statements.filter((one) => one.companyId === line.company.id && one.cost?.perHypeUsd && Date.parse(one.asOf) <= Date.parse(day)).sort((a, b) => Date.parse(b.asOf) - Date.parse(a.asOf))[0];
      assert.equal(line.values[i], raw?.cost.perHypeUsd ?? null, `${line.company.ticker} ${day}`);
    });
    assert.deepEqual(line.dots.map((i) => chart.days[i]), line.stated.map((one) => one.asOf));
  }
  assert.deepEqual(chart.lines.map((line) => Number((closeOverCost(chart, line) * 100).toFixed(1))), [15.7, 63]);
});
check("without the closes, or in an answer of before they were served, there is no cost chart and the page still reads", () => {
  assert.equal(costChart(body("overview.unavailable.json").data), null);
  const before = structuredClone(data);
  delete before.closes;
  assert.equal(costChart(datOverviewSchema.parse(before)), null);
});

check("the Report is written with any list empty or cut to one row, and says so when no statement is left", () => {
  const report = (answer) => renderToStaticMarkup(createElement(DatReport, { data: datOverviewSchema.parse(answer), onRetry: () => {} }));
  assert.match(report(data), /HYPE declared by/);
  for (const key of ["companies", "statements"]) {
    assert.match(report({ ...data, [key]: [] }), /No statement to report/, key);
    assert.match(report({ ...data, [key]: data[key].slice(0, 1) }), /What is declared/, key);
  }
  // A company whose only statement repeats a day has no bar to draw: the sheet goes without its figure.
  const repeated = { ...data.statements[0], change: { kind: "sameDay" } };
  assert.doesNotMatch(report({ ...data, statements: [repeated] }), /HYPE declared by/);
});

if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  process.exit(1);
}
console.log("\nall checks passed");
