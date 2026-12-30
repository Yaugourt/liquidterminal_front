import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { SpotOrderFlow } from "@/services/spot";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { VOLUME_FLOOR_USD } from "../../shared/figures";
import { pairText, shareText, volumeText } from "../../shared/labels";
import { walletLeft, WALLET_MIN } from "../charts-model";
import { busiestPair, coverageWords, largestOfVolume, largeClass, liveOrders, ofVolumeText, windowWords, type FlowTotals, type PairLine } from "../model";
import { floorText } from "../panels/LargePanel";

export type FlowChapterId = "running" | "pairs" | "volume" | "statuses" | "large" | "latest";
export type FlowChapter = ChapterText<FlowChapterId>;

/** The rows of the Report's lists of orders and trades. */
export const REPORT_ROWS = 10;

export interface FlowReportModel {
  title: string;
  deck: string;
  chapters: FlowChapter[];
  method: string[];
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);
const ordersWord = (count: number) => `${formatCount(count)} spot TWAP ${plural(count, "order", "orders")}`;

/** The strongest finding: what is left, else what was traded large, else the subject. */
function headline(totals: FlowTotals | null): { title: string; deck: string } {
  if (totals && totals.orders > 0) {
    return {
      title: `${volumeText(totals.left.total)} was left to execute on ${ordersWord(totals.orders)}`,
      deck: `An estimate from the time elapsed: ${volumeText(totals.left.buy)} left to buy and ${volumeText(totals.left.sell)} left to sell, the two never netted.`,
    };
  }
  if (totals) return { title: "No spot TWAP order was running", deck: "The orders of the day and the trades of Hyperliquid spot." };
  return { title: "Order flow on Hyperliquid spot", deck: "The TWAP orders were not read; the trades were." };
}

/** The findings of the Report, written from the answer: a chapter exists only when its block was read and has something to say. */
export function buildSpotOrderFlowReport(data: SpotOrderFlow, totals: FlowTotals | null, lines: readonly PairLine[], at: number): FlowReportModel {
  const chapters: FlowChapter[] = [];
  const moment = formatReadTime(at, "stamp");

  if (totals && totals.orders > 0 && data.orders.data) {
    const held = walletLeft(liveOrders(data.orders.data.rows, at));
    const share = held && held.wallets >= WALLET_MIN ? ` The ${formatCount(held.top.length)} wallets with the most left held ${shareText(held.topShare)} of what was left.` : "";
    chapters.push({
      id: "running",
      part: "The running orders",
      subject: "Running orders",
      title: `${formatCount(totals.buys)} ${plural(totals.buys, "order was", "orders were")} buying and ${formatCount(totals.sells)} selling.`,
      text: `${formatCount(totals.wallets)} ${plural(totals.wallets, "wallet", "wallets")} had an order running on ${formatCount(totals.pairs)} ${plural(totals.pairs, "pair", "pairs")}, ${volumeText(totals.ordered.total)} ordered in all.${share} The table lists the orders with the most left at ${moment}.`,
    });
  }

  const busiest = busiestPair(lines);
  if (busiest) {
    chapters.push({
      id: "pairs",
      subject: "By pair",
      title: `${pairText(busiest.pair)} held ${shareText(busiest.share)} of what was left.`,
      text: "Selling and buying stand side by side on each pair. Both are estimates: the size left by the time elapsed, at the price of the pair when read.",
    });
  }

  const heaviest = largestOfVolume(lines);
  if (totals && totals.ofVolume.ratio !== null) {
    const floor = formatUsdAxis(VOLUME_FLOOR_USD);
    const named = heaviest
      ? `Among the pairs with ${floor} or more of 24 hour volume, they came to the most on ${pairText(heaviest.pair)}: ${ofVolumeText(heaviest.ofVolume)} of a day of its volume.`
      : `No pair with a running order traded ${floor} or more in 24 hours, so none is named.`;
    chapters.push({
      id: "volume",
      subject: "Against the volume",
      title: `The dollars ordered came to ${ofVolumeText(totals.ofVolume.ratio)} of the 24 hour volume of their pairs.`,
      text: `${named} A figure over 100% means the orders are larger than what the pair traded in 24 hours.`,
    });
  }

  const statuses = data.statuses.data;
  if (statuses && statuses.total.orders > 0) {
    const span = windowWords(statuses.window);
    chapters.push({
      id: "statuses",
      part: "The orders of the day",
      subject: "How orders end",
      title: `${formatCount(statuses.total.orders)} ${plural(statuses.total.orders, "order was", "orders were")} started in ${span}; those that ended executed ${volumeText(statuses.total.executedUsd)}.`,
      text: `The orders are those started in the last ${span}, so an order that runs since longer is not among them. A running or waiting order reports no executed amount.`,
    });
  }

  const large = data.large.data;
  const first = large ? largeClass(large.classes, large.classes[0]?.floorUsd ?? 0) : null;
  if (large && first) {
    const coverage = coverageWords(large.coverage);
    chapters.push({
      id: "large",
      part: "The trades",
      subject: "Large trades",
      title:
        first.trades > 0
          ? `${formatCount(first.trades)} ${plural(first.trades, "trade", "trades")} of ${floorText(first.floorUsd)} or more ${plural(first.trades, "was", "were")} seen ${coverage.replace(/^seen /, "")}, ${volumeText(first.volumeUsd)} in all.`
          : `No trade of ${floorText(first.floorUsd)} or more was seen ${coverage.replace(/^seen /, "")}.`,
      text: "A trade here is one fill: a market order filled by several makers is several trades. A class holds the classes above it.",
    });
  }

  const latest = data.latest.data;
  if (latest && latest.pairs.length > 0) {
    chapters.push({
      id: "latest",
      subject: "Latest trades",
      title: `The latest trades of the ${formatCount(latest.pairs.length)} pairs with the most volume.`,
      text: `Up to ${formatCount(latest.perPair)} of each pair: each pair covers its own span, from seconds to hours. They are samples, so no total is made of them.`,
    });
  }

  const method = [
    "A running order is a spot TWAP order of the data source that had not reached its end. Nothing is reported of what it has executed: what is left is the size times the share of its length still to run, at the price of the pair when read. An order that fills faster or slower can be ahead of or behind that line.",
    "Dollars are at the mid of each pair's book, a quote token being worth its price against USDC. Buying and selling are two figures and are never netted.",
    "Large and latest trades are the fills the service listened to; a time it was not listening is said with them.",
  ];
  return { ...headline(totals), chapters, method };
}
