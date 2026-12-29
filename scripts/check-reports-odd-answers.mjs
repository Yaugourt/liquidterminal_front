// A Report must never crash, whatever the answer: each Report of the site is rendered with a recorded answer, then again
// with each of its lists emptied, and cut to one row, one list at a time (the counts beside the list stay, so the answer
// contradicts itself), and with each of its figures missing (null), one at a time. Each answer goes through the parser of
// its page first, as on the site. Only the rendering is checked, not the words.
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
const market = (page) => {
  // Without its head the page keeps the market of its address.
  return { page, market: { kind: page.head.data?.kind ?? "outcome", id: page.head.data?.id ?? 1 }, outcomeId: page.outcomes?.data?.rows?.[0]?.outcomeId ?? null, sideLabel: (id, side) => `Outcome ${id}, side ${side}` };
};
/** `fixture` is the answer whose lists are cut; `props` puts it, and what else the Report needs, in its props. */
const REPORTS = [
  ["perpetuals/overview/report/OverviewReport", "perps/overview-response-2026-11-21", "perps/parse:parseOverview", (overview) => ({ overview, series: null })],
  ["perpetuals/overview/report/OverviewReport", "perps/series-response-2026-11-21", "perps/types:perpsSeriesSchema", (series, read) => ({ overview: read("perps/overview-response-2026-11-21"), series })],
  ["perpetuals/markets/report/MarketsReport", "perps/markets-response-2026-11-21", "perps/types:marketsResponseSchema", (data) => ({ data })],
  ["perpetuals/open-interest/report/OpenInterestReport", "perps/oi-response-2026-12-08", "perps/parse:parseOi", (data) => ({ data, history: null })],
  ["perpetuals/funding/report/FundingReport", "perps/funding-response-2026-12-08", "perps/parse:parseFunding", (data) => ({ data, heat: null })],
  ["perpetuals/liquidations/report/LiquidationsReport", "perps/liquidations-response-2026-12-08", "perps/parse:parseLiquidations", (data) => ({ data })],
  ["perpetuals/positioning/report/PositioningReport", "perps/positioning-168h-response-2026-12-08", "perps/parse:parsePositioning", (data) => ({ data, ranking: null, hip3: null })],
  ["perpetuals/liquidity/report/LiquidityReport", "perps/liquidity-top-depth50-response-2026-12-07", "perps/parse:parseLiquidity", (data) => ({ data, market: null })],
  ["perpetuals/order-flow/report/OrderFlowReport", "perps/order-flow-24h-response-2026-12-06", "perps/parse:parseOrderFlow", (data) => ({ data })],
  ["perpetuals/market/report/MarketReport", "perps/market-BTC-24h-closed-on-response-2026-12-08", "perps/parse:parseMarket", (answer) => ({ market: "BTC", answer })],
  ["hip3/overview/report/Hip3Report", "hip3/hip3-overview-full", "hip3/parse:parseHip3Overview", (data) => ({ data })],
  ["hip3/overview/report/Hip3Report", "hip3/hip3-share-full-SYNTHETIC", "hip3/parse:parseHip3Share", (share, read) => ({ data: read("hip3/hip3-overview-full"), share })],
  ["hip3/dexs/report/Hip3DexsReport", "hip3/hip3-dexs-full", "hip3/parse:parseHip3Dexs", (data) => ({ data })],
  ["hip3/auctions/report/Hip3AuctionsReport", "hip3/hip3-auctions-default", "hip3/parse:parseHip3Auctions", (data) => ({ data })],
  ["hip3/dex/report/Hip3DexReport", "hip3/hip3-dex-xyz-full", "hip3/parse:parseHip3Dex", (page) => ({ page, dex: "xyz" })],
  ["spot/overview/report/SpotReport", "spot/overview", "spot/parse:parseSpotOverview", (data) => ({ data })],
  ["spot/markets/report/SpotMarketsReport", "spot/markets", "spot/parse:parseSpotMarkets", (data) => ({ data })],
  ["spot/tokens/report/SpotTokensReport", "spot/tokens", "spot/parse:parseSpotTokens", (data) => ({ data })],
  ["spot/launches/report/SpotLaunchesReport", "spot/launches", "spot/parse:parseSpotLaunches", (data) => ({ data })],
  ["spot/order-flow/report/SpotOrderFlowReport", "spot/order-flow", "spot/parse:parseSpotOrderFlow", (data) => ({ read: { data, isLoading: false, error: null, clockOffsetMs: 0 } })],
  ["spot/token/report/SpotTokenReport", "spot/token-hype", "spot/parse:parseSpotToken", (page) => ({ page, index: page.index ?? 150, shown: "HYPE", failed: false })],
  ["hip4/overview/report/Hip4Report", "hip4/overview-normal", "hip4/parse:parseHip4Overview", (data) => ({ data })],
  ["hip4/markets/report/Hip4MarketsReport", "hip4/markets-odds", "hip4/parse:parseHip4Markets", (answer) => ({ answer })],
  ["hip4/activity/report/Hip4ActivityReport", "hip4/activity-normal", "hip4/parse:parseHip4Activity", (activity) => ({ activity, history: null })],
  ["hip4/activity/report/Hip4ActivityReport", "hip4/activity-history-normal", "hip4/parse:parseHip4ActivityHistory", (history, read) => ({ activity: read("hip4/activity-normal"), history })],
  ["hip4/settled/report/Hip4SettledReport", "hip4/settled-normal", "hip4/parse:parseHip4Settled", (answer) => ({ answer })],
  ["hip4/deployer/report/Hip4DeployerReport", "hip4/deployer-txyz", "hip4/parse:parseHip4Deployer", (page) => ({ page })],
  ["hip4/market/report/Hip4MarketReport", "hip4/market-question-live", "hip4/parse:parseHip4Market", market],
  ["hip4/market/report/Hip4MarketReport", "hip4/market-outcome-settled", "hip4/parse:parseHip4Market", market],
  ["hip4/deployers/report/Hip4DeployersReport", "hip4/deployers-normal", "hip4/parse:parseHip4Deployers", (data) => ({ data })],
  ["builder-codes/overview/report/BuilderCodesReport", "builder-codes/overview-normal", "builder-codes/parse:parseBuilderCodesOverview", (data) => ({ data })],
  ["builder-codes/builders/report/BuilderCodesBuildersReport", "builder-codes/builders-volume-30d", "builder-codes/parse:parseBuilderCodesBuilders", (data) => ({ data })],
  ["builder-codes/builder/report/BuilderCodesBuilderReport", "builder-codes/builder-normal", "builder-codes/parse:parseBuilderCodesBuilder", (data) => ({ data })],
  ["builder-codes/trends/report/BuilderCodesTrendsReport", "builder-codes/trends-normal", "builder-codes/parse:parseBuilderCodesTrends", (data) => ({ data, range: "90d" })],
  ["dat/DatReport", "dat/overview.ok", "dat/types:datOverviewSchema", (data) => ({ data })],
  ["hype/overview/OverviewReport", "hype/overview.ok", "hype/parse:parseHypeOverview", (data) => ({ data })],
  ["hype/supply/SupplyReport", "hype/supply.ok", "hype/parse:parseHypeSupply", (data) => ({ data })],
  ["hype/buybacks/BuybacksReport", "hype/buybacks.stale", "hype/parse:parseHypeBuybacks", (data) => ({ data })],
  ["hype/revenue/RevenueReport", "hype/revenue.ok", "hype/parse:parseHypeRevenue", (data) => ({ data })],
  ["portfolio-margin/overview/report/PmReport", "portfolio-margin/overview-normal", "portfolio-margin/parse:parsePmOverview", (data) => ({ data })],
  ["priority-fees/overview/report/PriorityFeesReport", "priority-fees/overview-normal", "priority-fees/parse:parsePriorityFeesOverview", (data) => ({ data })],
  ["projects/overview/report/ProjectsReport", "projects/overview-normal", "projects/parse:parseProjectsOverview", (data) => ({ data })],
  ["stablecoins/overview/OverviewReport", "stable/overview.ok", "stable/parse:parseStableOverview", (data) => ({ data })],
  ["stablecoins/supply/SupplyReport", "stable/supply.ok", "stable/parse:parseStableSupply", (data) => ({ data })],
  ["stablecoins/peg/PegReport", "stable/peg.ok", "stable/parse:parseStablePeg", (data) => ({ data })],
  ["stablecoins/flows/FlowsReport", "stable/flows.ok", "stable/parse:parseStableFlows", (data) => ({ data })],
  ["stablecoins/reserve-yield/YieldReport", "stable/reserve-yield.with-days", "stable/parse:parseStableReserveYield", (data) => ({ data })],
  ["stablecoins/stablecoin/StablecoinReport", "stable/stablecoin.usdt0", "stable/parse:parseStablecoin", (data) => ({ data })],
  ["traders/overview/report/TradersReport", "traders/overview-normal", "traders/parse:parseTradersOverview", (data) => ({ data, range: { from: 0, to: 0 } })],
  ["traders/leaderboard/report/LeaderboardReport", "traders/leaderboard-normal", "traders/parse:parseTradersLeaderboard", (data) => ({ data, readAt: 0 })],
  ["traders/activity/report/ActivityReport", "traders/activity-normal", "traders/parse:parseTradersActivity", (data) => ({ data, readAt: 0 })],
  ["traders/distribution/report/DistributionReport", "traders/distribution-normal", "traders/parse:parseTradersDistribution", (data) => ({ data, readAt: 0, window: "week" })],
  ["traders/exposure/report/ExposureReport", "traders/exposure-normal", "traders/parse:parseTradersExposure", (data) => ({ data, readAt: 0 })],
  ["validators/overview/OverviewReport", "validators/overview.ok", "validators/parse:parseOverview", (data) => ({ data })],
  ["validators/set/SetReport", "validators/set.ok", "validators/parse:parseSet", (data) => ({ data })],
  ["validators/stakers/StakersReport", "validators/stakers.ok", "validators/parse:parseStakers", (data) => ({ data })],
  ["validators/flows/FlowsReport", "validators/flows.ok", "validators/parse:parseFlows", (data) => ({ data })],
  ["validators/validator/ValidatorReport", "validators/validator.ok", "validators/parse:parseValidator", (data) => ({ data })],
  ["vaults/overview/OverviewReport", "vaults/overview.ok", "vaults/parse:parseVaultsOverview", (data) => ({ data })],
  ["vaults/hlp/HlpReport", "vaults/hlp.ok", "vaults/parse:parseVaultsHlp", (data) => ({ data })],
  ["vaults/user-vaults/UserVaultsReport", "vaults/user-vaults.ok", "vaults/parse:parseUserVaults", (data) => ({ data })],
  ["vaults/vault/VaultReport", "vaults/vault.ok", "vaults/parse:parseVault", (answer) => ({ data: answer.vault })],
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
/** The path of every figure, through the first row of a list. */
const figures = (value, at = []) => {
  if (typeof value === "number") return [at];
  if (Array.isArray(value)) return value.length === 0 ? [] : figures(value[0], [...at, 0]);
  return value && typeof value === "object" ? Object.entries(value).flatMap(([key, child]) => figures(child, [...at, key])) : [];
};
const changed = (answer, at, change) => {
  const copy = structuredClone(answer);
  const holder = at.slice(0, -1).reduce((node, key) => node[key], copy);
  holder[at.at(-1)] = change(holder[at.at(-1)]);
  return copy;
};

/** The answer as the page reads it: a block that breaks the contract is a failed block, a broken envelope is no page at all. */
const readerOf = (parser) => {
  const [file, name] = parser.split(":");
  const found = require(path.resolve("src/services", `${file}.ts`))[name];
  return typeof found === "function" ? found : (raw) => found.parse(raw);
};

/** Crashes already known, each waiting for its fix in the Report: written out, and not a failure of this check. */
const KNOWN = { "dat/DatReport": ["companies cut to 0", "statements cut to 0"], "vaults/overview/OverviewReport": ["sizes.data.classes cut to 0"] };

let failures = 0;
for (const [file, fixture, parser, props] of REPORTS) {
  const name = file.split("/").at(-1);
  const Report = require(path.resolve("src/components/sections", `${file}.tsx`))[name];
  const answer = read(fixture);
  const cases = [["as recorded", answer], ...lists(answer).flatMap((at) => [0, 1].map((rows) => [`${at.join(".")} cut to ${rows}`, changed(answer, at, (list) => list.slice(0, rows))])), ...figures(answer).map((at) => [`${at.join(".")} missing`, changed(answer, at, () => null)])];
  const parse = readerOf(parser);
  let refused = 0;
  const failed = cases.flatMap(([label, odd]) => {
    let data;
    try {
      data = parse(odd);
    } catch (error) {
      refused += 1;
      return label === "as recorded" ? [`${label}: the page refuses it: ${error.message}`] : [];
    }
    try {
      const page = renderToStaticMarkup(createElement(Report, { onRetry, ...props(data, read) }));
      return page.length > 0 ? [] : [`${label}: nothing was written`];
    } catch (error) {
      return [`${label}: ${error.message}`];
    }
  });
  const known = failed.filter((line) => KNOWN[file]?.some((label) => line.startsWith(`${label}:`)));
  failures += failed.length - known.length;
  console.log(`${failed.length === 0 ? "ok  " : failed.length === known.length ? "KNOWN" : "FAIL"} ${file} on ${fixture}: ${cases.length} answers${refused > 0 ? `, ${refused} refused by the page before any Report` : ""}`);
  for (const line of failed) console.log(`     ${line}`);
}
if (failures > 0) process.exit(1);
console.log("No Report crashes on an odd answer, the known ones aside.");
