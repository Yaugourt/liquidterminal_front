"use client";

import { useMemo } from "react";
import { LineChart } from "@/components/socle/charts/LineChart";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { Block, SpotMarkets, SpotMarketsBreadth } from "@/services/spot";
import { dateText } from "../../../hip3/shared/labels";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { shareText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { breadthFacts, breadthMarks } from "../breadth";
import type { SpotMarketsRead } from "../read";

/** Stands for a block an older back does not send: the page does not draw the panel then. */
const NOT_SENT: Block<SpotMarketsBreadth> = { status: "unavailable", readAt: null, source: [], reasons: [], data: null };
const pick = (answer: SpotMarkets) => answer.breadth ?? NOT_SENT;
const EXPECTED = ["hypedexer"] as const;
const CHART_HEIGHT = 160;
/** Room for the widest label of the two scales (`100%`), so no line runs through it. */
const CHART_GUTTER = 40;

/** A count that is a median may fall between two: `12.5`. */
export const pairsText = (pairs: number): string => (Number.isInteger(pairs) ? formatCount(pairs) : pairs.toFixed(1));

/** The two drawings of the breadth, side by side: one vertical scale each, both from zero. Also the Report's figure. */
export function BreadthCharts({ data }: { data: SpotMarketsBreadth }) {
  const { points } = data;
  const floor = formatUsdAxis(data.minVolumeUsd);
  const marks = useMemo(() => breadthMarks(points.length).map((index) => ({ index, label: formatUtcDay(points[index].at) })), [points]);
  const charts = [
    { id: "pairs", name: `Pairs with ${floor} or more in the day`, values: points.map((point) => point.pairsAbove), axis: pairsText, written: (value: number) => formatCount(value) },
    { id: "share", name: `Share of the day's volume in its ${formatCount(data.topPairs)} largest pairs`, values: points.map((point) => point.topShare), axis: (value: number) => `${Math.round(value * 100)}%`, written: shareText },
  ];

  return (
    <div className="grid grid-cols-2 gap-x-8 gap-y-4 max-[900px]:grid-cols-1">
      {charts.map((chart, place) => {
        const said = (index: number) => {
          const value = chart.values[index];
          return value === null ? "not read" : chart.written(value);
        };
        return (
          // The image holds one drawing: two side by side would run over each other. The figures above still give the share.
          <div key={chart.id} data-capture-hide={place > 0 ? "" : undefined} className="min-w-0">
            <p className="mb-2 text-[12px] leading-4 text-text-secondary">{chart.name}</p>
            <LineChart
              values={chart.values}
              marks={marks}
              height={CHART_HEIGHT}
              gutter={CHART_GUTTER}
              formatValue={chart.axis}
              label={`${chart.name}, per UTC day over ${formatCount(points.length)} days`}
              describe={(index) => `${dateText(points[index].at)}, ${said(index)}`}
              tip={(index) => (
                <>
                  <TipTitle>{`${dateText(points[index].at)}, UTC day`}</TipTitle>
                  <TipLine>
                    <TipFigure label={chart.name} value={said(index)} />
                  </TipLine>
                </>
              )}
            />
          </div>
        );
      })}
    </div>
  );
}

/**
 * Is spot trading spread over more pairs, or still a few: per complete UTC day, the pairs over a floor of volume and the
 * share of the largest ones.
 */
export function BreadthPanel({ read }: { read: SpotMarketsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.breadth ?? null;
  const data = block?.data ?? null;
  const facts = data ? breadthFacts(data) : null;
  const note = block ? blockNote(block) : null;
  const floor = data ? formatUsdAxis(data.minVolumeUsd) : "";
  const top = data ? formatCount(data.topPairs) : "";
  const atLeast = facts?.complete === false ? "at least " : "";
  const last = facts?.last ?? null;
  const halves = facts?.halves ?? null;
  const claim = last
    ? `${facts?.complete ? "" : "At least "}${formatCount(last.pairsAbove)} spot pairs traded ${floor} or more on ${formatUtcDay(last.at)}, UTC.`
    : undefined;

  return (
    <Panel
      id="spot-markets-breadth"
      title="Breadth by day"
      suffix={data ? `${formatCount(data.points.length)} days` : "per UTC day"}
      capture={{ filename: "spot-breadth-by-day", claim }}
      figures={
        data &&
        last && (
          <Figures>
            <Figure label={`Pairs at ${floor} or more`} value={`${atLeast}${formatCount(last.pairsAbove)}`} sub={`${formatUtcDay(last.at)}, UTC`} />
            <Figure label={`Top ${top} share`} value={shareText(last.topShare)} sub={facts?.complete ? "of that day's volume" : "of the pairs held"} />
            {halves && <Figure label="Median pairs, last 30 days" size="sm" value={`${atLeast}${pairsText(halves.recent.pairsAbove)}`} sub={`${atLeast}${pairsText(halves.before.pairsAbove)} in the 30 days before`} />}
            {halves && <Figure label={`Median top ${top} share, last 30 days`} size="sm" value={shareText(halves.recent.topShare)} sub={`${shareText(halves.before.topShare)} in the 30 days before`} />}
          </Figures>
        )
      }
      legend={
        data && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: "Complete UTC days; the day in progress is not drawn", captureHide: true },
              { label: "A pair's dollar volume of a day is an estimate: base volume times close" },
              { label: "Only pairs listed today: one delisted since is missing from the past days" },
              ...(facts && !facts.complete ? [{ label: `Holds ${formatCount(data.pairsRead)} of ${formatCount(data.pairsTotal)} pairs: counts are floors, shares are of the pairs held` }] : []),
              ...(facts && facts.unread > 0 ? [{ label: `Days not read, left as gaps: ${formatCount(facts.unread)}` }] : []),
              ...(note ? [{ label: note }] : []),
            ]}
          />
        )
      }
      skeleton="block"
      reserveHeight={CHART_HEIGHT + 24}
      emptyLabel="No day held yet"
      {...state}
    >
      {data && <BreadthCharts data={data} />}
    </Panel>
  );
}
