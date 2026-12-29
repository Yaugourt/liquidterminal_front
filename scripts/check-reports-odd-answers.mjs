// A Report must never crash, whatever the answer: each Report of Perpetuals, HIP-3, Spot and HIP-4 is rendered with a
// recorded answer, then again with each of its lists emptied, and cut to one row, one list at a time (the counts beside
// the list stay, so the answer contradicts itself). Only the rendering is checked, not the words.
// No test runner in the repo: run it with `pnpm run check:reports-odd-answers`.
import { existsSync, readFileSync, statSync } from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";

// The Reports are TSX: each file of `src` is compiled on the way in, to CommonJS as the packages they use.
const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true };
const compile = (module, file) => module._compile(ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions, fileName: file }).outputText, file);
Module._extensions[".ts"] = compile;
Module._extensions[".tsx"] = compile;
Module._extensions[".css"] = () => {};
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (specifier, ...rest) {
  if (!specifier.startsWith("@/")) return resolveFilename.call(this, specifier, ...rest);
  const base = path.resolve("src", specifier.slice(2));
  const file = [".ts", ".tsx", "/index.ts", "/index.tsx", ""].map((end) => base + end).find((name) => existsSync(name) && statSync(name).isFile());
  return resolveFilename.call(this, file ?? base, ...rest);
};
// Nothing is asked of a server: the app only refuses to load without these two.
process.env.NEXT_PUBLIC_API ??= "http://127.0.0.1:1";
process.env.NEXT_PUBLIC_PRIVY_AUDIENCE ??= "check";
const require = createRequire(import.meta.url);

const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const onRetry = () => {};
/** The page chooses the first outcome of a market until the reader picks another. */
const market = (raw) => {
  // Its parser refuses an outcome that has not two sides, so the Report never sees one.
  const page = require(path.resolve("src/services/hip4/parse.ts")).parseHip4Market(raw);
  return { page, market: { kind: page.head.data.kind, id: page.head.data.id }, outcomeId: page.outcomes?.data?.rows?.[0]?.outcomeId ?? null, sideLabel: (id, side) => `Outcome ${id}, side ${side}` };
};
/** `fixture` is the answer whose lists are cut; `props` puts it, and what else the Report needs, in its props. */
const REPORTS = [
  ["perpetuals/overview/report/OverviewReport", "perps/overview-response-2026-11-21", (overview) => ({ overview, series: null })],
  ["perpetuals/overview/report/OverviewReport", "perps/series-response-2026-11-21", (series, read) => ({ overview: read("perps/overview-response-2026-11-21"), series })],
  ["perpetuals/markets/report/MarketsReport", "perps/markets-response-2026-11-21", (data) => ({ data })],
  ["perpetuals/open-interest/report/OpenInterestReport", "perps/oi-response-2026-12-08", (data) => ({ data, history: null })],
  ["perpetuals/funding/report/FundingReport", "perps/funding-response-2026-12-08", (data) => ({ data, heat: null })],
  ["perpetuals/liquidations/report/LiquidationsReport", "perps/liquidations-response-2026-12-08", (data) => ({ data })],
  ["perpetuals/positioning/report/PositioningReport", "perps/positioning-168h-response-2026-12-08", (data) => ({ data, ranking: null, hip3: null })],
  ["perpetuals/liquidity/report/LiquidityReport", "perps/liquidity-top-depth50-response-2026-12-07", (data) => ({ data, market: null })],
  ["perpetuals/order-flow/report/OrderFlowReport", "perps/order-flow-24h-response-2026-12-06", (data) => ({ data })],
  ["perpetuals/market/report/MarketReport", "perps/market-BTC-24h-closed-on-response-2026-12-08", (answer) => ({ market: "BTC", answer })],
  ["hip3/overview/report/Hip3Report", "hip3/hip3-overview-full", (data) => ({ data })],
  ["hip3/overview/report/Hip3Report", "hip3/hip3-share-full-SYNTHETIC", (share, read) => ({ data: read("hip3/hip3-overview-full"), share })],
  ["hip3/dexs/report/Hip3DexsReport", "hip3/hip3-dexs-full", (data) => ({ data })],
  ["hip3/auctions/report/Hip3AuctionsReport", "hip3/hip3-auctions-default", (data) => ({ data })],
  ["hip3/dex/report/Hip3DexReport", "hip3/hip3-dex-xyz-full", (page) => ({ page, dex: "xyz" })],
  ["spot/overview/report/SpotReport", "spot/overview", (data) => ({ data })],
  ["spot/markets/report/SpotMarketsReport", "spot/markets", (data) => ({ data })],
  ["spot/tokens/report/SpotTokensReport", "spot/tokens", (data) => ({ data })],
  ["spot/launches/report/SpotLaunchesReport", "spot/launches", (data) => ({ data })],
  ["spot/order-flow/report/SpotOrderFlowReport", "spot/order-flow", (data) => ({ read: { data, isLoading: false, error: null, clockOffsetMs: 0 } })],
  ["spot/token/report/SpotTokenReport", "spot/token-hype", (page) => ({ page, index: page.index ?? 150, shown: "HYPE", failed: false })],
  ["hip4/overview/report/Hip4Report", "hip4/overview-normal", (data) => ({ data })],
  ["hip4/markets/report/Hip4MarketsReport", "hip4/markets-odds", (answer) => ({ answer })],
  ["hip4/activity/report/Hip4ActivityReport", "hip4/activity-normal", (activity) => ({ activity, history: null })],
  ["hip4/activity/report/Hip4ActivityReport", "hip4/activity-history-normal", (history, read) => ({ activity: read("hip4/activity-normal"), history })],
  ["hip4/settled/report/Hip4SettledReport", "hip4/settled-normal", (answer) => ({ answer })],
  ["hip4/deployer/report/Hip4DeployerReport", "hip4/deployer-txyz", (page) => ({ page })],
  ["hip4/market/report/Hip4MarketReport", "hip4/market-question-live", market],
  ["hip4/market/report/Hip4MarketReport", "hip4/market-outcome-settled", market],
  ["hip4/deployers/report/Hip4DeployersReport", "hip4/deployers-normal", (data) => ({ data })],
];

const read = (name) => {
  const file = JSON.parse(readFileSync(path.resolve("scripts/fixtures", `${name}.json`), "utf8"));
  const body = file.response?.body ?? file;
  return body.success === true ? body.data : body;
};
/** The path of every list, through the first row of a list of objects. */
const lists = (value, at = []) => {
  if (Array.isArray(value)) return value.length === 0 ? [] : [at, ...lists(value[0], [...at, 0])];
  return value && typeof value === "object" ? Object.entries(value).flatMap(([key, child]) => lists(child, [...at, key])) : [];
};
const cut = (answer, at, rows) => {
  const copy = structuredClone(answer);
  const holder = at.slice(0, -1).reduce((node, key) => node[key], copy);
  holder[at.at(-1)] = holder[at.at(-1)].slice(0, rows);
  return copy;
};

let failures = 0;
for (const [file, fixture, props] of REPORTS) {
  const name = file.split("/").at(-1);
  const Report = require(path.resolve("src/components/sections", `${file}.tsx`))[name];
  const answer = read(fixture);
  const cases = [["as recorded", answer], ...lists(answer).flatMap((at) => [0, 1].map((rows) => [`${at.join(".")} cut to ${rows}`, cut(answer, at, rows)]))];
  const failed = cases.flatMap(([label, odd]) => {
    try {
      const page = renderToStaticMarkup(createElement(Report, { onRetry, ...props(odd, read) }));
      return page.length > 0 ? [] : [`${label}: nothing was written`];
    } catch (error) {
      return [`${label}: ${error.message}`];
    }
  });
  failures += failed.length;
  console.log(`${failed.length === 0 ? "ok  " : "FAIL"} ${name} on ${fixture}: ${cases.length} answers`);
  for (const line of failed) console.log(`     ${line}`);
}
if (failures > 0) process.exit(1);
console.log("No Report crashes on an odd answer.");
