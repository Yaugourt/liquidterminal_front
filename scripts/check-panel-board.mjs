// Checks how the three views of a section page lay their panels out (src/components/socle/panel-board-layout.ts) and how
// the choice travels in an address. Run it with `node scripts/check-panel-board.mjs`.
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";

register(
  "data:text/javascript," +
    encodeURIComponent(`
  import { existsSync, readFileSync } from "node:fs";
  import { fileURLToPath } from "node:url";
  import ts from ${JSON.stringify(import.meta.resolve("typescript"))};
  export async function resolve(specifier, context, next) {
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file:")) { const url = new URL(specifier + ".ts", context.parentURL).href; if (existsSync(fileURLToPath(url))) return next(url, context); }
    return next(specifier, context);
  }
  export async function load(url, context, next) {
    if (!url.endsWith(".ts")) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: "module", source: outputText, shortCircuit: true };
  }`)
);
const load = (file) => import(pathToFileURL(path.resolve("src/components/socle", file)).href);
const { layOut } = await load("panel-board-layout.ts");
const { parsePanelView, withPanelView } = await load("panel-view.ts");

const panel = (key, kind, size) => ({ key, kind, size });
const keys = (panels, view) => layOut(panels, view).map((row) => row.panels.map((p) => p.key).join(" "));
const small = (n) => Array.from({ length: n }, (_, i) => panel(`s${i + 1}`, "chart", "small"));

// A page: the figures stay and come first, only the panels of the view are left, a mixed panel is in both.
const page = [panel("a", "chart"), panel("kpi", "figures"), panel("t", "table"), panel("m", "mixed", "medium"), panel("b", "chart", "wide"), panel("c", "chart")];
assert.deepEqual(keys(page, "charts"), ["kpi", "a m", "b", "c"]);
assert.deepEqual(keys(page, "tables"), ["kpi", "t", "m"]);

// Three small ones a row, and never one alone under a row of three.
assert.deepEqual(keys(small(3), "charts"), ["s1 s2 s3"]);
assert.deepEqual(keys(small(4), "charts"), ["s1 s2", "s3 s4"]);
assert.deepEqual(keys(small(5), "charts"), ["s1 s2 s3", "s4 s5"]);
assert.deepEqual(keys(small(7), "charts"), ["s1 s2 s3", "s4 s5", "s6 s7"]);
// A wide panel closes the row before it: the balance never moves a panel across it.
assert.deepEqual(keys([...small(3), panel("w", "chart", "wide"), panel("x", "chart", "small")], "charts"), ["s1 s2 s3", "w", "x"]);
// A small one beside a medium one: the row is shared by their sizes, so it is full.
assert.deepEqual(layOut([panel("s", "chart", "small"), panel("m", "chart", "medium")], "charts")[0].shares, [2, 3]);

// Whatever the page: every panel of the view once, none lost, no more than six shares a row, the order of the page kept.
const sizes = ["wide", "medium", "small"];
for (let n = 0; n < 3 ** 7; n++) {
  const mix = Array.from({ length: 7 }, (_, i) => panel(String(i), "chart", sizes[Math.floor(n / 3 ** i) % 3]));
  const rows = layOut(mix, "charts");
  assert.deepEqual(rows.flatMap((row) => row.panels.map((p) => p.key)), mix.map((p) => p.key));
  for (const row of rows) assert.ok(row.shares.reduce((a, b) => a + b, 0) <= 6);
}

// The address.
assert.equal(parsePanelView("charts"), "charts");
for (const value of [undefined, "", "both", "report", ["charts", "tables"]]) assert.equal(parsePanelView(value), "both");
assert.equal(withPanelView("/perpetuals/funding", "both"), "/perpetuals/funding");
assert.equal(withPanelView("/perpetuals/funding", "charts"), "/perpetuals/funding?show=charts");
assert.equal(withPanelView("/hip3/dexs?dex=xyz#fees", "tables"), "/hip3/dexs?dex=xyz&show=tables#fees");

console.log("Panel board: layout and address checked");
