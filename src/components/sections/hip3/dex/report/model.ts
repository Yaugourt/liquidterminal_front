import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3DexHistoryData, Hip3DexPage } from "@/services/hip3";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { hypeText } from "../../dexs/labels";
import { dateText, pctText } from "../../shared/labels";
import { dexLabel, rangeWords } from "../labels";
import { liveByOi } from "../model";

/** The chapters of the Report of one DEX, in the order of the screen: now, history, caps, markets, oracle, roles, registrations, traders, changes. */
export type DexChapterId = "now" | "history" | "caps" | "markets" | "oracle" | "roles" | "registrations" | "traders" | "changes";

export type DexChapter = ChapterText<DexChapterId>;

/** What the lazy reads gave the Report: each may be absent (not read, or a line instead of a table). */
export interface DexReportReads {
  history: { data: Hip3DexHistoryData; range: string } | null;
  traders: { rows: number; hasNullAddress: boolean; first: { volumeUsd: number; zeroAddress: boolean } | null } | null;
  events: { matching: number; since: number | null } | null;
  registrations: { ok: number; failed: number; firstAt: number | null } | null;
}

export interface DexReportModel {
  title: string;
  deck: string;
  chapters: DexChapter[];
  method: string[];
}

const nameOf = (market: string) => market.slice(market.indexOf(":") + 1);

/**
 * The Report of one DEX as text: a chapter per block that was read, each with its finding (also its title and a line of
 * the contents) and a sentence of prose, then the method. A block that was not read leaves its chapter unwritten.
 */
export function buildDexReport(page: Hip3DexPage, reads: DexReportReads): DexReportModel {
  const identity = page.identity.data;
  const ribbon = page.ribbon.data;
  const caps = page.caps.data;
  const oracle = page.oracle.data;
  const roles = page.roles.data;
  const markets = page.markets.data?.rows ?? [];
  const chapters: DexChapter[] = [];
  if (!identity) return { title: "", deck: "", chapters, method: [] };
  const name = dexLabel(identity.dex, identity.fullName);
  const halted = identity.status === "halted";
  const live = liveByOi(markets);

  if (ribbon) {
    chapters.push({
      id: "now",
      subject: "Now",
      title: halted
        ? `${name} is halted: none of its ${formatCount(identity.marketsListed)} listed markets can be traded, so its volume and open interest are zero.`
        : `${name} traded ${formatUsdFigure(ribbon.volumeUsd)} in 24 hours${ribbon.volumeShare !== null ? `, ${pctText(ribbon.volumeShare)} of HIP-3` : ""}, with ${formatUsdFigure(ribbon.oiUsd)} of open interest.`,
      text: halted
        ? `Its settings, roles, markets and registrations are still read.${identity.haltedSince !== null ? ` The service saw it halted on ${dateText(identity.haltedSince)}.` : " The date it stopped is not known: the service did not see it stop."}`
        : `${formatCount(identity.marketsLive)} of its ${formatCount(identity.marketsListed)} listed markets are live${ribbon.rank !== null ? `; it ranks ${ribbon.rank.position} of ${ribbon.rank.of} active DEXs by volume` : ""}.`,
    });
  }
  if (reads.history) {
    const figures = reads.history.data.series.figures;
    const peak = figures.volume.peakDay;
    chapters.push({
      id: "history",
      subject: "History",
      title: peak ? `Over ${rangeWords(reads.history.range)} its busiest recorded day was ${dateText(peak.day)}, at ${formatUsdFigure(peak.volumeUsd)}.` : `Over ${rangeWords(reads.history.range)} no full day of volume is recorded.`,
      text: `The service records each DEX once an hour and keeps the 23:00 UTC sample as the day's figure; the day in progress is left out. ${figures.volume.daysPresent} of ${figures.volume.daysInRange} days are on record.`,
    });
  }
  if (caps && (caps.dex !== null || caps.marketCaps.nearest.length > 0)) {
    const fullest = caps.marketCaps.fullest;
    chapters.push({
      id: "caps",
      subject: "Caps",
      title: fullest ? `${nameOf(fullest.market)} has used ${pctText(fullest.usedPct / 100)} of its own open interest cap${caps.dex?.usedPct != null ? `; the DEX as a whole has used ${pctText(caps.dex.usedPct / 100)} of its cap` : ""}.` : `The DEX has used ${pctText((caps.dex?.usedPct ?? 0) / 100)} of its open interest cap.`,
      text: `${formatCount(caps.marketCaps.overHalf)} of ${formatCount(caps.marketCaps.liveWithCap)} live markets with a cap of their own have used at least half of it.`,
    });
  }
  if (markets.length > 0) {
    const top = live[0];
    chapters.push({
      id: "markets",
      subject: "Markets",
      title: top ? `${nameOf(top.id)} is the largest market, with ${formatUsdFigure(top.oiUsd)} of open interest; ${formatCount(live.length)} of ${formatCount(markets.length)} markets are live.` : `None of the ${formatCount(markets.length)} listed markets is live.`,
      text: top ? `The table lists the ${formatCount(Math.min(10, live.length))} live markets with the most open interest. The screen lists every market.` : "The screen lists every market with its leverage, margin mode and fee scale.",
    });
  }
  if (oracle && oracle.markets > 0) {
    chapters.push({
      id: "oracle",
      subject: "Oracle",
      title: oracle.weighted.head !== null ? `The mark sits ${oracle.weighted.head.toFixed(1)} bp from the oracle on average, and ${formatCount(oracle.over.count)} markets are further than ${oracle.thresholdBp} bp.` : `${formatCount(oracle.over.count)} markets are further than ${oracle.thresholdBp} bp from their oracle.`,
      text: `${formatCount(oracle.compared)} of ${formatCount(oracle.markets)} live markets have a mark and an oracle price to compare.`,
    });
  }
  if (roles) {
    chapters.push({
      id: "roles",
      subject: "Roles",
      title: roles.deployer ? `One deployer address runs ${identity.dex}${roles.subDeployers.length > 0 ? `, with ${formatCount(roles.subDeployers.length)} sub-deployers` : ""}.` : `No deployer address is read for ${identity.dex}.`,
      text: page.ribbon.data?.stake ? `Its deployer has ${hypeText(page.ribbon.data.stake.delegatedHype, 2)} HYPE delegated.` : "The stake of its deployer is not read.",
    });
  }
  if (reads.registrations) {
    const { ok, failed } = reads.registrations;
    chapters.push({
      id: "registrations",
      subject: "Registrations",
      title: `${formatCount(ok)} markets were registered on ${identity.dex} and ${formatCount(failed)} attempts failed.`,
      text: `${reads.registrations.firstAt !== null ? `The first attempt on record is from ${dateText(reads.registrations.firstAt)}. ` : ""}An attempt counts whether it registered a market or failed.`,
    });
  }
  if (reads.traders && reads.traders.rows > 0) {
    chapters.push({
      id: "traders",
      subject: "Traders",
      title: `The top ${formatCount(reads.traders.rows)} traders are ranked over a rolling window the provider does not publish.`,
      text: reads.traders.hasNullAddress ? "The null address is ranked as the provider ranks it and is not a wallet." : "The ranking is the provider's own; the window it covers is not all time.",
    });
  }
  if (reads.events && reads.events.matching > 0) {
    chapters.push({
      id: "changes",
      subject: "Changes",
      title: `${formatCount(reads.events.matching)} changes of ${identity.dex} and its markets are on record${reads.events.since !== null ? ` since ${dateText(reads.events.since)}` : ""}.`,
      text: "A time is the minute the service first saw the change, not when it happened.",
    });
  }

  return {
    title: halted ? `${name}, a halted DEX on HIP-3` : `${name}, a DEX on HIP-3`,
    deck: halted ? "Who runs it, how it is set, and what its markets were." : "How much it trades, how full its caps are, how it is set and who runs it.",
    chapters,
    method: [
      "Volume, open interest, caps, gaps and settings are read from Hyperliquid. Fees and trades come from HypeDexer. History, the journal of changes and the record of registrations are kept by Liquid Terminal.",
      "A figure that is not known reads as a dash with its reason, never as zero. A zero is a fact: a halted DEX has no volume.",
    ],
  };
}
