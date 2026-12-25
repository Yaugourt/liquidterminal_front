import { formatReadTime, formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatMultiple, formatPct, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsLiquidations } from "@/services/perps";
import { marketText } from "../../shared/labels";
import type { ChapterText as SharedChapterText } from "../../shared/report-parts";
import {
  cascades,
  largestTotals,
  marketRows,
  marketTotals,
  periodWords,
  qualityFacts,
  ribbonFigures,
  scopeClause,
  sizes,
  stepWords,
  timeline,
  type Cascades,
  type LargestTotals,
  type MarketFacts,
  type MarketTotals,
  type QualityFacts,
  type RibbonFigures,
  type Sizes,
  type Timeline,
} from "../model";

export type LiquidationsChapterId = "totals" | "timeline" | "markets" | "sizes" | "largest" | "cascades";
export type ChapterText = SharedChapterText<LiquidationsChapterId>;

/** Events of this size or more are "large" in the finding about sizes (the classes' bounds come from the answer). */
const LARGE_EVENT_USD = 10_000;
/** Markets listed in the Report's table. */
export const REPORT_MARKETS = 15;
/** Events listed in the Report's table of the largest. */
export const REPORT_LARGEST = 10;
/** Minutes listed in the Report's table of the busiest minutes. */
export const REPORT_MINUTES = 10;
/** Markets of the first figure. */
export const REPORT_FIGURE_MARKETS = 8;

/** Everything the Report draws, worked out from the answer once. A block that was not read gives `null`: its chapter is not written. */
export interface LiquidationsReportFacts {
  ribbon: RibbonFigures | null;
  timeline: Timeline | null;
  markets: { rows: MarketFacts[]; totals: MarketTotals } | null;
  sizes: Sizes | null;
  largest: LargestTotals | null;
  cascades: Cascades | null;
  quality: QualityFacts | null;
}

export interface LiquidationsReportModel {
  title: string;
  deck: string;
  chapters: ChapterText[];
  method: string;
}

/** The figures of the Report, from the answer of the route. */
export function reportFacts(answer: PerpsLiquidations): LiquidationsReportFacts {
  const rows = answer.byMarket.data ? marketRows(answer.byMarket.data) : null;
  return {
    ribbon: ribbonFigures(answer),
    timeline: answer.chart.data ? timeline(answer.chart.data) : null,
    markets: rows ? { rows, totals: marketTotals(rows) } : null,
    sizes: answer.classes.data ? sizes(answer.classes.data) : null,
    largest: answer.top.data ? largestTotals(answer.top.data, answer.totals.data?.volumeUsd ?? null) : null,
    cascades: answer.cascades.data ? cascades(answer.cascades.data) : null,
    quality: answer.quality.data ? qualityFacts(answer.quality.data, answer.quality.reasons) : null,
  };
}

const usd = (value: number | null) => formatUsdFigure(value);
const count = (value: number | null) => formatCount(value);
const share = (part: number | null, whole: number | null, decimals = 0) => formatShare(part, whole, { decimals });
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const timeUtc = (ms: number) => `${formatUtcDay(ms)} ${formatUtcClock(ms)} UTC`;

/** "minute", "30-minute period", "hour", "4-hour period": one bar of the timeline, as a noun. */
function stepNoun(minutes: number): string {
  if (minutes === 1) return "minute";
  if (minutes === 60) return "hour";
  return minutes < 60 ? `${minutes}-minute period` : `${minutes / 60}-hour period`;
}

/** The blocks the answer could not give, named for the method note. */
function missingBlocks(answer: PerpsLiquidations): string[] {
  const named: Array<[boolean, string]> = [
    [answer.byMarket.data === null, "the market table"],
    [answer.classes.data === null, "the size classes"],
    [answer.top.data === null, "the largest liquidations"],
    [answer.cascades.data === null, "the busiest minutes"],
    [answer.chart.data === null, "the timeline"],
    [answer.sides.data === null, "the split between longs and shorts"],
  ];
  return named.filter(([missing]) => missing).map(([, name]) => name);
}

function methodNote(answer: PerpsLiquidations, facts: LiquidationsReportFacts): string {
  const quality = facts.quality;
  const missing = missingBlocks(answer);
  const list = missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}` : (missing[0] ?? "");
  return (
    "Every figure counts the table of liquidations kept by Liquid Terminal. An event is one wallet liquidated in one transaction, counted once. " +
    "A long that is liquidated is a forced sale and a short a forced purchase. Events without a side, such as spot backstop liquidations, are in the totals and shown on their own line, never split between longs and shorts. " +
    "The window runs from its start to the moment the figures were computed; the first bar of the timeline is cut by the start and the last is still running, so neither is ranked or counted in the median. " +
    "A market is HIP-3 when its name carries a DEX prefix. The amount over open interest divides the liquidated amount by the market's open interest at the last market read, and shows a dash for a market with none. " +
    "A minute of the busiest-minutes list is a fixed UTC minute of the stored events, not the sliding 60 seconds of the alerts. " +
    (quality?.futureRows ? `${count(quality.futureRows.count)} ${plural(quality.futureRows.count, "row", "rows")} dated after the end of the window (${usd(quality.futureRows.usd)}) ${plural(quality.futureRows.count, "is", "are")} left out of every figure. ` : "") +
    (quality?.lastEventAt != null ? `The latest event of the table is dated ${formatReadTime(quality.lastEventAt, "stamp")}${quality.late ? "; the feed is late, so the most recent minutes may be missing" : ""}. ` : "") +
    (answer.totals.status === "partial" ? "The number of markets with an event is not available for this window. " : "") +
    (list ? `For this window the answer does not give ${list}, so this Report does not describe them. ` : "") +
    "A figure that could not be read shows a dash with its reason, never a zero."
  );
}

/**
 * The words of the Report, worked out from the answer at each read: the finding of each chapter, its prose and
 * the strongest finding as the title. A chapter whose block is missing (the market table, the size classes, the
 * busiest minutes) is not written: the Report never states a figure it did not read. The chapters are numbered
 * from 1 by the sheet.
 */
export function buildLiquidationsReport(answer: PerpsLiquidations, facts: LiquidationsReportFacts): LiquidationsReportModel {
  const words = periodWords(answer.period);
  const clause = scopeClause(answer.scope);
  const where = clause ? `${clause} ` : "";
  const { ribbon, timeline: tl, markets, sizes: sz, largest, cascades: cc } = facts;
  const chapters: ChapterText[] = [];

  if (ribbon && ribbon.events > 0) {
    const sidePart = ribbon.long && ribbon.short ? `: ${usd(ribbon.long.usd)} on longs (${share(ribbon.long.usd, ribbon.volumeUsd)}) and ${usd(ribbon.short.usd)} on shorts (${share(ribbon.short.usd, ribbon.volumeUsd)})` : "";
    const noSide = ribbon.noSide && ribbon.noSide.count > 0 ? `; ${count(ribbon.noSide.count)} ${plural(ribbon.noSide.count, "event", "events")}, ${usd(ribbon.noSide.usd)}, ${plural(ribbon.noSide.count, "carries", "carry")} no side` : "";
    const averages = [ribbon.avgUsd !== null ? `The average event is ${usd(ribbon.avgUsd)}` : "", ribbon.long?.avgUsd != null ? `the average long ${usd(ribbon.long.avgUsd)}` : "", ribbon.short?.avgUsd != null ? `the average short ${usd(ribbon.short.avgUsd)}` : ""].filter((part) => part !== "");
    chapters.push({
      id: "totals",
      subject: "Totals",
      part: "How much",
      title: `${usd(ribbon.volumeUsd)} was liquidated ${where}in ${words} across ${count(ribbon.events)} ${plural(ribbon.events, "event", "events")}${sidePart}${noSide}.`,
      text:
        (averages.length > 0 ? `${averages.join("; ")}. ` : "") +
        (ribbon.largestUsd !== null ? `The largest liquidation is ${usd(ribbon.largestUsd)}${ribbon.largestEvent ? ` on ${marketText(ribbon.largestEvent.market)}` : ""}, ${share(ribbon.largestUsd, ribbon.volumeUsd, 1)} of the window.` : ""),
    });
  }

  const busiest = tl?.busiest[0];
  if (tl && busiest) {
    const step = stepWords(tl.stepMinutes);
    chapters.push({
      id: "timeline",
      subject: "The timeline",
      part: "What moves",
      title: `The busiest period of ${step}, starting ${timeUtc(busiest.t)}, liquidated ${usd(busiest.drawnUsd)}${tl.medianUsd ? `, ${formatMultiple(busiest.drawnUsd, tl.medianUsd)} the median period of ${usd(tl.medianUsd)}` : ""}.`,
      text:
        `Of that, ${usd(busiest.longUsd)} was longs and ${usd(busiest.shortUsd)} shorts. ` +
        `The ${count(tl.busiest.length)} busiest of the ${count(tl.complete.length)} complete periods of ${step} are listed with their multiple of the median. The first bar is cut by the start of the window and the last one is still running, so they are not ranked.`,
    });
  }

  const lead = markets?.totals.lead;
  if (markets && lead) {
    const { totals } = markets;
    const mostOi = markets.rows.reduce<MarketFacts | null>((best, row) => (row.liqToOi !== null && (best === null || best.liqToOi === null || row.liqToOi > best.liqToOi) ? row : best), null);
    chapters.push({
      id: "markets",
      subject: "Markets",
      part: "Where",
      title: `${marketText(lead.market)} took ${usd(lead.usd)}, ${share(lead.share, 1, 1)} of the window; ${count(totals.markets)} ${plural(totals.markets, "market", "markets")} had a liquidation.`,
      text:
        (totals.hip3 > 0 ? `HIP-3 markets took ${usd(totals.hip3Usd)}${totals.hip3Share !== null ? `, ${share(totals.hip3Share, 1, 1)} of the window` : ""}, across ${count(totals.hip3)} ${plural(totals.hip3, "market", "markets")}. ` : "") +
        (mostOi?.liqToOi != null ? `Against its open interest, ${marketText(mostOi.market)} was hit hardest: ${formatPct(mostOi.liqToOi, { decimals: 2 })} of it was liquidated.` : ""),
    });
  }

  if (sz && sz.events > 0 && sz.mostEvents && sz.mostUsd) {
    const large = sz.rows.filter((row) => row.fromUsd >= LARGE_EVENT_USD);
    const largeEvents = large.reduce((sum, row) => sum + row.events, 0);
    const largeUsd = large.reduce((sum, row) => sum + row.usd, 0);
    chapters.push({
      id: "sizes",
      subject: "Sizes",
      title:
        large.length > 0
          ? `Events of ${formatUsdAxis(LARGE_EVENT_USD)} or more are ${share(largeEvents, sz.events, 1)} of the events but ${share(largeUsd, sz.usd, 1)} of the amount.`
          : `${sz.mostEvents.label} events are the most common, ${share(sz.mostEvents.events, sz.events, 1)} of the events.`,
      text: `The most common size is ${sz.mostEvents.label.toLowerCase()}, ${share(sz.mostEvents.events, sz.events, 1)} of the events; the most dollars come from ${sz.mostUsd.label.toLowerCase()}, ${share(sz.mostUsd.usd, sz.usd, 1)} of the amount. The largest single event is ${usd(sz.largestUsd)}. Sizes are counted over every event of the window.`,
    });
  }

  const first = largest?.rows[0];
  if (largest && first) {
    chapters.push({
      id: "largest",
      subject: "The largest",
      part: "What risk",
      title: `The largest liquidation of ${words} is ${usd(first.usd)} on ${marketText(first.market)}${largest.shareOfWindow !== null ? `; the ${count(largest.rows.length)} largest hold ${share(largest.shareOfWindow, 1, 1)} of the window` : ""}.`,
      text: `Of the ${count(largest.rows.length)} largest events, ${count(largest.longs)} are longs liquidated and ${count(largest.shorts)} shorts liquidated${largest.noSide > 0 ? `, and ${count(largest.noSide)} carry no side` : ""}. The list is ranked by our own table; vs mark is the fill price over the mark price.`,
    });
  }

  const minute = cc?.rows[0];
  if (cc && minute) {
    chapters.push({
      id: "cascades",
      subject: "Busiest minutes",
      part: largest && first ? undefined : "What risk",
      title: `${count(cc.rows.length)} ${plural(cc.rows.length, "minute", "minutes")} of ${words} liquidated ${formatUsdAxis(cc.floorUsd)} or more; the busiest, ${timeUtc(minute.startMs)}, took ${usd(minute.usd)} in ${count(minute.count)} events${minute.topMarket ? `, led by ${marketText(minute.topMarket)}` : ""}.`,
      text: `Together the listed minutes hold ${usd(cc.usd)} in ${count(cc.events)} events. A minute here is a fixed UTC minute of the stored events, not the sliding 60 seconds of the alerts.`,
    });
  }

  const title = ribbon && ribbon.events > 0 ? `${usd(ribbon.volumeUsd)} liquidated ${where}in ${words}${busiest ? `, ${usd(busiest.drawnUsd)} of it in one ${tl ? stepNoun(tl.stepMinutes) : "period"}` : ""}` : `Nothing was liquidated ${where}in ${words}`;
  const deck = `Liquidations on Hyperliquid over ${words}${clause ? `, ${clause}` : ""}: how much was forced out, when, on which markets, at what size, and the largest events.`;
  return { title, deck, chapters, method: methodNote(answer, facts) };
}
