import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, Hip3Overview, Hip3Share } from "@/services/hip3";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { bpText, changeText, dateText, pctText, spanText } from "../../shared/labels";
import { activeRows, windowWords } from "../model";
import { mixRows, mixView, shareChange, shareView } from "../shareModel";
import { formatUtcClock } from "@/lib/formatters/dateFormatting";

/** The chapters of the Report, in the order of the page. */
export type Hip3ChapterId = "size" | "share" | "mix" | "history" | "dexs" | "oracle" | "auction" | "halted" | "registrations";

export type Hip3Chapter = ChapterText<Hip3ChapterId>;

export interface Hip3ReportModel {
  title: string;
  deck: string;
  chapters: Hip3Chapter[];
  method: string[];
}

const hype = (value: number) => (Number.isInteger(value) ? formatCount(value) : value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

/** The read times of the blocks that were read, of the overview and of the share. */
function readTimes(data: Hip3Overview, share: Hip3Share | null): number[] {
  const blocks: ReadonlyArray<Block<unknown>> = [data.glance, data.byDex, data.history, data.oracleGap, data.auction, data.halted, data.registrations, ...(share ? [share.share, share.mix] : [])];
  return blocks.flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));
}

/** The oldest read time among the blocks the Report is made of: a sheet is as old as its oldest figure. */
export function reportReadAt(data: Hip3Overview, share: Hip3Share | null = null): number | null {
  const times = readTimes(data, share);
  return times.length === 0 ? null : Math.min(...times);
}

/** The newest read time among the blocks that were read: what the top bar shows, so it is never older than a panel. */
export function newestReadAt(data: Hip3Overview, share: Hip3Share | null = null): number | null {
  const times = readTimes(data, share);
  return times.length === 0 ? null : Math.max(...times);
}

/** The chapters of the share over time and of the volume by category: each only when a day of it can be compared. */
function shareChapters(share: Hip3Share | null): Hip3Chapter[] {
  const chapters: Hip3Chapter[] = [];
  if (share?.share.data) {
    const view = shareView(share.share.data);
    const volume = shareChange(view.days, view.volume);
    const oi = shareChange(view.days, view.oi);
    if (volume.last && oi.last) {
      const was = (point: { day: string; share: number } | null) => (point ? `, against ${pctText(point.share)} on ${dateText(point.day)}` : "");
      chapters.push({
        id: "share",
        subject: "HIP-3 share over time",
        title: `At the end of ${dateText(volume.last.day)}, HIP-3 had ${pctText(volume.last.share)} of perp volume${was(volume.before)}, and ${pctText(oi.last.share)} of open interest${oi.last.day !== volume.last.day ? ` on ${dateText(oi.last.day)}` : ""}${was(oi.before)}.`,
        text: "One point per UTC day, HIP-3 markets over all perp markets. The comparison is with the same weekday, because weekends do not trade like weekdays. Two days do not make a trend: the table gives the same weekday of every recorded week.",
      });
    }
  }
  if (share?.mix.data) {
    const view = mixView(share.mix.data);
    const rows = mixRows(view);
    const crypto = rows.find((row) => row.key === "crypto");
    if (view.last !== null && crypto) {
      const then = view.before !== null && crypto.shareBefore !== null ? `, against ${pctText(1 - crypto.shareBefore)} on ${dateText(view.days[view.before])}` : "";
      chapters.push({
        id: "mix",
        subject: "Volume by category",
        title: `On ${dateText(view.days[view.last])}, ${pctText(1 - crypto.share)} of perp volume was outside crypto${then}.`,
        text: "Every day is sorted with today's category list, so a market filed differently in the past appears under its category of today. Native markets count as crypto; a HIP-3 market with no category counts as Other.",
      });
    }
  }
  return chapters;
}

/**
 * The Report of the HIP-3 Overview as text: one chapter per block that was read, each with its finding (also its title
 * and a line of the contents) and a sentence of prose, then the method. A block that was not read leaves its chapter
 * unwritten, so nothing on the sheet says "not available" where a chapter should be. Figures and tables are drawn by the
 * component from the same data.
 */
export function buildHip3Report(data: Hip3Overview, share: Hip3Share | null = null): Hip3ReportModel {
  const chapters: Hip3Chapter[] = [];
  const g = data.glance.data;
  const rows = data.byDex.data ? activeRows(data.byDex.data.rows) : [];
  const top = rows[0] ?? null;
  const history = data.history.data;
  const fig = history?.total.figures.volume ?? null;
  const gap = data.oracleGap.data;
  const auction = data.auction.data;
  const halted = data.halted.data;
  const regs = data.registrations.data;

  if (g && g.volumeUsd !== null && g.oiUsd !== null) {
    chapters.push({
      id: "size",
      subject: "HIP-3 against all perps",
      title: `HIP-3 traded ${formatUsdFigure(g.volumeUsd)} over 24 hours${g.volumeShare !== null ? `, ${pctText(g.volumeShare)} of all Hyperliquid perps` : ""}, and holds ${formatUsdFigure(g.oiUsd)} of open interest${g.oiShare !== null ? `, ${pctText(g.oiShare)} of the total` : ""}.`,
      text: g.volumeShare !== null && g.oiShare !== null ? `HIP-3 holds ${g.oiShare > g.volumeShare ? "more" : "less"} of the open interest than of the volume: ${pctText(g.oiShare)} against ${pctText(g.volumeShare)}. The ${formatCount(g.markets.halted)} halted markets are not counted.` : `The ${formatCount(g.markets.live)} live markets are counted; the ${formatCount(g.markets.halted)} halted ones are not.`,
    });
  }
  const overTime = shareChapters(share);
  chapters.push(...overTime);
  if (history && fig && fig.totalUsd !== null) {
    const peak = fig.peakDay;
    chapters.push({
      id: "history",
      subject: `Volume over ${windowWords(history.range)}`,
      title: `Over the ${windowWords(history.range)} to ${fig.lastDay ? dateText(fig.lastDay.day) : "the last full day"}, the HIP-3 DEXs traded ${formatUsdFigure(fig.totalUsd)}${fig.last7VsPrev7 !== null ? `; the last 7 days are ${changeText(fig.last7VsPrev7)} against the 7 before` : ""}${peak ? `, and the busiest day was ${dateText(peak.day)} with ${formatUsdFigure(peak.volumeUsd)}` : ""}.`,
      text: `The figures count the ${formatCount(fig.daysPresent)} complete days the service recorded in the window${fig.dailyMeanUsd !== null ? `, ${formatUsdFigure(fig.dailyMeanUsd)} a day on average` : ""}. The day in progress is left out.`,
    });
  }
  if (top && top.volumeShare !== null && top.oiShare !== null) {
    chapters.push({
      id: "dexs",
      subject: "DEXs",
      title: `${top.dex} carries ${pctText(top.volumeShare)} of HIP-3 volume and ${pctText(top.oiShare)} of its open interest${rows.length > 1 ? `; the ${rows.length > 2 ? `${formatCount(rows.length - 1)} other active DEXs share` : "other active DEX holds"} the rest` : ""}.`,
      text: `${top.dex} holds ${formatUsdFigure(top.volumeUsd)} of volume and ${formatUsdFigure(top.oiUsd)} of open interest across ${formatCount(top.markets.live)} live markets.`,
    });
  }
  if (gap && gap.all.weighted.head !== null) {
    const over = gap.all.over;
    chapters.push({
      id: "oracle",
      subject: "Oracle",
      title: `The gap between mark and oracle is ${bpText(gap.all.weighted.head)} bp ${gap.all.weighted.headKind === "med" ? "(weighted median)" : "weighted by open interest"}; ${formatCount(over.count)} live ${over.count === 1 ? "market is" : "markets are"} over ${formatCount(gap.thresholdBp)} bp and ${over.count === 1 ? "holds" : "hold"} ${formatUsdFigure(over.oiUsd)}.`,
      text: gap.all.widest ? `The widest gap is ${gap.all.widest.market.slice(gap.all.widest.market.indexOf(":") + 1)} at ${bpText(Math.abs(gap.all.widest.gapBp))} bp${gap.all.widest.oiUsd !== null ? `, with ${formatUsdFigure(gap.all.widest.oiUsd)} of open interest` : ""}. The weighted figure is the one that follows the money.` : "The weighted figure is the one that follows the money.",
    });
  }
  if (auction && auction.status === "open" && auction.priceAtReadHype !== null) {
    chapters.push({
      id: "auction",
      subject: "Deploy auction",
      title: `The deploy auction stands at ${hype(auction.priceAtReadHype)} HYPE at the read, ${spanText(auction.timeLeftAtReadS)} before its end${auction.lastCleared ? `; the last slot that found a taker cleared at ${hype(auction.lastCleared.priceHype)} HYPE` : ""}.`,
      text: `The price falls in a straight line from ${hype(auction.slot.startGasHype)} HYPE to the floor of ${hype(auction.slot.floorHype)} HYPE over the length of the slot.`,
    });
  } else if (auction) {
    chapters.push({
      id: "auction",
      subject: "Deploy auction",
      title: `The last deploy auction slot ${auction.status === "closed" ? "was taken" : auction.status === "expired" ? "expired at the floor" : "ended"}.`,
      text: `The slot started at ${hype(auction.slot.startGasHype)} HYPE and fell towards a floor of ${hype(auction.slot.floorHype)} HYPE.`,
    });
  }
  if (halted && halted.rows.length > 0 && g) {
    chapters.push({
      id: "halted",
      subject: "Halted DEXs",
      title: `${formatCount(halted.rows.length)} of the ${formatCount(g.dexes.active + g.dexes.halted)} DEXs are halted, which is ${formatCount(g.markets.halted)} of the ${formatCount(g.markets.listed)} markets ever listed on HIP-3.`,
      text: "A halted DEX keeps its markets and its place. The dates shown are the ones the service recorded; a dash says a date is not known.",
    });
  }
  if (regs && regs.latest.length > 0) {
    chapters.push({
      id: "registrations",
      subject: "Registrations",
      title: `${formatCount(regs.counts.registered30d)} ${regs.counts.registered30d === 1 ? "market was" : "markets were"} registered in the last 30 days and ${formatCount(regs.counts.failed30d)} ${regs.counts.failed30d === 1 ? "attempt" : "attempts"} failed${regs.counts.firstAt !== null ? `; since ${dateText(regs.counts.firstAt)}, ${formatCount(regs.counts.registered)} registrations went through and ${formatCount(regs.counts.failed)} failed` : ""}.`,
      text: "A registration is the purchase of a market on a DEX. The table lists the latest successful ones.",
    });
  }

  const sizeFirst = chapters.find((chapter) => chapter.id === "size");
  const title =
    top && top.volumeShare !== null && g
      ? `One DEX carries ${pctText(top.volumeShare)} of HIP-3 volume, and ${formatCount(g.dexes.halted)} of the ${formatCount(g.dexes.active + g.dexes.halted)} DEXs are halted`
      : sizeFirst
        ? sizeFirst.title
        : "HIP-3 Overview";
  const readNote = (value: number | null) => (value === null ? "" : formatUtcClock(value));
  const method: string[] = [
    `Volume is the sum of the 24 hour volume of the live markets; open interest is the size of each market times its mark price. A DEX is active when it has a tradable market and halted when it has none. The share of all perps puts the HIP-3 markets (read at ${readNote(data.inputs.hip3At) || "an unknown time"} UTC) next to the native markets (read at ${readNote(data.inputs.nativeAt) || "an unknown time"} UTC).`,
    "The gap between mark and oracle is absolute, in basis points, for each live market. Its headline is weighted by open interest unless removing one market flips the average or moves it by more than half its value, in which case it is the weighted median.",
    "The history is the service's own daily table: the volume of a UTC day is the rolling 24 hours at the end of that day and its open interest is the level at that moment. The day in progress is left out of every total, and a day before the table began has no value.",
    "The price of the deploy auction is the rule of the auction applied at the time of the read, not a running clock. Fees and trades are the totals of HypeDexer, over a perimeter that can be smaller than Hyperliquid's.",
    ...(overTime.some((chapter) => chapter.id === "share")
      ? [`The share over time comes from the service's hourly record of every perp market, at the last hour of each UTC day: rolling 24 hour volumes and open interest levels, never a sum of hours. A day has no share when it was not recorded, or when markets that trade on the days around it are missing and weigh more than ${pctText(share?.share.data?.coverage.maxMissingShare ?? null)} of the native or of the HIP-3 total.`]
      : []),
    "A dash is a figure the service could not read; a zero is a real zero.",
  ];
  return {
    title,
    deck: "How big HIP-3 is next to all perps, how the volume moved by DEX, where the activity sits, and what the oracle, the deploy auction, the halted DEXs and the registrations say about the risk and the flow.",
    chapters,
    method,
  };
}

