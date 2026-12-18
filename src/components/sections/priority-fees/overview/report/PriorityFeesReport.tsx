"use client";

import { PageSection } from "@/components/common";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { SOURCES } from "@/components/socle/sources";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PriorityFeesOverview } from "@/services/priority-fees";
import { createSourceList, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { countText, dailyMedian, hypeText, newestReadAt, payerSplit, shareText, spearman, usdText } from "../model";
import { spanWords } from "../panels/GlancePanel";

const at = (ms: number | null) => (ms === null ? "" : `, read ${formatUtcDay(ms)} ${formatUtcClock(ms)} UTC`);

interface Chapter {
  id: string;
  subject: string;
  title: string;
  text: string;
}

/**
 * The Report of the Priority fees Overview: the same answer written as findings. Each chapter is written only from a
 * block the back could read; a missing block leaves its chapter out. The title never carries the BTC relation: it is a
 * finding with its coefficient, a rank correlation over the days read, not a cause.
 */
export function PriorityFeesReport({ data, onRetry }: { data: PriorityFeesOverview; onRetry: () => void }) {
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
    chapters.push({ id: "payers", subject: "Payers", title: `The top 10 addresses paid ${shareText(split.top10Share)} of it`, text: `${countText(w.payers)} addresses paid. The first paid ${shareText(split.firstShare)} of the HYPE of the window, ranks 11 to 100 ${shareText(split.restShare)}, every other address ${shareText(split.othersShare)}. Addresses are not people. Source ${n}.` });
  }
  if (daily && daily.days.length > 0) {
    const n = sources.cite("daily", `${indexer}, order priority burned per UTC day${at(data.daily.readAt)}.`);
    const full = daily.days.filter((d) => !d.partial);
    const median = dailyMedian(daily.days);
    const peak = full.reduce((p, d) => (d.hype > p.hype ? d : p), full[0] ?? daily.days[0]);
    chapters.push({ id: "days", subject: "Over time", title: `A median day burns ${hypeText(median)} HYPE`, text: `Over the ${countText(full.length)} full days served, from ${formatUtcDay(full[0]?.day ?? daily.days[0].day)} to ${formatUtcDay(full[full.length - 1]?.day ?? daily.days[0].day)}, the median day burned ${hypeText(median)} HYPE and the largest, ${formatUtcDay(peak.day)}, ${hypeText(peak.hype)} HYPE. Source ${n}.` });
    const pairs = full.filter((d) => d.btcRange !== null);
    const rho = spearman(
      pairs.map((d) => d.hype),
      pairs.map((d) => d.btcRange as number)
    );
    if (rho !== null) {
      const m = sources.cite("candles", `${SOURCES.hyperliquid.label}, daily candles of the BTC perpetual and of HYPE spot${at(data.daily.readAt)}.`);
      chapters.push({ id: "btc", subject: "Finding", title: `${rho >= 0.3 ? "The burn moves with" : rho <= -0.3 ? "The burn moves against" : "The burn barely follows"} the BTC range (Spearman ${rho.toFixed(2)})`, text: `On the ${countText(pairs.length)} days with both figures, the rank correlation between the HYPE burned and the daily range of BTC is ${rho.toFixed(2)}. It is a relation over the days read, not a cause. Sources ${n} and ${m}.` });
    }
  }
  if (gossip) {
    const n = sources.cite("gossip", `${indexer}, stored readings of the gossip auctions${at(data.gossipCycles.readAt)}.`);
    chapters.push({ id: "gossip", subject: "Gossip priority", title: `Gossip auctions burned at least ${hypeText(gossip.burned)} HYPE`, text: `${countText(gossip.auctions)} gossip auctions started ${spanWords(gossip.from, gossip.to)} and ended. ${countText(gossip.unpriced)} have no stored closing price and add nothing, so the figure is a floor. It is another mechanism than the order priority and is never added to it. Source ${n}.` });
  }
  if (chapters.length === 0) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No figure to report" />;

  const lead = chapters[0];
  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker="Priority fees · Overview" title={lead.title} deck="Order priority and gossip priority, both burned in HYPE, read apart." readAt={new Date(readAt)} findings={chapters.map((c) => ({ id: `report-${c.id}`, text: c.title }))} sources={sources.list()}>
        {chapters.map((c, i) => (
          <ReportChapter key={c.id} id={`report-${c.id}`} n={i + 1} subject={c.subject} title={c.title}>
            <p>{c.text}</p>
          </ReportChapter>
        ))}
        <section aria-label="Method" className="mt-10 border-t-2 border-text-primary pt-5">
          <h3 className="mb-1 text-[15px] font-semibold leading-6">Method</h3>
          <div className="max-w-[72ch] space-y-3 text-[14px] leading-[22px] text-text-secondary">
            <p>Order priority: the HYPE paid by the fills that paid a priority fee, summed by the data source. Whether a resting order that paid without filling is counted is to verify. Dollar figures are estimates at the HYPE price of the read or the close of the day.</p>
            <p>Gossip priority: each auction is priced once, at the closing price the source stored; its winner is the IP the next auction of the same slot names. IPs are masked.</p>
          </div>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
