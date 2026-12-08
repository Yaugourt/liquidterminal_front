import { formatUtcClock } from "@/lib/formatters/dateFormatting";
import { formatCount, formatFundingYearPercent, formatPoints, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, FundingBasis, FundingFlips, FundingHeatGrid, PerpsFunding } from "@/services/perps";
import { marketText } from "../../shared/labels";
import type { ChapterText as SharedChapterText } from "../../shared/report-parts";
import { heatBalance, heatBasisWords, heatFigures, rowsWithoutData, type HeatBalance, type HeatFigures } from "../heat-model";
import {
  averageFigures,
  basisSummary,
  basisWords,
  bestPair,
  flipFigures,
  headWord,
  headlineFigures,
  paidFigures,
  paidRows,
  segmentExtremes,
  segmentRows,
  windowWords,
  type AverageFigures,
  type FlipFigures,
  type HeadlineFigures,
  type PaidFacts,
  type PaidFigures,
  type SegmentFacts,
} from "../model";

export type FundingChapterId = "who" | "typical" | "dollars" | "extremes" | "changed" | "averages" | "hours" | "segments" | "pairs";
export type ChapterText = SharedChapterText<FundingChapterId>;

/** Markets listed in the Report's table of the dollars. */
export const REPORT_PAID = 10;
/** Markets of each side of the Report's table of the extremes. */
export const REPORT_EXTREMES = 10;
/** Markets listed in the Report's table of the averages. */
export const REPORT_AVERAGES = 10;
/** Markets drawn in the Report's hour by hour figure (the largest ones that have a rate). */
export const REPORT_HEAT_ROWS = 15;
/** Pairs listed in the Report's table of the same asset. */
export const REPORT_PAIRS = 15;

/** Everything the Report draws, worked out from the answer once. A block that was not read gives `null`: its chapter is not written. */
export interface FundingReportFacts {
  headline: HeadlineFigures | null;
  paid: { figures: PaidFigures; rows: PaidFacts[] } | null;
  dex: SegmentFacts[] | null;
  category: SegmentFacts[] | null;
  flips: FlipFigures | null;
  averages: AverageFigures | null;
  /** The hour by hour grid over its whole window, with the read time of its block; `null` until that read is in (the Report then has no such chapter). */
  heat: { figures: HeatFigures; balance: HeatBalance; readAt: number | null } | null;
}

export interface FundingReportModel {
  title: string;
  deck: string;
  chapters: ChapterText[];
  method: string;
}

/** The figures of the Report, from the answer of the route. */
export function reportFacts(answer: PerpsFunding, heat: Block<FundingHeatGrid> | null): FundingReportFacts {
  const cuts = answer.cuts.data;
  const grid = heat?.data ? heatFigures(heat.data, 14) : null;
  return {
    headline: answer.headline.data ? headlineFigures(answer.headline.data, answer.headline.readAt) : null,
    paid: answer.paid.data ? { figures: paidFigures(answer.paid.data), rows: paidRows(answer.paid.data) } : null,
    dex: cuts ? segmentRows(cuts, "dex") : null,
    category: cuts ? segmentRows(cuts, "category") : null,
    flips: answer.flips.data ? flipFigures(answer.flips.data, "7d") : null,
    averages: answer.averages.data ? averageFigures(answer.averages.data) : null,
    // A grid with no market that has a rate says nothing: its chapter is not written.
    heat: grid && grid.withData > 0 ? { figures: grid, balance: heatBalance(grid), readAt: heat?.readAt ?? null } : null,
  };
}

const usd = (value: number | null) => formatUsdFigure(value);
const yr = (value: number | null) => formatFundingYearPercent(value);
const count = (value: number | null) => formatCount(value);
const share = (part: number | null, whole: number | null, decimals = 0) => formatShare(part, whole, { decimals });
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** The blocks the answer could not give, named for the method note. */
function missingBlocks(answer: PerpsFunding): string[] {
  const named: Array<[boolean, string]> = [
    [answer.headline.data === null, "the headline"],
    [answer.lists.data === null, "the highest and lowest rates"],
    [answer.paid.data === null, "the dollars a day"],
    [answer.pairs.data === null, "the same asset on several DEXs"],
    [answer.cuts.data === null, "the cuts by DEX and category"],
    [answer.flips.data === null, "the markets that changed side"],
    [answer.averages.data === null, "the averages over 24 hours to 30 days"],
  ];
  return named.filter(([missing]) => missing).map(([, name]) => name);
}

/** What the history's hourly rates are made of, for the method note and the sources. */
export function historyBasis(answer: PerpsFunding): FundingBasis | null {
  const flips: FundingFlips | null = answer.flips.data;
  return basisSummary([
    ...(flips ? [flips.windows["24h"].basis, flips.windows["7d"].basis] : []),
    ...(answer.averages.data ? [answer.averages.data.windows["24h"].basis, answer.averages.data.windows["7d"].basis, answer.averages.data.windows["30d"].basis] : []),
  ]);
}

function methodNote(answer: PerpsFunding, heat: FundingReportFacts["heat"]): string {
  const missing = missingBlocks(answer);
  const list = missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}` : (missing[0] ?? "");
  const basis = basisWords(historyBasis(answer));
  return (
    "Funding is the hourly rate that Hyperliquid reports for each market, paid every hour on the hour. A positive rate means longs pay shorts, a negative one shorts pay longs. The rate per year is the hourly rate times 24 times 365. " +
    "Averages and medians weight each market by its open interest at the mark price, and every tradable market counts. When removing the market that moves the average most flips its sign or moves it by more than half, the weighted median leads and the market is named. " +
    "The lists of highest and lowest rates, the segment extremes and the pairs above the floor only count markets with at least the open interest floor named under each table. " +
    "Paid per day is the hourly rate times the open interest at the mark times 24: what one side would pay the other in a day if the rates and positions stayed as they are. It is approximate, not a payment that was made, and not the cost of one trader; Hyperliquid settles on the oracle price, which differs from the mark. " +
    "Two listings are the same asset when their names are identical after the DEX prefix and their mark prices agree within the tolerance named in the table. " +
    "The averages and the sign changes come from our own hourly table of rates and cover only the markets it reaches; a figure needs at least 80% of the hours of its window and is left empty below that, never shown as zero." +
    (basis ? ` The hourly rates behind them are: ${basis.charAt(0).toLowerCase()}${basis.slice(1)}.` : "") +
    (heat ? ` The hour by hour grid shows the hourly rate of the ${count(heat.figures.rows.length)} markets with the most open interest, one cell per market and hour, over 14 days to the last closed hour (${heatBasisWords(heat.figures.basis)?.toLowerCase() ?? "hourly rates"}); an hour with no rate is left empty and a market with no rate at all is not counted.` : "") +
    (list ? ` For this reading the answer does not give ${list}, so this Report does not describe them.` : "") +
    " A figure that could not be read is left empty, never written as zero."
  );
}

/**
 * The words of the Report, worked out from the answer at each read: the finding of each chapter, its prose and
 * the strongest finding as the title. A chapter whose block is missing is not written: the Report never states
 * a figure it did not read. The chapters are numbered from 1 by the sheet.
 */
export function buildFundingReport(answer: PerpsFunding, facts: FundingReportFacts): FundingReportModel {
  const { headline, paid, flips, averages, heat } = facts;
  const chapters: ChapterText[] = [];

  if (headline && headline.markets > 0) {
    const total = headline.longsPay + headline.shortsPay + headline.atZero;
    chapters.push({
      id: "who",
      subject: "Who pays",
      part: "How much",
      title: `Longs pay on ${count(headline.longsPay)} of ${count(headline.markets)} perpetual markets, shorts on ${count(headline.shortsPay)}${headline.atZero > 0 ? `, and ${count(headline.atZero)} ${plural(headline.atZero, "sits", "sit")} at zero` : ""}.`,
      text: `Longs pay on ${share(headline.longsPay, total)} of the markets that have a rate. Funding is paid every hour; the next payment is at ${formatUtcClock(headline.nextPaymentAt)} UTC.${headline.skipped > 0 ? ` ${count(headline.skipped)} ${plural(headline.skipped, "market has", "markets have")} no rate and ${plural(headline.skipped, "is", "are")} left out.` : ""}`,
    });
    const without = headline.influencer;
    chapters.push({
      id: "typical",
      subject: "The typical rate",
      title: `Weighted by open interest, the ${headWord(headline.headKind).toLowerCase()} funding rate is ${yr(headline.head)} a year${headline.headKind === "med" && without ? `; the average, ${yr(headline.other)}, is turned by ${marketText(without.id)} and is ${yr(without.without)} without it` : ""}.`,
      text:
        (headline.native?.value != null ? `Native markets: ${headWord(headline.headKind).toLowerCase()} ${yr(headline.native.value)}${headline.hip3?.value != null ? `. HIP-3 markets: ${yr(headline.hip3.value)}` : ""}. ` : "") +
        (headline.headKind === "med" && headline.effectPts !== null ? `Removing that market moves the average by ${formatPoints(headline.effectPts, { signed: true })} points, so the median leads. ` : "") +
        "Every tradable market counts, each by its open interest.",
    });
  }

  if (paid && paid.figures.totalUsd !== null && paid.figures.totalUsd > 0) {
    const f = paid.figures;
    chapters.push({
      id: "dollars",
      subject: "Dollars",
      title: `At these rates funding moves about ${usd(f.totalUsd)} a day: longs pay ${usd(f.longsPayUsd)} and shorts pay ${usd(f.shortsPayUsd)}${f.topShare !== null ? `; ten markets carry ${share(f.topShare, 1)} of it` : ""}.`,
      text: `Paid per day is the hourly rate times the open interest at the mark price times 24. It is what one side pays the other in a day if the rates and positions stayed as they are. It is not a payment that was made, and not the cost of one trader.${f.largest ? ` The market that moves the most is ${marketText(f.largest.id)}, about ${usd(f.largest.usd)}, paid by ${f.largest.payer}.` : ""}`,
    });
  }

  const lists = answer.lists.data;
  const top = lists?.highest[0];
  const bottom = lists?.lowest[0];
  if (lists && top && bottom) {
    chapters.push({
      id: "extremes",
      subject: "The extremes",
      part: "What moves",
      title: `Among the ${count(lists.eligible)} markets with ${formatUsdAxis(lists.floorUsd)} of open interest, longs pay the most on ${marketText(top.id)} (${yr(top.fundingYr)}) and shorts pay the most on ${marketText(bottom.id)} (${yr(bottom.fundingYr)}).`,
      text: `The ${count(lists.highest.length)} highest and the ${count(lists.lowest.length)} lowest rates among markets at or above the floor. Below that floor, the rates of markets with almost no position swing far and say little.`,
    });
  }

  if (flips && flips.qualified > 0) {
    chapters.push({
      id: "changed",
      subject: "Changed side",
      title: `Over ${windowWords("7d")}, ${count(flips.count)} of ${count(flips.qualified)} markets with a history changed side.`,
      text: `A market changed side when the rate of its first hour with a value in the window and the rate of its last hour have opposite signs. Only the markets the hourly table reaches can be told.`,
    });
  }

  if (averages && averages.rows.length > 0) {
    const lead = averages.rows[0];
    // The longest window that has a figure for the market, 7 days first: the one a trader reads as "the week".
    const span = (["7d", "24h", "30d"] as const).find((window) => lead.cells[window].avgYr !== null) ?? "7d";
    chapters.push({
      id: "averages",
      subject: "Averages",
      title: `${marketText(lead.id)}, the market with the most open interest that has a history, averaged ${yr(lead.cells[span].avgYr)} a year over ${windowWords(span)}.`,
      text: `The average of the hourly rates over 24 hours, 7 days and 30 days, for the ${count(averages.rows.length)} of ${count(averages.markets)} markets the history reaches, the largest open interest first. An average needs at least 80% of the hours of its window; below that it is left empty.`,
    });
  }

  if (heat && heat.balance.hours > 0) {
    const { balance, figures } = heat;
    const missing = rowsWithoutData(figures);
    chapters.push({
      id: "hours",
      subject: "Hour by hour",
      title: `Over 14 days, longs paid in ${share(balance.longsPaid, balance.hours)} of the market hours among the ${count(balance.markets)} largest markets with a history, and shorts in ${share(balance.shortsPaid, balance.hours)}.`,
      text: `One cell is one market and one hour of its funding rate; ${count(balance.hours)} hours across ${count(balance.markets)} markets are counted. An hour with no rate is not counted${balance.atZero > 0 ? `, and ${count(balance.atZero)} ${plural(balance.atZero, "hour sits", "hours sit")} at exactly zero` : ""}.${missing > 0 ? ` ${count(missing)} of the ${count(figures.rows.length)} largest markets have no rate in the window yet and are left out.` : ""}`,
    });
  }

  const extremes = facts.dex ? segmentExtremes(facts.dex, answer.headline.data?.floorUsd ?? null) : null;
  if (extremes && extremes.highest.median !== null && extremes.lowest.median !== null) {
    const categories = facts.category ? segmentExtremes(facts.category, answer.headline.data?.floorUsd ?? null) : null;
    chapters.push({
      id: "segments",
      subject: "By segment",
      part: "Where",
      title: `${extremes.highest.label} has the highest median funding among the DEXs, ${yr(extremes.highest.median)} a year; ${extremes.lowest.label} the lowest, ${yr(extremes.lowest.median)}.`,
      text:
        `The median is weighted by open interest and counted among the DEXs with at least ${formatUsdAxis(answer.headline.data?.floorUsd ?? 0)} of open interest.` +
        (categories?.highest.median != null && categories.lowest.median != null ? ` By category, ${categories.highest.label} is the highest, ${yr(categories.highest.median)}, and ${categories.lowest.label} the lowest, ${yr(categories.lowest.median)}.` : ""),
    });
  }

  const pairs = answer.pairs.data;
  const best = pairs ? bestPair(pairs.rows) : null;
  if (pairs && pairs.rows.length > 0) {
    chapters.push({
      id: "pairs",
      subject: "The same asset",
      part: segmentsWritten(chapters) ? undefined : "Where",
      title: best
        ? `${count(pairs.tickers)} ${plural(pairs.tickers, "asset is", "assets are")} listed on two DEXs or more; ${best.ticker}, the pair with the most open interest on its thinner side, pays ${yr(best.high.fundingYr)} on ${marketText(best.high.id)} and ${yr(best.low.fundingYr)} on ${marketText(best.low.id)}.`
        : `${count(pairs.tickers)} ${plural(pairs.tickers, "asset is", "assets are")} listed on two DEXs or more, none with both sides at the open interest floor.`,
      text: `Only identical names after the DEX prefix are matched, and their mark prices must agree.${pairs.rejected.length > 0 ? ` ${count(pairs.rejected.length)} ${plural(pairs.rejected.length, "name is", "names are")} left out because the prices differ too much to be one asset.` : ""} ${count(pairs.aboveFloor)} of the ${count(pairs.tickers)} have both sides at ${formatUsdAxis(pairs.floorUsd)} of open interest or more.`,
    });
  }

  const title =
    headline && headline.markets > 0
      ? `Longs pay on ${count(headline.longsPay)} of ${count(headline.markets)} perpetual markets, and the typical rate is ${yr(headline.head)} a year`
      : paid && paid.figures.totalUsd !== null
        ? `Funding moves about ${usd(paid.figures.totalUsd)} a day on Hyperliquid`
        : "Perpetual funding on Hyperliquid";
  const deck = "What it costs or pays to hold a perpetual position on Hyperliquid, market by market: the rate, who pays, the dollars involved and what is unusual.";
  return { title, deck, chapters, method: methodNote(answer, heat) };
}

/** True once the chapter that opens the "Where" part has been written. */
const segmentsWritten = (chapters: readonly ChapterText[]) => chapters.some((chapter) => chapter.id === "segments");
