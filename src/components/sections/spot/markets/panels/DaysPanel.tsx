"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars } from "@/components/socle/charts/Bars";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotMarkets, SpotMarketsDayPoint } from "@/services/spot";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dateText } from "../../../hip3/shared/labels";
import { FillHeight } from "../../shared/FillHeight";
import { shareText, volumeText } from "../../shared/labels";
import { Swatch } from "../../shared/marks";
import { blockNote } from "../../shared/reasons";
import { colouredPairs, DAY_RANGES, dayFacts, dayTotal, otherVolume, type DayRange, type PairSeries } from "../model";
import type { SpotMarketsRead } from "../read";
import { PairLinks } from "../../shared/TokenLink";

const pick = (answer: SpotMarkets) => answer.days;
const EXPECTED = ["hypedexer"] as const;
const OPTIONS = DAY_RANGES.map(({ value, label }) => ({ value, label }));
/** The least height of the chart; it takes what the panel beside it leaves. */
const CHART_MIN = 200;
/** The chart of a Capture image. */
const CHART_IMAGE = 200;
/** The colours of the pairs drawn one by one, in order; every other pair is the last one. */
const FILLS = ["fill-series-1", "fill-series-2", "fill-series-3", "fill-series-4"];
const SWATCHES = ["bg-series-1", "bg-series-2", "bg-series-3", "bg-series-4"];
const OTHER_FILL = "fill-series-5";

function dayTip(point: SpotMarketsDayPoint, coloured: readonly PairSeries[]) {
  return (
    <>
      <TipTitle>{`${dateText(point.at)}, UTC day`}</TipTitle>
      {coloured.map((pair) => (
        <TipLine key={pair.coin}>
          <TipFigure label={pair.name} value={volumeText(point.series[pair.index] ?? 0)} />
        </TipLine>
      ))}
      <TipLine>
        <TipFigure label="All other pairs" value={volumeText(otherVolume(point, coloured))} />
      </TipLine>
      <TipLine>
        <TipFigure label="Total" value={formatUsdFigure(dayTotal(point))} />
      </TipLine>
    </>
  );
}

/**
 * The volume of the spot market per complete UTC day, its largest pairs one by one and every other pair together, over
 * 7 or 30 days (the switch reads nothing).
 */
export function DaysPanel({ read }: { read: SpotMarketsRead }) {
  const [range, setRange] = useState<DayRange>("30d");
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.days ?? null;
  const data = block?.data ?? null;
  const facts = data ? dayFacts(data, DAY_RANGES.find((entry) => entry.value === range)?.days ?? 30) : null;
  const coloured = data ? colouredPairs(data) : [];
  const points = facts?.points ?? [];
  const window = `${formatCount(points.length)} days`;
  const note = block ? blockNote(block) : null;
  const whose = facts?.complete === false ? "of the pairs held" : "of spot volume";
  const claim =
    facts?.last && facts.lead
      ? `${facts.complete ? "Spot pairs" : `The ${formatCount(data?.pairsRead)} spot pairs held`} traded ${formatUsdFigure(dayTotal(facts.last))} on ${formatUtcDay(facts.last.at)}; ${facts.lead.name} made ${shareText(facts.lead.share)} ${whose} over ${window}.`
      : undefined;

  return (
    <Panel
      id="spot-markets-days"
      title="Volume by pair"
      suffix={data ? window : "per UTC day"}
      control={<PanelSegment label="Range of the days" options={OPTIONS} value={range} onChange={setRange} />}
      capture={{ filename: "spot-volume-by-pair", claim }}
      figures={
        data &&
        facts?.last &&
        facts.busiest && (
          <Figures>
            <Figure label="Last full day" value={formatUsdFigure(dayTotal(facts.last))} sub={`${formatUtcDay(facts.last.at)}, UTC`} />
            {facts.lead && <Figure label="Largest pair" size="sm" word value={<PairLinks pair={facts.lead.pair} />} sub={`${shareText(facts.lead.share)} ${whose}, ${window}`} />}
            <Figure label="Busiest day" size="sm" value={formatUsdFigure(dayTotal(facts.busiest))} sub={`${formatUtcDay(facts.busiest.at)}, UTC`} />
            {!facts.complete && <Figure label="Pairs held" size="sm" value={`${formatCount(data.pairsRead)} of ${formatCount(data.pairsTotal)}`} sub="days are of those" />}
          </Figures>
        )
      }
      legend={
        data && (
          <Legend>
            {coloured.map((pair, index) => (
              <Swatch key={pair.coin} className={SWATCHES[index]} label={<PairLinks pair={pair.pair} />} />
            ))}
            <Swatch className="bg-series-5" label="All other pairs" />
            <span>{`Colours: the ${formatCount(coloured.length)} largest pairs of the last ${formatCount(data.points.length)} days`}</span>
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={260}
      emptyLabel="No day held yet"
      {...state}
    >
      <FillHeight min={CHART_MIN} image={CHART_IMAGE}>
        {(height) => (
          <Bars
            label={`Spot volume per UTC day over ${window}, by pair`}
            from="end"
            // On a phone two words of the axis would touch at the end of a month of days: one in ten is written.
            minEvery={phone && points.length > 7 ? 10 : 1}
            height={height}
            bars={points.map((point) => ({
              key: String(point.at),
              value: dayTotal(point),
              parts: [...coloured.map((pair, index) => ({ value: point.series[pair.index] ?? 0, className: FILLS[index] })), { value: otherVolume(point, coloured), className: OTHER_FILL }],
            }))}
            axisText={(value) => formatUsdAxis(value)}
            slotText={(index) => formatUtcDay(points[index]?.at ?? 0)}
            tip={(index) => (points[index] ? dayTip(points[index], coloured) : null)}
          />
        )}
      </FillHeight>
    </Panel>
  );
}
