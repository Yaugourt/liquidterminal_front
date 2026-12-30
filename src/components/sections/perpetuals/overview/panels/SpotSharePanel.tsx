"use client";

import { useMemo } from "react";
import { LineChart } from "@/components/socle/charts/LineChart";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { SourceId } from "@/components/socle/sources";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct, formatPoints, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOverview } from "@/services/perps";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { MIN_SHARE_DAYS, spotShare } from "../charts-model";
import type { OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["hypedexer", "liquidterminal"];
const pick = (overview: PerpsOverview) => overview.revenue;
const share = (value: number | null | undefined) => formatPct(value, { decimals: 1, fallback: "n/a" });
/** A mark of the axis every this many days. */
const MARK_EVERY = 7;

/**
 * "Spot share of fees": of the fees of each UTC day, the part paid on spot, over the 30 days "Fees paid" draws. Its
 * bars show the total only, and a total that moves says nothing of which side moved it.
 */
export function SpotSharePanel({ read }: { read: OverviewRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.revenue.data ?? null;
  const facts = useMemo(() => (block ? spotShare(block) : null), [block]);
  const tooFew = facts !== null && facts.present < MIN_SHARE_DAYS;
  const drawn = facts !== null && !tooFew;
  const marks = useMemo(() => (facts ? facts.days.flatMap((entry, index) => ((facts.days.length - 1 - index) % MARK_EVERY === 0 ? [{ index, label: formatUtcDay(entry.day) }] : [])) : []), [facts]);

  return (
    <Panel
      id="perps-spot-share"
      title="Spot share of fees"
      suffix="by UTC day"
      emptyLabel={`Fewer than ${MIN_SHARE_DAYS} days with a spot figure`}
      capture={{
        filename: "hyperliquid-spot-share-of-fees",
        claim: drawn && facts.first && facts.last ? `Spot paid ${share(facts.last.share)} of Hyperliquid's fees on ${formatUtcDay(facts.last.day)}, against ${share(facts.first.share)} on ${formatUtcDay(facts.first.day)}.` : undefined,
      }}
      figures={
        drawn && (
          <Figures>
            <Figure label="Last full day" value={share(facts.last?.share)} sub={facts.last ? formatUtcDay(facts.last.day) : ""} />
            <Figure size="sm" label="Change" value={facts.change === null ? "n/a" : `${formatPoints(facts.change * 100, { signed: true })} pts`} sub={facts.first ? `since ${formatUtcDay(facts.first.day)}` : ""} />
            <Figure size="sm" label="Highest" value={share(facts.highest?.share)} sub={facts.highest ? formatUtcDay(facts.highest.day) : ""} />
            <Figure size="sm" label="Lowest" value={share(facts.lowest?.share)} sub={facts.lowest ? formatUtcDay(facts.lowest.day) : ""} />
          </Figures>
        )
      }
      legend={
        drawn && (
          <>
            <Legend items={[{ label: "Spot fees over all fees of the day" }]} />
            <Legend items={[{ label: `${formatCount(facts.present)} of ${formatCount(facts.days.length)} days, the running one left out` }]} />
            {facts.present < facts.days.length && <Legend items={[{ label: "Gap: no reading or no spot figure" }]} />}
            {facts.nearest > 0 && <Legend items={[{ label: `${formatCount(facts.nearest)} days read more than 10 minutes from 00:00 UTC` }]} />}
            <Legend items={[{ label: "Scale fitted to the window" }]} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={200}
      {...state}
      status={tooFew ? "empty" : state.status}
    >
      {drawn && (
        <ChartFill height={200}>
          {(height) => (
            <LineChart
              values={facts.days.map((entry) => (entry.share === null ? null : entry.share * 100))}
              marks={marks}
              height={height}
              scale="fit"
              formatValue={(value) => `${Number.isInteger(value) ? value : value.toFixed(1)}%`}
              label={`Spot share of Hyperliquid fees by UTC day over ${facts.days.length} days`}
              describe={(index) => `${formatUtcDay(facts.days[index].day)}, ${facts.days[index].share === null ? "no figure" : share(facts.days[index].share)}`}
              tip={(index) => {
                const entry = facts.days[index];
                return (
                  <>
                    <TipTitle>{formatUtcDay(entry.day)}</TipTitle>
                    <TipLine>
                      <TipFigure label="Spot share" value={entry.share === null ? "no figure" : share(entry.share)} />
                    </TipLine>
                    {entry.reading && (
                      <TipLine>
                        <TipFigure label="Spot" value={formatUsdFigure(entry.reading.spot, { fallback: "n/a" })} />
                        <TipFigure label="All fees" value={formatUsdFigure(entry.reading.fees)} />
                      </TipLine>
                    )}
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
