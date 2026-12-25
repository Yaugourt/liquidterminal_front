import { formatCount, formatPct, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow, MarketsResponse } from "@/services/perps";
import { categoryLabel, marketText } from "../../shared/labels";
import type { ChapterText as SharedChapterText } from "../../shared/report-parts";
import { brackets, byVolume, capRows, categories, glance, joinNames, leverage, moves, MOVE_FLOOR_USD, REPORT_MARKETS, sumOf, type Bracket, type CapRows, type Categories, type Glance, type Leverage, type Moves } from "../model";

export type MarketsChapterId = "size" | "concentration" | "largest" | "prices" | "categories" | "leverage" | "caps";
export type ChapterText = SharedChapterText<MarketsChapterId>;

/** Everything the Report draws, worked out from the rows once. */
export interface MarketsReportFacts {
  glance: Glance;
  /** Every market, the largest volume first. */
  byVolume: MarketRow[];
  top10: MarketRow[];
  top10Volume: number | null;
  brackets: Bracket[];
  moves: Moves;
  /** `null` while the categories were not read: the chapter is not written. */
  categories: Categories | null;
  leverage: Leverage;
  /** `null` while the caps were not read: the chapter is not written. */
  caps: CapRows | null;
}

export interface MarketsReportModel {
  title: string;
  deck: string;
  chapters: ChapterText[];
  /** The method note under the chapters. */
  method: string;
}

/** The figures of the Report, from the answer of the route. */
export function reportFacts(data: MarketsResponse): MarketsReportFacts {
  const sorted = byVolume(data.rows);
  const top10 = sorted.slice(0, 10);
  return {
    glance: glance(data.rows, data.capsReadAt !== null),
    byVolume: sorted,
    top10,
    top10Volume: sumOf(top10, (row) => row.volume24hUsd),
    brackets: brackets(data.rows),
    moves: moves(data.rows),
    categories: data.categoriesReadAt === null ? null : categories(data.rows),
    leverage: leverage(data.rows),
    caps: data.capsReadAt === null ? null : capRows(data.rows),
  };
}

const usd = (value: number | null) => formatUsdFigure(value);
const count = (value: number | null) => formatCount(value);
const move = (value: number | null) => formatPct(value, { signed: true, decimals: 2 });
const names = (rows: readonly MarketRow[]) => joinNames(rows.map((row) => row.id));
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Which markets sit at their cap, or nothing when none does. */
function atCapSentence(caps: CapRows): string {
  const n = caps.at.length;
  if (n === 0) return "";
  if (!caps.at.every((row) => row.dex === null)) return `At the cap: ${names(caps.at)}. `;
  return `${n === 1 ? "It is a native market" : `All ${count(n)} are native markets`}: ${names(caps.at)}. `;
}

/**
 * The words of the Report, worked out from the rows at each read: the finding of each chapter, its prose,
 * and the strongest finding as the title. A chapter whose input is missing (the caps, the categories, a
 * market with a HIP-3 name) is not written: the Report never states a figure it did not read. The chapters
 * are numbered from 1 by the sheet.
 */
export function buildMarketsReport(data: MarketsResponse, facts: MarketsReportFacts): MarketsReportModel {
  const { glance: g, byVolume: sorted, top10Volume, brackets: bands, moves: mv, categories: cats, leverage: lv, caps } = facts;
  const total = g.volume.total;
  const chapters: ChapterText[] = [];
  const floor = formatUsdAxis(MOVE_FLOOR_USD);
  const share = (part: number | null, whole: number | null, decimals = 0) => formatShare(part, whole, { decimals });
  const lead = sorted[0];

  if (total !== null && g.markets.total > 0) {
    chapters.push({
      id: "size",
      subject: "Markets",
      part: "How much",
      title: `Perpetuals traded ${usd(total)} in 24 hours across ${count(g.markets.total)} tradable markets: ${count(g.markets.native)} native and ${count(g.markets.hip3)} HIP-3.`,
      text: `Native markets carry ${share(g.volume.native, total)} of the volume and ${share(g.oi.native, g.oi.total)} of the open interest. ${count(g.active.atLeast)} of the ${count(g.markets.total)} markets trade ${floor} or more in a day.`,
    });
    const biggest = bands[0];
    const smallest = bands[bands.length - 1];
    chapters.push({
      id: "concentration",
      subject: "Concentration",
      title: `Ten markets carry ${share(top10Volume, total)} of the volume; ${count(g.active.atLeast)} markets trade ${floor} or more and carry ${share(sumOf(data.rows.filter((row) => (row.volume24hUsd ?? 0) >= MOVE_FLOOR_USD), (row) => row.volume24hUsd), total, 1)} of it.`,
      text:
        (biggest.markets.length > 0 ? `The ${count(biggest.markets.length)} ${plural(biggest.markets.length, "market", "markets")} above $1B (${names(biggest.markets)}) ${plural(biggest.markets.length, "carries", "carry")} ${share(biggest.volumeUsd, total)} of the volume. ` : "") +
        `The ${count(smallest.markets.length)} markets under ${floor} carry ${share(smallest.volumeUsd, total, 1)} of it together.`,
    });
    const hip3 = sorted.find((row) => row.dex !== null);
    chapters.push({
      id: "largest",
      subject: "The largest markets",
      title: `${lead ? marketText(lead.id) : "The largest market"} leads with ${usd(lead?.volume24hUsd ?? null)} of volume and ${usd(lead?.oiUsd ?? null)} of open interest${lead ? `, ${share(lead.oiUsd, g.oi.total)} of the total` : ""}.`,
      text: `${hip3 ? `The largest HIP-3 market is ${marketText(hip3.id)}, ranked ${count(sorted.indexOf(hip3) + 1)} by volume, with ${usd(hip3.volume24hUsd)}. ` : ""}The table lists the ${count(Math.min(REPORT_MARKETS, sorted.length))} largest markets with the figures the screen shows.`,
    });
  }

  if (mv.markets > 0 && mv.all.head !== null) {
    const fell = mv.down >= mv.up;
    const topGain = mv.gainers[0];
    const topDrop = mv.losers[0];
    chapters.push({
      id: "prices",
      subject: "Prices",
      part: "What moves",
      title: `Prices ${fell ? "fell" : "rose"} on ${count(fell ? mv.down : mv.up)} of ${count(mv.markets)} markets with ${floor} of volume or more; weighted by volume, the ${mv.all.headKind === "med" ? "median" : "average"} move was ${move(mv.all.head)}.`,
      text: `${count(mv.up)} ${plural(mv.up, "market", "markets")} rose. Native markets moved ${move(mv.native.head)} and HIP-3 markets ${move(mv.hip3.head)}, each weighted by volume. The largest gain was ${marketText(topGain.id)}, ${move(topGain.chg24h)}; the largest drop ${marketText(topDrop.id)}, ${move(topDrop.chg24h)}.`,
    });
  }

  if (cats?.outside.largest) {
    const largest = cats.outside.largest;
    const crypto = cats.list.find((category) => category.key === "crypto");
    chapters.push({
      id: "categories",
      subject: "Categories",
      part: "Where",
      title: `Markets outside crypto traded ${usd(cats.outside.volumeUsd)}, ${share(cats.outside.volumeUsd, total)} of the volume; ${categoryLabel(largest.key)} is the largest category among them, with ${count(largest.markets)} markets.`,
      text: `${categoryLabel(largest.key)} traded ${usd(largest.volumeUsd)} on ${count(largest.markets)} markets.${crypto ? ` Crypto, with ${count(crypto.markets)} markets, traded ${usd(crypto.volumeUsd)}.` : ""}`,
    });
  }

  if (lv.mostCommon && lv.highest) {
    const atHighest = sorted.filter((row) => row.maxLeverage === lv.highest?.leverage);
    chapters.push({
      id: "leverage",
      subject: "Leverage",
      title: `${count(lv.mostCommon.markets)} markets allow ${lv.mostCommon.leverage}x at most, the most common limit; the highest, ${lv.highest.leverage}x, applies to ${count(lv.highest.markets)} ${plural(lv.highest.markets, "market", "markets")}.`,
      text: `The ${count(atHighest.length)} ${plural(atHighest.length, "market", "markets")} at ${lv.highest.leverage}x ${plural(atHighest.length, "is", "are")} ${names(atHighest)}.`,
    });
  }

  if (caps && caps.list.length > 0) {
    const closest = caps.used[0];
    const closestText = closest ? `the HIP-3 market closest to its cap is ${marketText(closest.id)}, at ${formatShare(closest.capUsedPct, 100)}` : "";
    chapters.push({
      id: "caps",
      subject: "Open interest caps",
      part: "What risk",
      title: caps.at.length > 0 ? `${count(caps.at.length)} tradable ${plural(caps.at.length, "market sits", "markets sit")} at ${plural(caps.at.length, "its", "their")} open interest cap${closestText ? `; ${closestText}` : ""}.` : `No tradable market sits at its open interest cap; ${closestText}.`,
      text: `${atCapSentence(caps)}Among HIP-3 markets, ${count(caps.aboveHalf)} use half of their cap or more.`,
    });
  }

  const deck = "Every tradable perpetual on Hyperliquid, native and HIP-3: how large each market is, how it moves, what leverage it allows, and where it meets a limit.";
  const title =
    total !== null && g.markets.total > 10 ? `Ten of ${count(g.markets.total)} perpetual markets carry ${share(top10Volume, total)} of the volume` : `${count(g.markets.total)} perpetual markets traded ${usd(total)} in 24 hours`;
  const method =
    "Volume is the sum of the 24-hour volume that Hyperliquid reports for each market. Open interest is valued at the mark price. " +
    `Price moves are weighted by volume and count the markets with ${floor} of 24-hour volume or more; when removing one market flips the sign of the average or moves it by more than half, the weighted median is the headline. ` +
    "Cap used is the open interest of a HIP-3 market over the cap in dollars its DEX sets; Hyperliquid does not publish the cap of a native market, so a native market is marked At cap only when Hyperliquid lists it at its cap. " +
    "All figures come from one reading of the market list, so that every share and count agrees. Changes over 7 days and the open interest history are not read for every market, so they are not shown. A figure that could not be read shows a dash with its reason, never a zero.";
  return { title, deck, chapters, method };
}
