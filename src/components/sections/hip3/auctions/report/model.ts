import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3Auctions } from "@/services/hip3";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { pctText, spanText } from "../../shared/labels";
import { monthName } from "../../shared/months";
import { dexTimeline } from "../charts-model";
import { FLOOR_HYPE, causeText, groupText, hypeFigure, windowWords } from "../labels";
import { nowView } from "../model";

/** The chapters of the Report, in the order of the screen: the auction now, the past auctions, who registered, what failed, the latest registrations. */
export type AuctionsChapterId = "auction" | "past" | "dex" | "causes" | "latest";

export type AuctionsChapter = ChapterText<AuctionsChapterId>;

export interface AuctionsReportModel {
  title: string;
  deck: string;
  /** The chapters the blocks read allow; the latest registrations are added by the component, which reads them. */
  chapters: AuctionsChapter[];
  method: string[];
}

/** Who registered in the last full month on record, all time, or nothing without the monthly block. */
function lastMonthSentence(data: Hip3Auctions): string {
  const block = data.registrationsByMonth;
  const timeline = block?.data ? dexTimeline(block.data, block.readAt) : null;
  if (!timeline || timeline.lastFull === null) return "";
  const month = monthName(timeline.months[timeline.lastFull]);
  const names = timeline.inLastFull.map((dex) => dex ?? "a market that names no DEX");
  return names.length === 0 ? ` No market was registered in ${month}.` : ` In ${month}, the last full month, registrations came from ${names.join(", ")}.`;
}

/**
 * The Report of the Auctions tab as text: one chapter per block that was read, each with its finding (also its title and a
 * line of the contents) and a sentence of prose, then the method. A block that was not read leaves its chapter unwritten.
 * Tables and figures are drawn by the component from the same data.
 */
export function buildAuctionsReport(data: Hip3Auctions): AuctionsReportModel {
  const chapters: AuctionsChapter[] = [];
  const now = nowView(data.current);
  const auction = data.current.data;
  const history = data.history.data;
  const stats = history && history.rows.length > 0 ? history.stats : null;
  const total = stats ? stats.closed + stats.expired : 0;

  if (auction) {
    const { slot } = auction;
    const fall = `it started at ${hypeFigure(slot.startGasHype)} HYPE and falls in a straight line to the floor of ${hypeFigure(FLOOR_HYPE)} HYPE.`;
    chapters.push({
      id: "auction",
      subject: "Deploy auction",
      title:
        now.status === "open" && now.price !== null && now.timeLeftS !== null
          ? `The deploy auction stands at ${hypeFigure(now.price)} HYPE at the read, ${spanText(now.timeLeftS)} before its end; ${fall}`
          : now.line !== null
            ? now.line
            : `The slot in progress started at ${hypeFigure(slot.startGasHype)} HYPE.`,
      text:
        now.status === "open"
          ? `The price is the one at the time of the read, not a live price.${now.gapHype !== null ? " It is Hyperliquid's own, because the rule of the auction was off at the read." : ""}`
          : "The price of a slot that is over is not shown until its outcome is read.",
    });
  }
  if (stats && history) {
    const cleared = history.rows.filter((row) => row.status === "closed" && row.clearedPriceHype !== null).map((row) => row.clearedPriceHype as number);
    const low = cleared.length > 0 ? Math.min(...cleared) : null;
    const high = stats.highestCleared?.priceHype ?? null;
    const flat = history.rows.filter((row) => row.status === "closed" && row.takenAfterS === null).length;
    const waits = history.rows.filter((row) => row.takenAfterS !== null).map((row) => row.takenAfterS as number);
    chapters.push({
      id: "past",
      subject: "Past auctions",
      title: `Of the last ${formatCount(total)} auctions, ${formatCount(stats.closed)} found a taker and ${formatCount(stats.expired)} ended with none${low !== null && high !== null && stats.medianClearedHype !== null ? `; the price cleared between ${hypeFigure(low)} and ${hypeFigure(high)} HYPE, ${hypeFigure(stats.medianClearedHype)} at the median` : ""}${stats.medianTakenAfterS !== null ? `, and takers came ${spanText(stats.medianTakenAfterS)} into the slot at the median` : ""}.`,
      text: `${flat > 0 ? `${formatCount(flat)} of the cleared auctions started at the floor and did not fall${waits.length > 0 ? `. Of the others, takers came between ${spanText(Math.min(...waits))} and ${spanText(Math.max(...waits))} into the slot` : ""}.` : waits.length > 0 ? `Takers came between ${spanText(Math.min(...waits))} and ${spanText(Math.max(...waits))} into the slot.` : "The wait of a taker cannot be measured in these slots."}`,
    });
  }
  const byDex = data.byDex.data;
  if (byDex && byDex.total > 0 && byDex.rows[0]) {
    const top = byDex.rows[0];
    chapters.push({
      id: "dex",
      subject: "Registrations by DEX",
      title: `${formatCount(byDex.total)} ${byDex.total === 1 ? "market was" : "markets were"} registered in ${windowWords(byDex.window)}; ${top.dex ?? "the markets that name no DEX"} ${top.dex === null ? "make" : "holds"} ${formatCount(top.registered)}${top.share !== null ? `, ${pctText(top.share)}` : ""}.`,
      text: `A registration is the purchase of a market slot on a DEX.${lastMonthSentence(data)}`,
    });
  }
  const causes = data.causes.data;
  if (causes && causes.failed > 0 && causes.causes[0]) {
    const auctionGroup = causes.groups.find((group) => group.group === "auction");
    const deployerGroup = causes.groups.find((group) => group.group === "deployer");
    chapters.push({
      id: "causes",
      subject: "Failed attempts",
      title: `Of the ${formatCount(causes.failed)} failed attempts in ${windowWords(causes.window)}, ${auctionGroup ? `${formatCount(auctionGroup.count)} failed on the auction itself` : `the most common cause is "${causeText(causes.causes[0].cause).toLowerCase()}"`}${deployerGroup ? ` and ${formatCount(deployerGroup.count)} on a deployer or a DEX that is not valid` : ""}.`,
      text: `The most common cause is "${causeText(causes.causes[0].cause).toLowerCase()}", in the group ${groupText(causes.causes[0].group).toLowerCase()}.`,
    });
  }

  const lead = chapters[0];
  const title =
    now.status === "open" && now.price !== null && stats
      ? `The deploy auction stands at ${hypeFigure(now.price)} HYPE, and ${formatCount(stats.closed)} of the last ${formatCount(total)} auctions found a taker`
      : now.status === "open" && now.price !== null
        ? `The deploy auction stands at ${hypeFigure(now.price)} HYPE`
        : stats
          ? `${formatCount(stats.closed)} of the last ${formatCount(total)} deploy auctions found a taker`
          : lead
            ? "The HIP-3 deploy auction"
            : "HIP-3 auctions";
  return {
    title,
    deck: "What it costs to launch a market on HIP-3 now, how the last auctions fell and where they were taken, who registered, and what went wrong.",
    chapters,
    method: [
      "The auction state is Hyperliquid's, the past auctions are HypeDexer's and the registrations are the service's own record of the deploy feed; each is dated in the sources. A slot clears at the price shown; one that ends with no taker is followed by a slot that starts at the floor.",
      "The time a taker came is worked out from the price on the straight fall of the slot, so it is an estimate; the price is the source's. The winner of an auction is given for only some of the cleared slots, and the page never pairs an auction with a registration. Gas is the size of the figure the feed gives, in HYPE, never added up.",
      "Not shown: the gas of each registration over time and where it goes, because the service has no series of it and the feed does not say.",
    ],
  };
}

