import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotMarkets } from "@/services/spot";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { bookBpText, pairText, shareText } from "../../shared/labels";
import { breadthFacts } from "../breadth";
import { bridgedTotals, dayFacts, dayTotal, quoteTotals } from "../model";
import { pairsText } from "../panels/BreadthPanel";

export type SpotMarketsChapterId = "glance" | "days" | "breadth" | "brackets" | "pairs" | "books" | "quotes";
export type SpotMarketsChapter = ChapterText<SpotMarketsChapterId>;

/** The rows of the Report's table of pairs, and of its drawing. */
export const REPORT_PAIRS = 25;
export const FIGURE_PAIRS = 10;

export interface SpotMarketsReportModel {
  title: string;
  deck: string;
  chapters: SpotMarketsChapter[];
  method: string[];
}

/** The findings of the Report, written from the answer: a chapter exists only when its block was read and has something to say. */
export function buildSpotMarketsReport(data: SpotMarkets): SpotMarketsReportModel {
  const chapters: SpotMarketsChapter[] = [];
  const glance = data.glance.data;
  const days = data.days.data ? dayFacts(data.days.data, 7) : null;
  const brackets = data.brackets.data;
  const breadth = data.breadth?.data ?? null;
  const books = data.books.data;
  const pairs = data.pairs.data?.rows ?? [];

  if (glance) {
    chapters.push({
      id: "glance",
      part: "How much",
      subject: "Spot pairs at a glance",
      title: `Hyperliquid spot lists ${formatCount(glance.pairs.total)} pairs; ${formatCount(glance.pairs.traded)} traded ${formatUsdFigure(glance.volume24h)} in 24 hours and ${formatCount(glance.pairs.idle)} had no trade.`,
      text: [
        glance.largestPair ? `${pairText(glance.largestPair)} is the largest pair, with ${formatUsdFigure(glance.largestPair.volume24h)}.` : "",
        `${formatCount(glance.pairs.withPrice)} pairs have a price and ${formatCount(glance.pairs.withoutPrice)} have none.`,
      ]
        .filter(Boolean)
        .join(" "),
    });
  }

  if (days?.last) {
    const whose = days.complete ? "Spot pairs" : `The ${formatCount(data.days.data?.pairsRead ?? 0)} spot pairs held`;
    chapters.push({
      id: "days",
      part: glance ? undefined : "How much",
      subject: "Volume by pair",
      title: `${whose} traded ${formatUsdFigure(dayTotal(days.last))} on ${formatUtcDay(days.last.at)}, the last full day.`,
      text: `${days.lead ? `${days.lead.name} made ${shareText(days.lead.share)} of the volume ${days.complete ? "" : "of the pairs held "}over the last ${formatCount(days.points.length)} full days. ` : ""}The day in progress is not counted.`,
    });
  }

  const broad = breadth ? breadthFacts(breadth) : null;
  if (breadth && broad?.last) {
    const { last, halves, complete } = broad;
    const floor = formatUsdAxis(breadth.minVolumeUsd);
    const top = formatCount(breadth.topPairs);
    const atLeast = complete ? "" : "at least ";
    chapters.push({
      id: "breadth",
      part: glance || days?.last ? undefined : "How much",
      subject: "Breadth by day",
      title: halves
        ? `The median day of the last 30 had ${atLeast}${pairsText(halves.recent.pairsAbove)} pairs with ${floor} or more of volume, against ${atLeast}${pairsText(halves.before.pairsAbove)} in the 30 days before.`
        : `On ${formatUtcDay(last.at)}, ${atLeast}${formatCount(last.pairsAbove)} pairs traded ${floor} or more.`,
      text: `${
        halves
          ? `The ${top} largest pairs of a day made a median ${shareText(halves.recent.topShare)} of its volume over the last 30 days, against ${shareText(halves.before.topShare)} in the 30 before.`
          : `The ${top} largest pairs of that day made ${shareText(last.topShare)} of its volume.`
      }${complete ? "" : " Some pairs have no candle yet: the shares are of the pairs held."} Only the pairs listed today are held, so a pair delisted since is missing from the past days.`,
    });
  }

  if (brackets && brackets.halfPairs !== null) {
    const half = brackets.halfPairs;
    chapters.push({
      id: "brackets",
      part: "Where",
      subject: "Pairs by volume",
      title: `${half === 1 ? "One pair makes" : `The ${formatCount(half)} largest pairs make`} at least half of the volume of 24 hours.`,
      text: `${formatCount(brackets.pricedNoTrade)} pairs have a price and did not trade.`,
    });
  }

  const first = pairs.find((row) => row.volume24h !== null && row.volume24h > 0);
  const top = pairs.filter((row) => row.traded === true).slice(0, REPORT_PAIRS);
  if (first && first.volume24h !== null) {
    chapters.push({
      id: "pairs",
      part: brackets ? undefined : "Where",
      subject: "Largest pairs",
      title: `${pairText(first)} traded ${formatUsdFigure(first.volume24h)} in 24 hours${first.share === null ? "" : `, ${shareText(first.share)} of the spot volume`}.`,
      text: `The table gives the ${formatCount(top.length)} most traded pairs; the page lists every pair.`,
    });
  }

  if (books && books.summary.pairsRead > 0) {
    const { summary, rules } = books;
    chapters.push({
      id: "books",
      part: "What it costs",
      subject: "Book cost",
      title:
        summary.tight.share === null
          ? `${formatCount(summary.tight.pairs)} of the ${formatCount(summary.pairsRead)} books read have a spread under ${formatCount(rules.tightBp)} bp.`
          : `${shareText(summary.tight.share)} of the volume of the books read trades on a spread under ${formatCount(rules.tightBp)} bp.`,
      text: [
        summary.tightest && summary.widest
          ? `Spreads run from ${bookBpText(summary.tightest.spreadBp)} bp on ${pairText(summary.tightest)} to ${bookBpText(summary.widest.spreadBp)} bp on ${pairText(summary.widest)}.`
          : "",
        `The levels read cannot absorb an order of $${formatCount(rules.orderUsd)} on ${formatCount(summary.cannotAbsorb)} of ${formatCount(summary.pairsRead)} books.`,
      ]
        .filter(Boolean)
        .join(" "),
    });
  }

  if (pairs.length > 0) {
    const quotes = quoteTotals(pairs);
    const bridged = bridgedTotals(pairs);
    const main = quotes[0];
    chapters.push({
      id: "quotes",
      part: "What is quoted",
      subject: "Quote tokens and bridged assets",
      title: `${formatCount(main.pairs)} of ${formatCount(pairs.length)} pairs are quoted in ${main.token.name}.`,
      text: `${bridged.unknown > 0 ? "At least " : ""}${formatCount(bridged.pairs)} pairs trade a bridged asset, with ${formatUsdFigure(bridged.volume)} of volume in 24 hours.`,
    });
  }

  const large = glance && glance.volume24h > 0 && glance.large.pairs > 0 ? glance : null;
  const title = large
    ? `${formatCount(large.large.pairs)} of ${formatCount(large.pairs.total)} spot pairs carry ${shareText(large.large.volume24h / large.volume24h)} of the volume`
    : glance
      ? `Hyperliquid spot pairs traded ${formatUsdFigure(glance.volume24h)} in 24 hours`
      : "Hyperliquid spot pairs";

  return {
    title,
    deck: `${large ? `Those pairs traded ${formatUsdAxis(large.large.minVolumeUsd)} or more each in 24 hours. ` : ""}Which pairs carry the spot volume, how it moved by day, what it costs to trade the largest ones and what the pairs are quoted in.`,
    chapters,
    method: [
      "The figures are those of the reads the panels of the page carry: the sources below give their times. The page counts the spot pairs of Hyperliquid; the outcome markets and the perpetual markets are not in any count or sum.",
      "The volume of a pair is given in its quote token and converted to dollars at the price of that token against USDC. A day is a complete UTC day, and the volume of a pair on a day is the base volume of its daily candle times its close, an estimate. The past days hold only the pairs listed today: a pair delisted since is missing from them.",
      ...(books
        ? [
            `The books are those of the ${formatCount(books.rules.pairs)} most traded pairs, ${formatCount(books.rules.levels)} levels on a side. The spread is the distance from the best bid to the best ask and the depth is what rests on both sides within ${formatCount(books.rules.bandBp)} bp of the mid price. The cost is what an order of $${formatCount(books.rules.orderUsd)} pays over the mid price, fees not counted, on the worse of a buy and a sell.`,
          ]
        : []),
      "A token deployed by the deployer of a known bridge is a bridged asset. A figure that is not read is shown as a dash with its reason, never as 0.",
    ],
  };
}
