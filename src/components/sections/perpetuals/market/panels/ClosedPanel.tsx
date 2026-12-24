"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { SplitBar } from "@/components/socle/SplitBar";
import { formatDuration } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketClosedData, PerpsMarket } from "@/services/perps";
import { StatusLine } from "../../shared/checkup/StatusLine";
import { directionTone } from "../../shared/cells";
import type { ReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { doorToTab, marketText } from "../../shared/labels";
import { closedFacts } from "../model";

const pick = (answer: PerpsMarket) => answer.closed;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: MarketClosedData) => data.summary.totalTrades === 0;

const toneOf = (value: number) => directionTone(value) ?? "neutral";

/**
 * The round trips traders closed on this market, over all time: how many, the net result before fees, the fees, the
 * volume, the average hold and how the longs and the shorts did. A closed trade is a position taken and closed,
 * whatever its size. The page mounts this panel only when the back serves the block: it is off for the public by
 * default, and a block that is off is not a panel with a message.
 */
export function ClosedPanel({ read, market }: { read: ReadState<PerpsMarket>; market: string }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.closed.data ?? null;
  const facts = useMemo(() => (data ? closedFacts(data) : null), [data]);
  const claim = facts ? `${formatCount(facts.trades)} round trips closed on ${marketText(market)} over all time with a net result of ${formatUsdFigure(facts.pnlUsd, { signed: true })}.` : undefined;

  if (data && isEmpty(data)) return <StatusLine title="No closed trade">{`No closed trade of ${marketText(market)} is on record.`}</StatusLine>;

  return (
    <Panel
      id="perps-mkt-closed"
      door={doorToTab("Order flow")}
      title="Closed trades"
      suffix="all time"
      capture={{ filename: "market-closed-trades", claim }}
      figures={
        facts && (
          <Figures>
            <Figure label="Closed trades" value={formatCount(facts.trades)} sub={facts.avgHoldS === null ? undefined : `${formatDuration(facts.avgHoldS)} average hold`} />
            <Figure size="sm" label="Net result" value={formatUsdFigure(facts.pnlUsd, { signed: true })} sub="before fees" tone={toneOf(facts.pnlUsd)} />
            <Figure size="sm" label="Fees" value={formatUsdFigure(facts.feesUsd)} sub={`on ${formatUsdFigure(facts.volumeUsd)} traded`} />
            <Figure size="sm" label="Longs" value={formatUsdFigure(facts.long.pnlUsd, { signed: true })} sub={`${formatCount(facts.long.count)} trades`} tone={toneOf(facts.long.pnlUsd)} />
            <Figure size="sm" label="Shorts" value={formatUsdFigure(facts.short.pnlUsd, { signed: true })} sub={`${formatCount(facts.short.count)} trades`} tone={toneOf(facts.short.pnlUsd)} />
          </Figures>
        )
      }
      legend={
        facts && (
          <>
            <Legend items={[{ label: "Long trades", tone: "native" }, { label: "Short trades", tone: "muted" }]} />
            <Legend items={[{ label: "All trades, whatever their size" }]} />
            {facts.avgPnlPct !== null && <Legend items={[{ label: `Average result ${formatPct(facts.avgPnlPct, { from: "percent", decimals: 2, signed: true })}, the provider's figure` }]} />}
          </>
        )
      }
      skeleton="kpis"
      skeletonSize={5}
      {...state}
    >
      {facts && facts.trades > 0 && (
        <div className="grid gap-2">
          <SplitBar
            parts={[
              { value: facts.long.count, tone: "native" },
              { value: facts.short.count, tone: "muted" },
            ]}
          />
          <span className="mono text-[12px] leading-4 text-text-secondary">{`${formatShare(facts.long.count, facts.trades)} long, ${formatShare(facts.short.count, facts.trades)} short, by number of trades`}</span>
        </div>
      )}
    </Panel>
  );
}
