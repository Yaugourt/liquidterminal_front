import { formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidityGroups, LiquidityRows, LiquiditySeries, PerpsLiquidity } from "@/services/perps";
import { marketText } from "../../shared/labels";
import type { ChapterText as SharedChapterText } from "../../shared/report-parts";
import { bandOf, bpText, costOf, costSize, historyFigures, historyValues, marketsOf, oldestRead, pricedMarkets, rankLists, ribbonFigures, windowWords, DEFAULT_COST_SIZE, DEFAULT_BAND, MIN_PRICED_TO_RANK, type LiquidityMarket, type RibbonFigures } from "../model";

export type LiquidityChapterId = "spread" | "depth" | "cost" | "dex" | "history";
export type ChapterText = SharedChapterText<LiquidityChapterId>;

/** The history window the Report reads for the market the page is on. */
export const REPORT_HISTORY_HOURS = 168;

/** What the Report draws, from the answer (and one market's history) once. */
export interface LiquidityReportFacts {
  rows: LiquidityRows;
  groups: LiquidityGroups | null;
  markets: LiquidityMarket[];
  figures: RibbonFigures;
  priced: number;
  history: { market: string; series: LiquiditySeries } | null;
}

/** Facts of the Report, or null when the rows block was not read. */
export function reportFacts(answer: PerpsLiquidity, history: { market: string; series: LiquiditySeries } | null): LiquidityReportFacts | null {
  const rows = answer.rows.data;
  if (!rows || rows.rows.length === 0) return null;
  const markets = marketsOf(rows, answer.cost.data);
  const groups = answer.groups.data;
  return { rows, groups, markets, figures: ribbonFigures(rows, groups, markets), priced: pricedMarkets(markets).length, history };
}

const usd = (value: number | null) => formatUsdFigure(value);

/** The `≥` written before a sum of depths that include a lower bound. */
const atLeast = (exact: boolean) => (exact ? "" : "at least ");

export interface LiquidityReportModel {
  title: string;
  deck: string;
  chapters: ChapterText[];
  method: string[];
}

/** The Report of the tab, from the same read as the screen. */
export function buildLiquidityReport(answer: PerpsLiquidity, facts: LiquidityReportFacts): LiquidityReportModel {
  const { figures, markets, priced } = facts;
  const chapters: ChapterText[] = [];
  const band = figures.depth.band;

  if (figures.spread.median !== null && figures.spread.widest) {
    const widest = figures.spread.widest;
    chapters.push({
      id: "spread",
      subject: "Spread",
      title: `The median market quotes a spread of ${bpText(figures.spread.median)} bp; ${marketText(widest.id)} is the widest at ${bpText(widest.row.spreadBp)} bp.`,
      text: `The spread is the gap between the best bid and the best ask, in basis points of the mid price, from each market's exact book. It is read for ${formatCount(figures.withRead)} of ${formatCount(figures.inScope)} markets of the scope.${figures.spread.native !== null ? ` The median is ${bpText(figures.spread.native)} bp on native markets` : ""}${figures.spread.hip3 !== null ? ` and ${bpText(figures.spread.hip3)} bp on HIP-3 markets` : ""}.`,
    });
  }
  if (figures.depth.total !== null && figures.depth.deepest) {
    const deepest = figures.depth.deepest;
    const lead = bandOf(deepest, band).totalUsd;
    chapters.push({
      id: "depth",
      subject: "Depth",
      title: `The markets hold ${atLeast(figures.depth.exact)}${usd(figures.depth.total)} within ${band} bp of the mid; ${marketText(deepest.id)} alone holds ${usd(lead)}.`,
      text: `Depth is the dollars resting on both sides of the book within a distance of the mid. ${figures.depth.native !== null ? `Native markets hold ${usd(figures.depth.native)}` : ""}${figures.depth.hip3 !== null ? ` and HIP-3 markets ${usd(figures.depth.hip3)}` : ""} within ${band} bp, summed over the ${formatCount(figures.depth.markets)} markets that have both sides read. ${lead !== null && figures.depth.total > 0 ? `${marketText(deepest.id)} is ${formatPct(lead / figures.depth.total, { decimals: 0 })} of that.` : ""} ${figures.depth.exact ? "" : "Where a book is aggregated the figure is a lower bound, and the table writes the range when the books leave a wide gap."}`.replace(/\s+/g, " ").trim(),
    });
  }
  if (priced >= MIN_PRICED_TO_RANK) {
    const size = costSize(DEFAULT_COST_SIZE);
    const lists = rankLists(markets, DEFAULT_COST_SIZE);
    const cheapest = lists.cheapest[0];
    const costliest = lists.costliest[0];
    chapters.push({
      id: "cost",
      subject: "Order cost",
      title: `A ${size.label} market order costs ${bpText(figures.cost[DEFAULT_COST_SIZE].median)} bp at the median of ${formatCount(priced)} priced markets, from ${bpText(costOf(cheapest, DEFAULT_COST_SIZE))} bp on ${marketText(cheapest.id)} to ${bpText(costOf(costliest, DEFAULT_COST_SIZE))} bp on ${marketText(costliest.id)}.`,
      text: `The cost is what an order pays against the mid to be filled, the mean of a buy and a sell, in basis points. It is read for ${formatCount(priced)} of ${formatCount(markets.length)} markets with a book read; for the others no cost is known and the table says so.`,
    });
  }
  if (facts.groups && facts.groups.byDex.length >= 2) {
    const dexes = facts.groups.byDex;
    chapters.push({
      id: "dex",
      subject: "By DEX",
      title: `${formatCount(facts.groups.total.markets)} markets are read across ${formatCount(dexes.length)} groups: Hyperliquid's own and ${formatCount(dexes.length - 1)} HIP-3 DEX${dexes.length - 1 === 1 ? "" : "s"}.`,
      text: `Each group's depth is summed over the markets that have both sides of the band read, so it is a lower bound where a book is aggregated. The median spread is the median over the group's markets that have one.`,
    });
  }
  const h = facts.history;
  if (h) {
    const spread = historyFigures(h.series, historyValues(h.series, "spread", DEFAULT_BAND, DEFAULT_COST_SIZE));
    if (spread.median !== null && spread.highest && spread.lowest) {
      chapters.push({
        id: "history",
        subject: "History",
        title: `${marketText(h.market)} quoted a median spread of ${bpText(spread.median)} bp over ${windowWords(REPORT_HISTORY_HOURS)}, between ${bpText(spread.lowest.value)} and ${bpText(spread.highest.value)} bp.`,
        text: `The history is stored by our service hour by hour, and each hour keeps the state of the market at the end of that hour. ${formatCount(spread.present)} of ${formatCount(spread.windowHours)} hours have a figure; an hour without one is a gap, never a zero.`,
      });
    }
  }

  const lead = figures.spread.widest;
  const title = figures.spread.median !== null ? `The median perpetual market quotes ${bpText(figures.spread.median)} bp${lead ? `, and ${marketText(lead.id)} is the widest` : ""}` : "Liquidity of the Hyperliquid perpetual markets";
  const deck = `How tight the books are, how much rests in them and, for the markets that are priced, what a market order of $10K, $100K or $1M pays. Figures are of the books read, not of the whole day.`;
  return { title, deck, chapters, method: methodNote(answer, facts) };
}

function methodNote(answer: PerpsLiquidity, facts: LiquidityReportFacts): string[] {
  const read = oldestRead(answer);
  const parts = [
    "A book is Hyperliquid's list of resting orders: it answers 20 price levels a side. The spread and the mid come from the exact book. The depth within 10, 50 or 100 basis points of the mid, on each side, comes from the finest book that reaches the band. On a busy market the exact book reaches only a few basis points, so the band is read from a book whose levels are buckets of a price range.",
    "A bucket is labelled by its edge farthest from the mid. A depth counts a bucket only when its label is inside the band, so it is a lower bound (written ≥); the most the side can hold is that plus the buckets that straddle the edge, and the table writes the range where the two differ widely. A band that no book reaches on a side has no figure, and the total and the imbalance need both sides.",
    "The imbalance is the bid depth minus the ask depth over their sum. The 48 largest markets by open interest are read every 5 minutes and every other market once an hour; a read older than two periods is marked stale, and a book that is empty, one-sided or crossed gives no spread and no depth.",
    "The order cost is the mean of a buy and a sell of the given size, in basis points of the mid, from the data provider's recorded books. It is read for a few markets only; a market without a cost has a dash, and a size or a column no market has a cost for is left out.",
    "The history is stored by our service, one row per market and hour, from the day the page went live: no source keeps the books of the past. A depth in the history is a lower bound where a book was aggregated.",
  ];
  if (!facts.history) parts.push("The history of the market was not available when this Report was written, so it has no chapter on it.");
  if (!facts.groups) parts.push("The groups were not available when this Report was written, so the depth sums are left out.");
  if (read === null) parts.push("No read time is known for the books.");
  return parts;
}
