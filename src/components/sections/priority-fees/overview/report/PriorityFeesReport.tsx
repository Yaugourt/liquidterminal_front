"use client";

import type { ReactNode } from "react";
import { PageSection } from "@/components/common";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { SOURCES } from "@/components/socle/sources";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PriorityFeesOverview } from "@/services/priority-fees";
import type { PayersDaily } from "@/services/priority-fees/payers-daily";
import { createSourceList, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { GossipCostsChart, slotInk } from "../panels/GossipCostsChart";
import { MovesChart } from "../panels/MovesChart";
import { PayersByDayCharts } from "../panels/PayersByDay";
import { UseCharts } from "../panels/UseCharts";
import { Key } from "../../../hype/shared/ink";
import { burnAndMoves, countText, dailyMedian, gossipPrices, hypeText, MOVE_RECENT, newestReadAt, payerSplit, priorityUse, shareText, unpricedWords, usdText } from "../model";
import { spanWords } from "../panels/GlancePanel";
import { freshText, payersDailyLine, PAYERS_WINDOW, withoutShare } from "../payers-daily";

const at = (ms: number | null) => (ms === null ? "" : `, read ${formatUtcDay(ms)} ${formatUtcClock(ms)} UTC`);

/** Days drawn in the Report; the screen has them all. */
const REPORT_DAYS = 10;

interface Chapter {
  id: string;
  subject: string;
  title: string;
  text: string;
  figure?: ReactNode;
}

/**
 * The Report of the Priority fees Overview: the same answer written as findings. Each chapter is written only from a
 * block the back could read; a missing block leaves its chapter out. The title never carries the BTC relation: it is a
 * finding with its coefficient, a rank correlation over the days read, not a cause.
 */
export function PriorityFeesReport({ data, payersDaily, onRetry }: { data: PriorityFeesOverview; payersDaily: PayersDaily | null; onRetry: () => void }) {
  const readAt = newestReadAt(data);
  if (readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No figure to report" />;
  const sources = createSourceList();
  const indexer = SOURCES.hypedexer.label;
  const chapters: Chapter[] = [];
  const w = data.window24h.data;
  const payers = data.payers24h.data;
  const daily = data.daily.data;
  const gossip = data.gossipCycles.data;

  if (w) {
    const n = sources.cite("window", `${indexer}, order priority and fills of the last 24 hours${at(data.window24h.readAt)}.`);
    const usd = w.hypeUsd === null ? "" : ` (about ${usdText(w.hype * w.hypeUsd)} at the HYPE price of the read, est.)`;
    const of = w.allFills ? `, ${shareText(w.fills / w.allFills)} of all fills` : "";
    chapters.push({ id: "burn", subject: "Order priority", title: `${hypeText(w.hype)} HYPE burned in 24 hours`, text: `${countText(w.fills)} fills paid an order priority fee in the last 24 hours${of}, for ${hypeText(w.hype)} HYPE${usd}. The largest fee of one fill was ${hypeText(w.largestFill)} HYPE. Source ${n}.` });
  }
  if (w && payers && w.hype > 0) {
    const n = sources.cite("payers", `${indexer}, ranking of the addresses by order priority paid, 24 hours${at(data.payers24h.readAt)}.`);
    const split = payerSplit(payers.rows, w.hype);
    const nextShare = split.top10Share !== null && split.firstShare !== null ? split.top10Share - split.firstShare : null;
    const parts = [
      { id: "first", label: "Rank 1", value: split.first, share: split.firstShare, tone: "hip3" as const },
      { id: "next", label: "Ranks 2 to 10", value: split.next, share: nextShare, tone: "hip3" as const },
      { id: "rest", label: "Ranks 11 to 100", value: split.rest, share: split.restShare, tone: "hip3" as const },
      { id: "others", label: "Every other address", value: split.others, share: split.othersShare, tone: "hip3" as const },
    ];
    chapters.push({
      id: "payers",
      subject: "Payers",
      title: `The top 10 addresses paid ${shareText(split.top10Share)} of it`,
      text: `${countText(w.payers)} addresses paid, and the 10 largest paid ${shareText(split.top10Share)} of the HYPE of the window. Addresses are not people. Source ${n}.`,
      figure: (
        <ReportFigure label="Figure 1" caption="HYPE of the window by rank of the payer, 24 hours" note="Order priority only, as a share of the HYPE of the window. Ranks come from the top 100 addresses the source serves.">
          <RankBar
            caption="HYPE paid by rank of the payer, 24 hours"
            head={["Rank", "", "HYPE", "Share"]}
            max={w.hype}
            rows={parts.map((p) => ({ id: p.id, label: p.label, segments: p.value > 0 ? [{ value: p.value, tone: p.tone }] : [], value: hypeText(p.value), share: shareText(p.share) }))}
          />
        </ReportFigure>
      ),
    });
  }
  if (daily && daily.days.length > 0) {
    const n = sources.cite("daily", `${indexer}, order priority burned per UTC day${at(data.daily.readAt)}.`);
    const full = daily.days.filter((d) => !d.partial);
    const median = dailyMedian(daily.days);
    const recent = full.slice(-REPORT_DAYS).reverse();
    const peak = full.reduce((p, d) => (d.hype > p.hype ? d : p), full[0] ?? daily.days[0]);
    chapters.push({ id: "days", subject: "Over time", title: `A median day burns ${hypeText(median)} HYPE`, text: `Over the ${countText(full.length)} full days served, from ${formatUtcDay(full[0]?.day ?? daily.days[0].day)} to ${formatUtcDay(full[full.length - 1]?.day ?? daily.days[0].day)}, the median day burned ${hypeText(median)} HYPE and the largest, ${formatUtcDay(peak.day)}, ${hypeText(peak.hype)} HYPE. Source ${n}.`,
      figure: recent.length > 1 && (
        <ReportFigure label="Figure 2" caption={`HYPE burned, the ${countText(recent.length)} latest full days`} note="Order priority, one bar per UTC day, newest first, on one scale. The running day is left out.">
          <RankBar caption="HYPE burned per UTC day" head={["Day", "", "HYPE"]} rows={recent.map((d) => ({ id: d.day, label: formatUtcDay(d.day), segments: d.hype > 0 ? [{ value: d.hype, tone: "hip3" as const }] : [], value: hypeText(d.hype) }))} />
        </ReportFigure>
      ),
    });
    const moves = burnAndMoves(daily.days);
    const rho = moves?.rho ?? null;
    if (moves && rho !== null) {
      const m = sources.cite("candles", `${SOURCES.hyperliquid.label}, daily candles of the BTC perpetual and of HYPE spot${at(data.daily.readAt)}.`);
      chapters.push({ id: "btc", subject: "Finding", title: `${rho >= 0.3 ? "The burn moves with" : rho <= -0.3 ? "The burn moves against" : "The burn barely follows"} the BTC range (Spearman ${rho.toFixed(2)})`, text: `Over the ${countText(moves.days.length)} latest full days, the third where BTC moved least burned a median of ${hypeText(moves.calm.hype)} HYPE a day; the third where it moved most, ${hypeText(moves.wild.hype)}. The two move together over the days read: it is not a cause. Sources ${n} and ${m}.`,
        figure: (
          <ReportFigure label="Figure 3" caption={`HYPE burned and range of BTC, the ${countText(moves.days.length)} latest full days`} note={`One dot per UTC day, the latest ${MOVE_RECENT} in blue. Range: high minus low, over the open. Both scales grow by ratio.`}>
            <MovesChart moves={moves} height={320} />
          </ReportFigure>
        ),
      });
    }
    const use = priorityUse(daily.days);
    if (use) {
      chapters.push({ id: "use", subject: "How common it is", title: `${shareText(use.latest.share)} of the fills pay priority on a median day`, text: `Over the latest ${use.latest.days} full days with a count, a median day has ${shareText(use.latest.share)} of the fills paying an order priority and ${countText(use.latest.payers)} addresses.${use.first ? ` Over the first ${use.first.days} days counted, from ${formatUtcDay(use.days[0].day)}, it was ${shareText(use.first.share)} and ${countText(use.first.payers)}.` : ""} The highest share is ${shareText(use.highest.share)}, on ${formatUtcDay(use.highest.day)}.${use.notCounted > 0 ? ` ${use.notCounted} ${use.notCounted === 1 ? "day has" : "days have"} no count and are in no figure.` : ""} Source ${n}.`,
        figure: (
          <ReportFigure label="Figure 4" caption={`Fills and addresses that pay, ${formatUtcDay(use.days[0].day)} to ${formatUtcDay(use.last.day)}`} note={`One value per full UTC day.${use.notCounted > 0 ? " The lines are broken where a day has no count." : ""}`}>
            <UseCharts use={use} height={140} />
          </ReportFigure>
        ),
      });
    }
  }
  // Drawn from the same number of days as on the screen: nothing collected, or too few days, has no chapter.
  const byDay = payersDailyLine(payersDaily) === null ? (payersDaily?.block.data ?? null) : null;
  if (byDay && byDay.summary.topTen !== null) {
    const n = sources.cite("payers-daily", `${indexer}, ranking of the payers read after the end of each UTC day, kept by ${SOURCES.liquidterminal.label}${at(payersDaily?.block.readAt ?? null)}.`);
    const { summary, limit, days, daysMissing } = byDay;
    chapters.push({
      id: "payers-daily",
      subject: "Payers over time",
      title: `Ten addresses pay ${shareText(summary.topTen)} of it on a median day`,
      text: `Over the ${summary.days} days kept${withoutShare(byDay) > 0 ? " with a share" : ""}, the largest payer pays ${shareText(summary.first)} on a median day.${summary.fresh === null ? "" : ` On a median day, ${freshText(summary.fresh)} of the ${limit} largest payers are in none of the rankings kept of the ${PAYERS_WINDOW} days before.`} Only the ${limit} largest of a day are ranked. Addresses are not people. Source ${n}.`,
      figure: (
        <ReportFigure label="Figure 5" caption={`The largest payers, ${formatUtcDay(days[0].day)} to ${formatUtcDay(days[days.length - 1].day)}`} note={`One value per full UTC day.${daysMissing > 0 ? ` ${daysMissing} ${daysMissing === 1 ? "day was" : "days were"} not kept: the lines are broken there.` : ""}`}>
          <PayersByDayCharts data={byDay} height={160} />
        </ReportFigure>
      ),
    });
  }
  if (gossip) {
    const n = sources.cite("gossip", `${indexer}, stored readings of the gossip auctions${at(data.gossipCycles.readAt)}.`);
    const prices = gossipPrices(gossip.costs);
    const without = prices ? unpricedWords(prices) : [];
    const perSlot = prices ? ` ${prices.slots.map((slot) => `The median auction of slot ${slot.slot} cost ${hypeText(slot.median)} HYPE, from ${hypeText(slot.lowest)} to ${hypeText(slot.highest)}.`).join(" ")}` : "";
    chapters.push({ id: "gossip", subject: "Gossip priority", title: `Gossip auctions burned at least ${hypeText(gossip.burned)} HYPE`, text: `${countText(gossip.auctions)} gossip auctions started ${spanWords(gossip.from, gossip.to)} and ended. ${countText(gossip.unpriced)} have no stored closing price and add nothing, so the figure is a floor.${perSlot} It is another mechanism than the order priority and is never added to it. Source ${n}.`,
      figure: prices && (
        <ReportFigure label={`Figure ${byDay ? 6 : 5}`} caption={`Price of each gossip auction started ${spanWords(prices.from, prices.to)}, in HYPE`} note={`One dot per auction, on a scale that grows by ratio. ${countText(prices.stored)} prices were stored by the source; ${countText(prices.recovered)} are a tenth of the start of the next auction of the slot, the rule of Hyperliquid.${without.length > 0 ? ` ${without.join(". ")}.` : ""}`}>
          <GossipCostsChart view={prices} height={260} />
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">{prices.slots.map((slot) => <Key key={slot.slot} ink={slotInk(slot.slot)}>{`Slot ${slot.slot}`}</Key>)}</div>
        </ReportFigure>
      ),
    });
  }
  if (chapters.length === 0) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No figure to report" />;

  const lead = chapters[0];
  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker="Priority fees · Overview" title={lead.title} deck="Order priority and gossip priority, both burned in HYPE, read apart." readAt={new Date(readAt)} findings={chapters.map((c) => ({ id: `report-${c.id}`, text: c.title }))} sources={sources.list()}>
        {chapters.map((c, i) => (
          <ReportChapter key={c.id} id={`report-${c.id}`} n={i + 1} subject={c.subject} title={c.title} figure={c.figure || undefined}>
            <p>{c.text}</p>
          </ReportChapter>
        ))}
        <section aria-label="Method" className="mt-10 border-t-2 border-text-primary pt-5">
          <h3 className="mb-1 text-[15px] font-semibold leading-6">Method</h3>
          <div className="max-w-[72ch] space-y-3 text-[14px] leading-[22px] text-text-secondary">
            <p>Order priority: the HYPE paid by the fills that paid a priority fee, summed by the data source. Whether a resting order that paid without filling is counted is to verify. Dollar figures are estimates at the HYPE price of the read or the close of the day.</p>
            <p>Gossip priority: the burn adds each auction once, at the closing price the source stored. The price of the others is a tenth of the start of the next auction of the slot, since Hyperliquid starts each one at 10 times the previous winning price; an auction sold to nobody has none. The winner is the IP the next auction names. IPs are masked.</p>
          </div>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
