"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PriorityFeesOverview } from "@/services/priority-fees";
import { Key } from "../../../hype/shared/ink";
import { LinesChart } from "../../../hype/shared/LinesChart";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { EvenFill } from "../../shared/Twin";
import { runningBurn, TOTAL_RECENT, type RunningBurn } from "../charts-model";
import { countText, hypeText, shareText, usdText } from "../model";
import type { PfRead } from "../read";

const EXPECTED = ["hypedexer", "hyperliquid"] as const;
const pick = (answer: PriorityFeesOverview) => answer.daily;

/** The HYPE burned so far, day after day from the first one served. */
export function RunningBurnChart({ burn, height }: { burn: RunningBurn; height: number }) {
  const { days, totalUsd } = burn;
  return (
    <div data-chart="pf-total">
      <LinesChart
        days={days.map((day) => day.day)}
        series={[{ id: "total", ink: "white", values: days.map((day) => day.total) }]}
        scale="zero"
        axisText={(tick) => (tick >= 1000 ? `${tick / 1000}K` : String(tick))}
        describe={(index) => `${formatUtcDay(days[index].day)}: ${hypeText(days[index].total)} HYPE burned so far`}
        tip={(index) => (
          <>
            <TipTitle>{formatUtcDay(days[index].day)}</TipTitle>
            <TipLine><TipFigure label="So far" value={`${hypeText(days[index].total)} HYPE`} /></TipLine>
            {totalUsd !== null && <TipLine><TipFigure label="Dollars, est." value={usdText(days[index].totalUsd)} /></TipLine>}
            <TipLine>{days[index].hype === null ? "This day was not served" : <TipFigure label="That day" value={`${hypeText(days[index].hype)} HYPE`} />}</TipLine>
          </>
        )}
        label={`HYPE burned as order priority, added up from ${formatUtcDay(days[0].day)} to ${formatUtcDay(days[days.length - 1].day)}`}
        height={height}
      />
    </div>
  );
}

/** How much has the order priority burned in all? The days of the daily block, added up. */
export function TotalPanel({ read, height }: { read: PfRead; height: number }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => runningBurn(data.days) === null });
  const daily = read.data?.daily.data ?? null;
  const burn = useMemo(() => (daily ? runningBurn(daily.days) : null), [daily]);
  return (
    <Panel
      id="pf-total"
      title="How much has it burned in all?"
      suffix={burn && !phone ? "order priority" : undefined}
      capture={{ filename: "priority-burned-in-all" }}
      figures={
        burn && (
          <Figures>
            <Figure label={`HYPE since ${formatUtcDay(burn.days[0].day)}`} value={hypeText(burn.total)} sub={`${countText(burn.days.length - burn.missing)} full days`} />
            <Figure label="Dollars, est." size="sm" value={burn.totalUsd === null ? <NoData reason="A day has no close of HYPE" /> : usdText(burn.totalUsd)} sub="each day at its close" />
            <Figure label={`In the last ${TOTAL_RECENT} days`} size="sm" value={shareText(burn.total > 0 ? burn.recent / burn.total : null)} sub={`${hypeText(burn.recent)} HYPE`} />
          </Figures>
        )
      }
      legend={
        burn && (
          <>
            <Key ink="white">HYPE burned since the first day the source serves</Key>
            {burn.missing > 0 && <Key>{`${countText(burn.missing)} ${burn.missing === 1 ? "day" : "days"} not served: the total is a floor`}</Key>}
            <Key>The running day and the gossip auctions are not in it</Key>
          </>
        )
      }
      emptyLabel="Too few full days"
      skeleton="block"
      reserveHeight={height}
      {...state}
    >
      {burn && <EvenFill height={height}>{(tall) => <RunningBurnChart burn={burn} height={tall} />}</EvenFill>}
    </Panel>
  );
}
