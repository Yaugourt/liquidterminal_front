"use client";

import { useCallback, useMemo } from "react";
import { LineChart } from "@/components/socle/charts/LineChart";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { PanelStatus } from "@/components/socle/panel-state";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct, formatPoints, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { usePerpsOiScopeHistoryOnce, type PerpsOiHistory } from "@/services/perps";
import { hourText } from "../../shared/labels";
import { useReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { hip3Share, MIN_SHARE_HOURS } from "../charts-model";
import { DEFAULT_HOURS, historyIsWarming, historyMarks, windowWords } from "../model";

const SOURCES = ["hyperliquid", "liquidterminal"] as const;
const pick = (answer: PerpsOiHistory) => answer.series;
/** The worst of the two reads is what the panel is. */
const SEVERITY: Record<PanelStatus, number> = { error: 5, loading: 4, empty: 3, stale: 2, partial: 1, ready: 0 };
const share = (value: number | null) => formatPct(value, { decimals: 1, fallback: "" });
const range = ([least, most]: [number, number]) => (least === most ? formatCount(most) : `${formatCount(least)} to ${formatCount(most)}`);

/**
 * "HIP-3 share of open interest": the HIP-3 series over the native and HIP-3 series together, hour by hour over
 * seven days. It is the one panel that reads those two perimeters, so the page mounts it only when it comes on
 * screen, and it reads them once. The series sum the markets with an hourly history, and the panel says how many.
 */
export function Hip3SharePanel() {
  const native = useReadState(usePerpsOiScopeHistoryOnce("native", DEFAULT_HOURS));
  const hip3 = useReadState(usePerpsOiScopeHistoryOnce("hip3", DEFAULT_HOURS));
  const nativeState = useBlockPanel(native, pick, { expected: SOURCES });
  const hip3State = useBlockPanel(hip3, pick, { expected: SOURCES });
  const nativeSeries = native.data?.series.data ?? null;
  const hip3Series = hip3.data?.series.data ?? null;
  const facts = useMemo(() => (nativeSeries && hip3Series ? hip3Share(nativeSeries, hip3Series) : null), [nativeSeries, hip3Series]);
  const marks = useMemo(() => (facts ? historyMarks(facts.times, DEFAULT_HOURS).map((mark) => ({ index: mark.index, label: mark.clock ? formatUtcClock(mark.time) : formatUtcDay(mark.time) })) : []), [facts]);
  const warming = [native, hip3].some((read) => read.data?.series.status === "unavailable" && historyIsWarming(read.data.series.reasons));
  const worst = SEVERITY[nativeState.status] >= SEVERITY[hip3State.status] ? nativeState : hip3State;
  const reads = [nativeState.readAt, hip3State.readAt].flatMap((at) => (at === null ? [] : [at]));
  const tooFew = facts !== null && facts.present < MIN_SHARE_HOURS;
  const status: PanelStatus = warming || tooFew ? "empty" : worst.status;
  const retry = useCallback(() => {
    native.refetch();
    hip3.refetch();
  }, [native, hip3]);
  const words = windowWords(DEFAULT_HOURS);
  const drawn = facts !== null && !tooFew;
  // The hours held can start well after the window does: a change is said from the first of them.
  const since = facts?.first ? `since ${hourText(facts.first.time)}` : "";

  return (
    <Panel
      id="perps-oi-hip3-share"
      title="HIP-3 share of open interest"
      suffix={`hourly, ${words}`}
      emptyLabel={warming ? "Building the history" : `Fewer than ${MIN_SHARE_HOURS} hours of both perimeters`}
      capture={{
        filename: "open-interest-hip3-share",
        claim: facts?.first && facts.last && drawn ? `Among markets with an hourly history, HIP-3 went from ${share(facts.first.share)} to ${share(facts.last.share)} of open interest ${since}.` : undefined,
      }}
      figures={
        drawn && (
          <Figures>
            <Figure label="Last point" value={share(facts.last?.share ?? null)} sub={facts.last ? hourText(facts.last.time) : ""} />
            <Figure size="sm" label="Change" value={facts.change === null ? "" : `${formatPoints(facts.change * 100, { signed: true })} pts`} sub={since} />
            <Figure size="sm" label="Highest" value={share(facts.highest?.share ?? null)} sub={facts.highest ? hourText(facts.highest.time) : ""} />
            <Figure size="sm" label="Lowest" value={share(facts.lowest?.share ?? null)} sub={facts.lowest ? hourText(facts.lowest.time) : ""} />
          </Figures>
        )
      }
      legend={
        drawn && (
          <>
            <Legend items={[{ label: "HIP-3 over native plus HIP-3 open interest" }]} />
            {facts.markets && <Legend items={[{ label: `Markets with an hourly history: ${range(facts.markets.hip3)} HIP-3, ${range(facts.markets.native)} native` }]} />}
            <Legend items={[{ label: `${formatCount(facts.present)} of ${formatCount(facts.times.length)} hours, a gap where one side is missing` }]} />
            <Legend items={[{ label: "Scale fitted to the window" }]} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={220}
      source={worst.source}
      readAt={reads.length ? Math.min(...reads) : null}
      status={status}
      onRetry={retry}
    >
      {drawn && (
        <ChartFill height={220}>
          {(height) => (
            <LineChart
              values={facts.shares.map((value) => (value === null ? null : value * 100))}
              marks={marks}
              height={height}
              scale="fit"
              formatValue={(value) => `${Number.isInteger(value) ? value : value.toFixed(1)}%`}
              label={`HIP-3 share of open interest, hourly, over ${words}`}
              describe={(index) => `${hourText(facts.times[index])}, ${facts.shares[index] === null ? "no figure" : share(facts.shares[index])}`}
              tip={(index) => (
                <>
                  <TipTitle>{hourText(facts.times[index])}</TipTitle>
                  <TipLine>
                    <TipFigure label="HIP-3 share" value={facts.shares[index] === null ? "no figure this hour" : share(facts.shares[index])} />
                  </TipLine>
                  <TipLine>
                    <TipFigure label="HIP-3" value={formatUsdFigure(facts.hip3Usd[index], { fallback: "n/a" })} />
                    <TipFigure label="Native" value={formatUsdFigure(facts.nativeUsd[index], { fallback: "n/a" })} />
                  </TipLine>
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
