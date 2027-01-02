// Checks the data-panel formats of src/lib/formatters/numberFormatting.ts against the
// examples of the data design system (17-DS-DONNEES section 7). There is no test runner in
// the repo: run it with `node scripts/check-formats.mjs` (Node 22 strips the types itself).
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";

// The number-format store is only used by the older helpers of the file: a stub is enough here
// (it also mixes a type and a value in one import, which Node's type stripping cannot load).
const root = pathToFileURL(path.resolve("src") + path.sep).href;
const hooks = `
  import { existsSync } from "node:fs";
  import { fileURLToPath } from "node:url";
  export async function resolve(specifier, context, next) {
    if (specifier === "@/store/number-format.store") {
      return { url: "data:text/javascript,export const NUMBER_FORMATS = {}; export const NumberFormatType = undefined;", shortCircuit: true };
    }
    if (specifier.startsWith("@/")) {
      const base = ${JSON.stringify(root)} + specifier.slice(2);
      for (const ext of [".ts", ".tsx", "/index.ts"]) {
        if (existsSync(fileURLToPath(base + ext))) return next(base + ext, context);
      }
    }
    return next(specifier, context);
  }`;
register("data:text/javascript," + encodeURIComponent(hooks));

const f = await import(pathToFileURL(path.resolve("src/lib/formatters/numberFormatting.ts")).href);
const cases = [
  ["usd B", f.formatUsdFigure(18.84e9), "$18.84B"],
  ["usd M >= 10M", f.formatUsdFigure(430.2e6), "$430.2M"],
  ["usd M < 10M", f.formatUsdFigure(6.73e6), "$6.73M"],
  ["usd K >= 10K", f.formatUsdFigure(205e3), "$205K"],
  ["usd K < 10K", f.formatUsdFigure(2500), "$2.5K"],
  ["usd small", f.formatUsdFigure(742), "$742"],
  ["usd zero is a real zero", f.formatUsdFigure(0), "$0"],
  ["usd negative", f.formatUsdFigure(-992e3), "-$992K"],
  ["usd signed", f.formatUsdFigure(27.5e6, { signed: true }), "+$27.5M"],
  ["usd carry", f.formatUsdFigure(999_960), "$1.00M"],
  ["usd trillions group", f.formatUsdFigure(1.2345e12), "$1,234.50B"],
  ["usd absent is empty", f.formatUsdFigure(null), ""],
  ["share", f.formatShare(34, 100), "34%"],
  ["share under 1", f.formatShare(0.2, 100), "<1%"],
  ["share zero", f.formatShare(0, 100), "0%"],
  ["share no whole", f.formatShare(1, 0), ""],
  ["change up", f.formatPct(0.1334, { signed: true, decimals: 2 }), "+13.34%"],
  ["change down", f.formatPct(-0.0646, { signed: true, decimals: 2 }), "-6.46%"],
  ["funding per year", f.formatFundingYear(0.0000125), "+11.0%"],
  ["axis million", f.formatUsdAxis(20e6), "$20M"],
  ["axis thousand", f.formatUsdAxis(500e3), "$500K"],
  ["axis half million", f.formatUsdAxis(2.5e6), "$2.5M"],
  ["axis zero", f.formatUsdAxis(0), "$0"],
  ["funding percent per year", f.formatFundingYearPercent(10.95), "+11.0%"],
  ["funding percent per year negative", f.formatFundingYearPercent(-390.1), "-390.1%"],
  ["funding percent per year absent", f.formatFundingYearPercent(null), ""],
  ["funding per year negative", f.formatFundingYear(-0.0000445), "-39.0%"],
  ["premium bp", f.formatBasisPoints(0.00346), "+34.6"],
  ["premium bp negative", f.formatBasisPoints(-0.00116), "-11.6"],
  ["cost bp", f.formatBasisPoints(0.000111, { decimals: 2, signed: false }), "1.11"],
  ["price >= 10000", f.formatMarketPrice(58004.4), "58,004"],
  ["price >= 100", f.formatMarketPrice(128.543), "128.54"],
  ["price >= 1", f.formatMarketPrice(25.3131), "25.313"],
  ["price < 1", f.formatMarketPrice(0.282481), "0.28248"],
  ["price 6962.1", f.formatMarketPrice(6962.1), "6,962.10"],
  ["count", f.formatCount(35662), "35,662"],
  ["count absent", f.formatCount(undefined), ""],
  ["fine share", f.formatShareFine(0.2124, 1), "21.2%"],
  ["fine share small", f.formatShareFine(0.0003, 1), "<0.1%"],
  ["fine share absent", f.formatShareFine(null, 1), ""],
  ["ratio", f.formatRatio(1.8837), "1.88x"],
  ["ratio grouped", f.formatRatio(1234.5), "1,234.50x"],
  ["ratio absent", f.formatRatio(null), ""],
];
let failed = 0;
for (const [name, got, want] of cases) {
  try { assert.equal(got, want); console.log("PASS", name, JSON.stringify(got)); }
  catch { failed++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); }
}
console.log(failed ? `${failed} FAILED` : `all ${cases.length} passed`);
process.exit(failed ? 1 : 0);
