"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotDayPoint, SpotOverview } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { changeText, dateText, pctText } from "../../../hip3/shared/labels";
import { Bars } from "../../../hip4/shared/Bars";
import { spotDoor } from "../../shared/doors";
import { FillHeight } from "../../shared/FillHeight";
import { blockNote } from "../../shared/reasons";
import { DAY_RANGES, dayFacts, dayTotal, type DayRange } from "../model";
import type { SpotRead } from "../read";

const pick = (answer: SpotOverview) => answer.days;
const EXPECTED = ["hyperliquid"] as const;
const OPTIONS = DAY_RANGES.map(({ value, label }) => ({ value, label }));
/** The least height of the chart; it takes what the panel beside it leaves. */
const CHART_MIN = 220;
/** The chart of a Capture image. */
const CHART_IMAGE = 200;

function dayTip(point: SpotDayPoint) {
  return (
    <>
      <TipTitle>{`${dateText(point.at)}, UTC day`}</TipTitle>
      <TipLine>
        <TipFigure label="HYPE/USDC" value={formatUsdFigure(point.hypeUsdc)} />
        <TipFigure label="Other pairs" value={formatUsdFigure(point.others)} />
      </TipLine>
      <TipLine>
        <TipFigure label="Total" value={formatUsdFigure(dayTotal(point))} />
      </TipLine>
    </>
  );
}

const swatch = (className: string, label: string) => (
  <span className="flex items-center gap-1.5 whitespace-nowrap">
    <i aria-hidden className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] ${className}`} />
    {label}
  </span>
);

/**
 * The volume of the whole spot market per complete UTC day, HYPE/USDC apart from the other pairs, over 7 or 30 days (the
 * switch reads nothing). While some pairs have no candle yet the panel says how many it holds and gives no total.
 */
export function DaysPanel({ read }: { read: SpotRead }) {
  const [range, setRange] = useState<DayRange>("30d");
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.days ?? null;
  const data = block?.data ?? null;
  const facts = data ? dayFacts(data, DAY_RANGES.find((entry) => entry.value === range)?.days ?? 30) : null;
  const points = facts?.points ?? [];
  const window = `${formatCount(points.length)} days`;
  const held = data ? `${formatCount(data.pairsRead)} of ${formatCount(data.pairsTotal)}` : "";
  const note = block ? blockNote(block) : null;
  const claim = facts?.last
    ? `${facts.complete ? "Spot pairs" : `The ${held} spot pairs held`} traded ${formatUsdFigure(dayTotal(facts.last))} on ${formatUtcDay(facts.last.at)}, the last complete day.`
    : undefined;

  return (
    <Panel
      id="spot-days"
      title="Volume by day"
      suffix={data ? window : "per UTC day"}
      control={<PanelSegment label="Range of the days" options={OPTIONS} value={range} onChange={setRange} />}
      capture={{ filename: "spot-volume-by-day", claim }}
      figures={
        data &&
        facts?.last && (
          <Figures>
            {facts.total !== null ? <Figure label={`Total, ${window}`} value={formatUsdFigure(facts.total)} sub="all pairs" /> : <Figure label="Pairs held" value={held} sub="no total given" />}
            <Figure label="Last full day" size="sm" value={formatUsdFigure(dayTotal(facts.last))} sub={`${formatUtcDay(facts.last.at)}, UTC`} />
            <Figure label="HYPE/USDC share" size="sm" value={facts.hypeShare === null ? <NoData reason="There is no volume to take a share of" /> : pctText(facts.hypeShare)} sub={window} />
            {facts.weekChange !== null && <Figure label="Last 7 days" size="sm" tone={facts.weekChange > 0 ? "up" : facts.weekChange < 0 ? "down" : "neutral"} value={changeText(facts.weekChange)} sub="vs the 7 before" />}
          </Figures>
        )
      }
      legend={
        <Legend>
          {swatch("bg-series-1", "HYPE/USDC")}
          {swatch("bg-series-5", "Other pairs")}
          {note && <span>{note}</span>}
        </Legend>
      }
      door={spotDoor("Markets")}
      skeleton="block"
      reserveHeight={260}
      emptyLabel="No day held yet"
      {...state}
    >
      <FillHeight min={CHART_MIN} image={CHART_IMAGE}>
        {(height) => (
          <Bars
            label={`Spot volume per UTC day over ${window}`}
            from="end"
            // On a phone two words of the axis would touch at the end of a month of days: one in ten is written.
            minEvery={phone && points.length > 7 ? 10 : 1}
            height={height}
            bars={points.map((point) => ({
              key: String(point.at),
              value: dayTotal(point),
              parts: [
                { value: point.hypeUsdc, className: "fill-series-1" },
                { value: point.others, className: "fill-series-5" },
              ],
            }))}
            axisText={(value) => formatUsdAxis(value)}
            slotText={(index) => formatUtcDay(points[index]?.at ?? 0)}
            tip={(index) => (points[index] ? dayTip(points[index]) : null)}
          />
        )}
      </FillHeight>
    </Panel>
  );
}
