import { formatCount, formatPct, formatRatio, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiHistoryHours, OiScope, OiSplitWindow, PerpsOi, PerpsOiHistory } from "@/services/perps";
import { marketText } from "../../shared/labels";
import type { ChapterText as SharedChapterText } from "../../shared/report-parts";
import {
  capFigures,
  categoryFigures,
  concentrationFigures,
  dexFigures,
  historyFigures,
  marketCoverage,
  moverFigures,
  oldestRead,
  pressureRows,
  ribbonCount,
  ribbonFigures,
  scopeWords,
  windowWords,
  type CapFigures,
  type CategoryFigures,
  type ConcentrationFigures,
  type DexFigures,
  type HistoryFigures,
  type MarketCoverage,
  type MoverFigures,
  type PressureFacts,
  type RibbonFigures,
} from "../model";

export type OiChapterId = "total" | "concentration" | "largest" | "history" | "split" | "movers" | "where" | "caps";
export type ChapterText = SharedChapterText<OiChapterId>;

/** Markets listed in the Report's table of the largest markets. */
export const REPORT_LARGEST = 25;
/** Markets of each side of the Report's table of the moves. */
export const REPORT_MOVERS = 10;

/** What the history chapter says about its series: the perimeter and window it was read for. */
export interface ReportHistory {
  scope: OiScope;
  hours: OiHistoryHours;
  figures: HistoryFigures;
  coverage: MarketCoverage | null;
  readAt: number | null;
}

/** Everything the Report draws, worked out from the answers once. A block that was not read gives `null`: its chapter is not written. */
export interface OiReportFacts {
  ribbon: RibbonFigures | null;
  concentration: ConcentrationFigures | null;
  dex: DexFigures | null;
  category: CategoryFigures | null;
  caps: CapFigures | null;
  pressure: PressureFacts[] | null;
  movers: MoverFigures | null;
  /** The 24 hour split; null without it or with no market to compare. */
  split: OiSplitWindow | null;
  history: ReportHistory | null;
}

export interface OiReportModel {
  title: string;
  deck: string;
  chapters: ChapterText[];
  method: string;
}

/** The figures of the Report, from the answer of the route and the group history already on screen. */
export function reportFacts(answer: PerpsOi, history: PerpsOiHistory | null): OiReportFacts {
  const series = history?.series.data ?? null;
  const scope = history?.scope ?? "all";
  const figures = series ? historyFigures(series, "oi") : null;
  const day = answer.split?.data?.["24h"] ?? null;
  return {
    ribbon: answer.ribbon.data ? ribbonFigures(answer.ribbon.data) : null,
    concentration: answer.concentration.data ? concentrationFigures(answer.concentration.data) : null,
    dex: answer.byDex.data ? dexFigures(answer.byDex.data) : null,
    category: answer.byCategory.data ? categoryFigures(answer.byCategory.data) : null,
    caps: answer.atCap.data ? capFigures(answer.atCap.data) : null,
    pressure: answer.atCap.data ? pressureRows(answer.atCap.data.pressure) : null,
    movers: answer.movers.data ? moverFigures(answer.movers.data) : null,
    split: day && day.compared > 0 ? day : null,
    // A series with no figure in the window says nothing: its chapter is not written.
    history: history && series && figures && figures.last !== null ? { scope, hours: history.hours, figures, coverage: marketCoverage(series.markets, series.oiUsd, ribbonCount(answer.ribbon.data, scope)), readAt: history.series.readAt } : null,
  };
}

const usd = (value: number | null) => formatUsdFigure(value);
const count = (value: number | null) => formatCount(value);
const share = (value: number | null, decimals = 0) => formatShare(value, 1, { decimals });
const signed = (value: number | null) => formatPct(value, { signed: true, decimals: 1 });
const signedUsd = (value: number) => formatUsdFigure(value, { signed: true });

/** How many markets a history series sums, for a sentence: `40 of 365 markets`, or `all 365 markets` when it sums every one. */
export function historyMarketsWords(history: ReportHistory): string {
  const { coverage } = history;
  if (coverage === null) return "the markets that have a history";
  if (coverage.complete) return `all ${count(coverage.last)} markets`;
  return coverage.of === null ? `${count(coverage.last)} markets` : `${count(coverage.last)} of ${count(coverage.of)} markets`;
}

/** The chapters of the Report, in the order of the screen: how much, where, what moves, what risk. A chapter whose block was not read is not written. */
export function buildOiReport(answer: PerpsOi, facts: OiReportFacts): OiReportModel {
  const chapters: ChapterText[] = [];
  const { ribbon, concentration, dex, category, caps, movers, split, history } = facts;

  if (ribbon && ribbon.all.oiUsd !== null) {
    const { all, native, hip3 } = ribbon;
    chapters.push({
      id: "total",
      subject: "Total",
      part: "How much",
      title: `Open interest on Hyperliquid stands at ${usd(all.oiUsd)}${native && hip3 ? `: ${usd(native.oiUsd)} on ${count(native.markets)} native markets (${share(native.share)}) and ${usd(hip3.oiUsd)} on ${count(hip3.markets)} HIP-3 markets.` : "."}`,
      text:
        `Open interest is the size of the open positions at the mark price, each position counted once. ${all.markets !== null && all.withOi !== null ? `${count(all.withOi)} of ${count(all.markets)} tradable markets have an open interest figure.` : ""} ` +
        `Volume over open interest is ${formatRatio(all.volumeOverOi)} for all markets${native && hip3 ? `, ${formatRatio(native.volumeOverOi)} for native markets and ${formatRatio(hip3.volumeOverOi)} for HIP-3 markets` : ""}.` +
        (ribbon.change ? ` Over the ${count(ribbon.change.markets)} markets with an hourly history, open interest moved ${signed(ribbon.change.day)} in 24 hours and ${signed(ribbon.change.week)} in 7 days; that is not the change of the whole market.` : ""),
    });
  }

  if (concentration && concentration.largest) {
    const { largest, ten, halfOfTotal } = concentration;
    chapters.push({
      id: "concentration",
      subject: "Concentration",
      title: `${marketText(largest.id)} holds ${usd(largest.oiUsd)}, ${share(largest.share)} of the total${ten ? `; the ten largest markets hold ${share(ten.share)}` : ""}${halfOfTotal !== null ? `, and ${count(halfOfTotal)} ${halfOfTotal === 1 ? "market holds" : "markets hold"} half` : ""}.`,
      text: `${concentration.next ? `The next market is ${marketText(concentration.next.id)}, ${usd(concentration.next.oiUsd)}. ` : ""}The median market holds ${usd(concentration.median)}. Every one of the ${count(concentration.markets)} markets with an open interest is counted, however small.`,
    });
  }

  const rows = answer.markets.data?.rows ?? [];
  if (rows.length > 0) {
    const lead = rows[0];
    chapters.push({
      id: "largest",
      subject: "The largest markets",
      title: `${marketText(lead.id)} leads the ${count(Math.min(REPORT_LARGEST, rows.length))} largest markets, ${usd(lead.oiUsd)}, ${share(lead.share, 1)} of the total.`,
      text: "The table lists the largest markets by open interest with their volume, the turnover and the share of their cap in use, where they have one.",
    });
  }

  if (history) {
    const { figures } = history;
    const markets = historyMarketsWords(history);
    chapters.push({
      id: "history",
      subject: "History",
      part: "What moves",
      title: `Open interest of ${history.scope === "all" ? markets : `${scopeWords(history.scope)} (${markets})`} ${figures.change === null ? "stands at" : `moved ${signed(figures.change)} over ${windowWords(history.hours)} to`} ${usd(figures.last?.value ?? null)}.`,
      text:
        `The line sums the markets the hourly table has a row for each hour: ${markets}${history.coverage && !history.coverage.complete ? `, not every market with an open interest, so its last point is not the total of ${usd(ribbon?.all.oiUsd ?? null)}` : ""}. ` +
        `The highest hour was ${usd(figures.highest?.value ?? null)} and the lowest ${usd(figures.lowest?.value ?? null)}. ${figures.missingHours > 0 ? `${count(figures.missingHours)} hours of the window have no row and are left as holes.` : ""}`.trim(),
    });
  }

  if (split) {
    chapters.push({
      id: "split",
      subject: "Positions or price",
      part: history ? undefined : "What moves",
      title: `Over 24 hours the open interest of ${count(split.compared)} markets moved ${signedUsd(split.positionsUsd + split.priceUsd)}: ${signedUsd(split.positionsUsd)} from positions and ${signedUsd(split.priceUsd)} from price.`,
      text: `Positions is the change in open units at the mark price now; price is the units open 24 hours ago times the change of the mark price. The two add up to the change in dollars. ${split.leftOut > 0 ? `${count(split.leftOut)} markets without units and a price at both ends are left out.` : ""}`.trim(),
    });
  }

  if (movers && (movers.up.length > 0 || movers.down.length > 0)) {
    const up = movers.up[0];
    const down = movers.down[0];
    chapters.push({
      id: "movers",
      subject: "Moves",
      part: history || split ? undefined : "What moves",
      title: `Over 24 hours open interest rose most on ${up ? `${marketText(up.id)}, ${signed(up.change)}` : "no market"} and fell most on ${down ? `${marketText(down.id)}, ${signed(down.change)}` : "no market"}.`,
      text: `${count(movers.eligible)} markets with at least ${formatUsdAxis(movers.floorUsd)} of open interest at both ends were compared. Only markets the hourly table has a row for can be in the list.`,
    });
  }

  if (dex && dex.largest) {
    const lead = category?.outside.largest ?? null;
    chapters.push({
      id: "where",
      subject: "Where",
      part: "Where",
      title: `${dex.largest.dex} holds ${share(dex.largest.share)} of the HIP-3 open interest${category?.outside.oiUsd != null ? `; ${usd(category.outside.oiUsd)}, ${share(category.outside.share)}, sits outside crypto` : ""}.`,
      text: `${dex.active !== null ? `${count(dex.active)} HIP-3 DEXs have a tradable market${dex.halted ? `, ${count(dex.halted)} more are halted` : ""}. ` : ""}${lead ? `Outside crypto, ${lead.label} is the largest category with ${usd(lead.oiUsd)}.` : ""}`.trim(),
    });
  }

  if (caps && (caps.counts.total > 0 || caps.rows.length > 0)) {
    const { counts, closest } = caps;
    chapters.push({
      id: "caps",
      subject: "Caps",
      part: "What risk",
      title: `${counts.complete ? "" : "At least "}${count(counts.total)} tradable ${counts.total === 1 ? "market sits" : "markets sit"} at ${counts.total === 1 ? "its" : "their"} open interest cap${closest ? `; the HIP-3 market closest to its cap is ${marketText(closest.id)}, at ${formatShare(closest.capUsedPct, 100)}` : ""}.`,
      text: `${count(counts.hip3)} of them are HIP-3 markets and ${count(counts.native)} native. Hyperliquid publishes no cap in dollars for a native market, only the list of those at their cap. Among the ${count(counts.withCap)} HIP-3 markets that have a cap, ${count(counts.aboveHalf)} use half of it or more.`,
    });
  }

  const ribbonTitle = ribbon && ribbon.all.oiUsd !== null;
  const title =
    ribbonTitle && concentration?.ten
      ? `${usd(ribbon.all.oiUsd)} of open interest, and ${share(concentration.ten.share)} of it sits in ten markets`
      : ribbonTitle
        ? `${usd(ribbon.all.oiUsd)} of open interest on Hyperliquid perpetuals`
        : "Open interest on Hyperliquid perpetuals";
  const deck = "Where the open positions of Hyperliquid perpetuals are, how concentrated they are, how close markets and DEXs are to their caps, and what the history shows.";
  return { title, deck, chapters, method: methodNote(answer, facts) };
}

function methodNote(answer: PerpsOi, facts: OiReportFacts): string {
  const parts = [
    "Open interest is the size reported by Hyperliquid for each market times its mark price, for native and HIP-3 markets alike. Every table comes from one read, so the shares and the totals count the same markets. Volume over open interest is the 24 hour volume over the open interest; for a group it is the sum of the volumes over the sum of the open interest, never an average of the ratios.",
    "Cap used is the open interest over the cap in dollars of a HIP-3 market; Hyperliquid publishes no such cap for a native market, which is only marked when it sits at its cap.",
    "The changes, the moves and the history line come from our hourly table, which holds the largest markets only: every one of them says how many markets it covers, and a market with no history shows a dash, never a zero. The history line sums the markets that have a row for each hour and is not rescaled to the total.",
  ];
  if (answer.limits.data === null) parts.push("The open interest cap of each DEX is not read yet, so this Report has no chapter on it.");
  if (facts.history === null) parts.push("The hourly history is not available yet, so this Report has no chapter on the history of open interest.");
  if (facts.movers === null) parts.push("The moves over 24 hours need that history too, so they are left out.");
  return parts.join(" ");
}

export { oldestRead };
