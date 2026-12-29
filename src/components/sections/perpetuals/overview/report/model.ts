import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatBasisPoints, formatCount, formatFundingYearPercent, formatPct, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow, PerpsOverview, PerpsSeries } from "@/services/perps";
import { categoryLabel, marketText } from "../../shared/labels";
import type { ChapterText as SharedChapterText } from "../../shared/report-parts";
import { feedLabel, isFeedLate } from "../../shared/liquidation-feed";
import { HOURS_DAYS, HOURS_WINDOW, hourMarkets, hoursOfMarket, hourText, nearText } from "../hours";

export type ChapterText = SharedChapterText<"volume" | "oi" | "hours" | "prices" | "funding" | "categories" | "liquidity" | "liquidations" | "twap" | "caps" | "fees">;

export interface ReportModel {
  title: string;
  deck: string;
  chapters: ChapterText[];
}

const pctMove = (value: number | null) => formatPct(value, { signed: true, decimals: 2 });
const usd = (value: number | null) => formatUsdFigure(value);
const count = (value: number | null) => formatCount(value);
const yearly = (value: number | null) => formatFundingYearPercent(value);
/** `0.1` as `10%`: a share of a whole that is 1. */
const share = (value: number | null, decimals = 0) => formatShare(value, 1, { decimals });
const text = (id: string) => marketText(id);
/** The basis points of a cost, two decimals, no unit. */
const bp = (value: number | null) => formatBasisPoints(value === null ? null : value / 1e4, { decimals: 2, signed: false });

const PARTS: Partial<Record<ChapterText["id"], string>> = {
  volume: "How much",
  prices: "What moves",
  categories: "Where",
  liquidations: "What risk, what flows",
};

function biggestHip3(rows: readonly MarketRow[]): MarketRow | undefined {
  return rows.find((row) => row.dex !== null);
}

/**
 * The words of the Report, worked out from the answer of the backend at each read: the finding of each
 * chapter, its prose, and the strongest of them as the title. A block that is not available gives no chapter
 * (the Report never writes a figure it did not read), and the chapters are numbered from 1 by the sheet.
 * `series` adds the 7 day change line of the price table and the chapter on the hours of activity.
 */
export function buildReportModel(overview: PerpsOverview, series: PerpsSeries | null): ReportModel {
  const chapters: ChapterText[] = [];
  const ribbon = overview.ribbon.data;
  const moves = overview.moves.data;
  const funding = overview.funding.data;
  const largest = overview.largest.data;
  const categories = overview.categories.data;
  const dexes = overview.dexes.data;
  const cost = overview.orderCost.data;
  const liquidations = overview.liquidations.data;
  const twap = overview.twapFlow.data;
  const revenue = overview.revenue.data;

  if (ribbon && ribbon.volumeUsd.total !== null && ribbon.markets.native !== null && ribbon.markets.hip3 !== null) {
    const volume = ribbon.volumeUsd;
    const top = largest?.byVolume.rows[0];
    const hip3 = largest ? biggestHip3(largest.byVolume.rows) : undefined;
    chapters.push({
      id: "volume",
      subject: "Volume",
      title: `Perpetuals traded ${usd(volume.total)} in 24 hours: ${usd(volume.native)} on ${count(ribbon.markets.native)} native markets, ${usd(volume.hip3)} on ${count(ribbon.markets.hip3)} HIP-3 markets.`,
      text:
        `Native markets carry ${share(volume.shares.native)} of the volume.` +
        (top ? ` ${text(top.id)} leads with ${usd(top.volume24hUsd)}` : "") +
        (hip3 ? `; the largest HIP-3 market, ${text(hip3.id)}, traded ${usd(hip3.volume24hUsd)}.` : top ? "." : ""),
    });
  }

  if (ribbon && ribbon.oiUsd.total !== null) {
    const oi = ribbon.oiUsd;
    const top = largest?.byOi.rows[0];
    const hip3 = largest ? biggestHip3(largest.byOi.rows) : undefined;
    chapters.push({
      id: "oi",
      subject: "Open interest",
      title: `Open interest stands at ${usd(oi.total)}, ${usd(oi.hip3)} of it on HIP-3 (${share(oi.shares.hip3)}).`,
      text: (top ? `${text(top.id)} holds ${usd(top.oiUsd)}, ${share(oi.total && top.oiUsd !== null ? top.oiUsd / oi.total : null)} of the total.` : "") + (hip3 ? ` The largest HIP-3 market by open interest is ${text(hip3.id)}, at ${usd(hip3.oiUsd)}.` : ""),
    });
  }

  const hoursMarket = hourMarkets(series)[0];
  const hours = hoursMarket ? hoursOfMarket(series, hoursMarket) : null;
  if (hours?.busiest && hours.quietest) {
    chapters.push({
      id: "hours",
      subject: "Hours of activity",
      title: `Over ${HOURS_DAYS} days the hourly volume of ${text(hoursMarket)} had its highest median at ${hourText(hours.busiest.hour)} UTC, ${usd(hours.busiest.median)}, and its lowest at ${hourText(hours.quietest.hour)} UTC, ${usd(hours.quietest.median)}.`,
      text: `${nearText(hours)} The dollars are an estimate: the base volume of each hourly candle times its closing price. ${count(hours.present)} of ${count(HOURS_WINDOW)} closed hours were read. A median of ${HOURS_DAYS} days describes the week read and predicts nothing.`,
    });
  }

  if (moves && moves.all.markets > 0) {
    const gain = moves.gainers[0];
    const loss = moves.losers[0];
    const head = moves.all.stats.head;
    const fell = moves.down >= moves.up;
    chapters.push({
      id: "prices",
      subject: "Prices",
      title: `Prices ${fell ? "fell" : "rose"} on ${count(fell ? moves.down : moves.up)} of ${count(moves.all.markets)} markets with ${formatUsdAxis(moves.floorUsd)} of volume or more; weighted by volume, the ${moves.all.stats.headKind === "med" ? "median" : "average"} move was ${pctMove(head)}.`,
      text:
        `${count(moves.up)} markets rose. Native markets moved ${pctMove(moves.native?.stats.head ?? null)} and HIP-3 markets ${pctMove(moves.hip3?.stats.head ?? null)}, each weighted by volume.` +
        (gain && loss ? ` The largest gain was ${text(gain.id)}, ${pctMove(gain.chg24h)}; the largest drop ${text(loss.id)}, ${pctMove(loss.chg24h)}.` : ""),
    });
  }

  if (funding && funding.all.markets > 0) {
    const stats = funding.all.stats;
    const high = funding.highest[0];
    const low = funding.lowest[0];
    const flip = stats.headKind === "med";
    chapters.push({
      id: "funding",
      subject: "Funding",
      title: flip
        ? `Weighted by open interest, the median funding rate is ${yearly(stats.med)} a year; the average, ${yearly(stats.avg)}, is pulled by ${stats.influencer ? text(stats.influencer.id) : "one market"}${stats.influencer ? ` (${yearly(stats.influencer.without)} without it)` : ""}.`
        : `Weighted by open interest, the average funding rate is ${yearly(stats.avg)} a year; the median is ${yearly(stats.med)}.`,
      text:
        `${count(funding.longsPay)} markets pay longs to shorts and ${count(funding.shortsPay)} pay shorts to longs. On native markets the median is ${yearly(funding.native?.stats.med ?? null)}, on HIP-3 ${yearly(funding.hip3?.stats.med ?? null)}.` +
        (low && high ? ` Among markets with ${formatUsdAxis(funding.floorUsd)} of open interest or more, funding runs from ${yearly(low.fundingYr)} on ${text(low.id)} to ${yearly(high.fundingYr)} on ${text(high.id)}.` : "") +
        (flip ? " The median is the headline because one market moves the average by more than half." : ""),
    });
  }

  if (categories && dexes && categories.list.length > 0) {
    const out = categories.outsideCrypto;
    const first = dexes.byDex.find((dex) => dex.dex !== "native");
    chapters.push({
      id: "categories",
      subject: "Categories and DEXs",
      title: `Markets outside crypto traded ${usd(out.volumeUsd)}, ${share(out.share)} of the volume${first ? `; the ${first.dex} DEX carries ${share(first.volumeShare)} of HIP-3 volume` : ""}.`,
      text:
        (out.largest ? `${categoryLabel(out.largest.key)} are the largest category after crypto, with ${usd(out.largest.volumeUsd)}. ` : "") +
        `${count(dexes.activeDexes)} HIP-3 DEXs are active${dexes.haltedDexes ? `; ${count(dexes.haltedDexes.length)} have halted every market` : ""}.`,
    });
  }

  if (cost && cost.rows.length > 0 && cost.cheapest && cost.mostExpensive) {
    const btc = cost.rows.find((row) => row.id === "BTC");
    const tenK = cost.rows.map((row) => row.costBps.usd10k).filter((value): value is number => value !== null);
    chapters.push({
      id: "liquidity",
      subject: "Liquidity",
      title: btc?.costBps.usd1m != null ? `A one-million-dollar market order on BTC costs about ${bp(btc.costBps.usd1m)} basis points of slippage.` : `A one-million-dollar market order costs between ${bp(cost.cheapest.costBps)} and ${bp(cost.mostExpensive.costBps)} basis points of slippage.`,
      text:
        `Among the ${count(cost.rows.length)} largest markets, a $1M market order is cheapest on ${text(cost.cheapest.id)}, at ${bp(cost.cheapest.costBps)} basis points, and most expensive on ${text(cost.mostExpensive.id)}, at ${bp(cost.mostExpensive.costBps)} basis points.` +
        (tenK.length > 0 ? ` A $10K order costs under ${count(Math.ceil(Math.max(...tenK)))} basis points on all ${count(cost.rows.length)}.` : ""),
    });
  }

  if (liquidations && liquidations.long.count + liquidations.short.count > 0) {
    const total = liquidations.long.volumeUsd + liquidations.short.volumeUsd;
    const events = liquidations.long.count + liquidations.short.count;
    type Bucket = NonNullable<typeof liquidations.buckets>[number];
    const heaviest = liquidations.buckets?.reduce<Bucket | null>((a, b) => (a === null || b.longUsd + b.shortUsd > a.longUsd + a.shortUsd ? b : a), null);
    chapters.push({
      id: "liquidations",
      subject: "Liquidations",
      title: `${usd(total)} was liquidated in the last 24 hours across ${count(events)} liquidations, ${share(liquidations.long.share)} of it on longs.${liquidations.topCoin ? ` The most liquidated market was ${text(liquidations.topCoin.coin)}.` : ""}`,
      text:
        (heaviest ? `The heaviest half hour started at ${formatReadTime(heaviest.t, "stamp")}, with ${usd(heaviest.longUsd + heaviest.shortUsd)} liquidated. ` : "") +
        (liquidations.topCoin ? `${text(liquidations.topCoin.coin)} accounts for ${usd(liquidations.topCoin.volumeUsd)} of the total. ` : "") +
        `Liquidations exclude the liquidator rows that carry no amount, and the ${count(liquidations.unsided.count)} rows that carry no side.` +
        (isFeedLate(overview.liquidations.reasons) ? ` ${feedLabel(overview.liquidations.reasons, liquidations.lastEventAt)}: the window holds nothing recorded after it.` : ""),
    });
  }

  if (twap && ribbon?.twap) {
    chapters.push({
      id: "twap",
      subject: "TWAP orders",
      title: `${count(ribbon.twap.started)} TWAP orders started in ${count(ribbon.twap.hours)} hours and executed ${usd(ribbon.twap.executedUsd)}.`,
      text: `${count(twap.running)} orders were still running at the time of reading; the source reports no executed amount for them until they end. On the ${count(twap.orders)} finished or stopped orders on perpetuals, the ten largest markets are shown here.`,
    });
  }

  if (dexes?.atCap && dexes.atCap.count > 0) {
    const hip3 = dexes.atCap.markets.filter((id) => id.includes(":")).length;
    chapters.push({
      id: "caps",
      subject: "Open interest caps",
      title: `${count(dexes.atCap.count)} tradable markets sit at their open interest cap${dexes.atCap.complete ? "" : " or more"}.`,
      text: hip3 > 0 ? `${count(hip3)} of them are HIP-3 markets.` : `All ${count(dexes.atCap.count)} are native markets; none of the ${count(dexes.activeDexes)} active HIP-3 DEXs reports a market at its cap.`,
    });
  }

  if (revenue && revenue.daily.length > 0) {
    chapters.push({
      id: "fees",
      subject: "Fees paid",
      title: `Hyperliquid collected ${usd(revenue.fees24hUsd)} in fees over the last 24 hours${revenue.vsPrev7d === null ? "" : `; the last 7 days are ${pctMove(revenue.vsPrev7d)} on the 7 before`}.`,
      text: `These are fees paid by traders, not revenue to the protocol or to holders. ${revenue.perpUsd === null ? "" : `Perpetuals account for ${usd(revenue.perpUsd)} and spot for ${usd(revenue.spotUsd)}. `}The bars are UTC days; the figure above is a rolling 24 hours.`,
    });
  }

  // The part a chapter opens, in the order of the screen: the first chapter present of each part.
  const opened = new Set<string>();
  for (const chapter of chapters) {
    const part = PARTS[chapter.id];
    if (part && !opened.has(part)) {
      chapter.part = part;
      opened.add(part);
    }
  }

  const prices = chapters.find((chapter) => chapter.id === "prices");
  const title = moves && moves.all.markets > 0 ? `Prices ${moves.down >= moves.up ? "fell" : "rose"} on ${count(moves.down >= moves.up ? moves.down : moves.up)} of ${count(moves.all.markets)} perpetual markets in 24 hours` : (prices?.title ?? chapters[0]?.title ?? "Perpetuals overview");
  return { title, deck: "Every perpetual market on Hyperliquid, native and HIP-3, over the last 24 hours: how much, what moves, where, and the risk.", chapters };
}
