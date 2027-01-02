"use client";

import { useMemo } from "react";
import { DotKey } from "@/components/socle/charts/DotRows";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { ExposureDistance, TradersExposure } from "@/services/traders";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { evenAxis } from "../../shared/axes";
import { CurveChart } from "../../shared/charts/CurveChart";
import { countText, pctText, usdText } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { CHART_HEIGHT, curveAt, DISTANCE_QUESTION, DISTANCE_TEXT, drawnPositions, INDICATIVE_NOTE, liquidationCurve, MOVE_REACH, MOVE_STOPS, notDrawnText, outsideBuckets } from "../model";
import type { ExposureRead } from "../read";
import { BucketTable } from "./BucketTable";

const pick = (answer: TradersExposure) => answer.distance;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: ExposureDistance) => data.counted + data.noPrice + data.above + data.pastMark === 0;

/**
 * Open positions by distance from the mark to the liquidation price. Only positions with a price and a distance up to 100%
 * are bucketed; those without a price and those above 100% (indicative with cross margin) are counted apart, never mixed in.
 * The chart adds the same distances up on each side, each market taken alone: how much stands within a move against it.
 */
export function DistancePanel({ read }: { read: ExposureRead }) {
  const phone = useIsPhone();
  const twin = useTwin("chart");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.distance.data ?? null;
  const rows = read.data?.positions.data?.rows ?? null;
  const drawing = useMemo(() => {
    if (!rows) return null;
    const [long, short] = [liquidationCurve(rows, "long"), liquidationCurve(rows, "short")];
    return {
      long,
      short,
      counts: drawnPositions(rows),
      x: { from: 0, to: MOVE_REACH, name: "Move of its own market against the position", ticks: [0, 0.1, 0.2, 0.3, 0.4, 0.5].map((at) => ({ at, text: `${Math.round(at * 100)}%` })) },
      y: evenAxis([0, curveAt(long, MOVE_REACH), curveAt(short, MOVE_REACH)], usdText, undefined, { zero: true }),
      curves: [
        { id: "long", name: "Longs", ink: "gain" as const, points: long },
        { id: "short", name: "Shorts", ink: "loss" as const, points: short },
      ],
    };
  }, [rows]);
  if (!data) return <Panel id="traders-exposure-distance" title="Distance to liquidation" skeletonSize={5} reserveHeight={CHART_HEIGHT} {...state} />;
  const form = drawing ? twin : "table";
  const counts = drawing?.counts ?? null;
  const positionsText = (count: number) => `${countText(count)} ${count === 1 ? "position" : "positions"}`;
  const all = data.counted + data.noPrice + data.above + data.pastMark;

  return (
    <Panel
      id="traders-exposure-distance"
      title={form === "chart" ? DISTANCE_QUESTION : "Distance to liquidation"}
      suffix="top traders, native"
      capture={{ filename: "traders-exposure-distance" }}
      figures={
        form === "chart" && drawing && counts ? (
          <Figures>
            <Figure label="Longs within 10%" value={usdText(curveAt(drawing.long, 0.1))} sub={`${positionsText(counts.within("long", 0.1))}; ${usdText(curveAt(drawing.long, 0.2))} within 20%`} />
            <Figure label="Shorts within 10%" size="sm" value={usdText(curveAt(drawing.short, 0.1))} sub={`${positionsText(counts.within("short", 0.1))}; ${usdText(curveAt(drawing.short, 0.2))} within 20%`} />
            <Figure label="Positions drawn" size="sm" value={countText(counts.drawn)} sub={`of ${countText(counts.read)}`} />
          </Figures>
        ) : (
          <Figures>
            <Figure label="Within 100%" value={countText(data.counted)} sub={`of ${countText(all)} positions`} />
            <Figure label="No price given" size="sm" value={countText(data.noPrice)} sub="Hyperliquid gives none" />
            <Figure label="Above 100%" size="sm" value={countText(data.above)} sub="indicative" />
            {data.pastMark > 0 ? <Figure label="Past the mark" size="sm" value={countText(data.pastMark)} sub="read between two marks" /> : null}
          </Figures>
        )
      }
      legend={
        form === "chart" ? (
          <Legend items={[{ label: "Each market moving alone, no margin added" }, { label: "If all moved at once, cross margin positions would be liquidated sooner" }, ...(counts ? [{ label: notDrawnText(counts) }] : [])]}>
            <DotKey tone="up">Longs, price falling</DotKey>
            <DotKey tone="down">Shorts, price rising</DotKey>
          </Legend>
        ) : (
          <Legend items={[{ label: "From the mark of the same read, its own market moving alone" }, { label: INDICATIVE_NOTE }]} />
        )
      }
      emptyLabel="No open position"
      skeletonSize={5}
      {...state}
    >
      <Twin
        form={form}
        chart={
          drawing && (
            <ChartFill height={CHART_HEIGHT}>
              {(height) => (
                <CurveChart
                  step
                  curves={drawing.curves}
                  x={drawing.x}
                  y={drawing.y}
                  stops={MOVE_STOPS}
                  height={height}
                  label="Value of the positions whose liquidation price stands within a move of their own market against them, each market taken alone"
                  describe={(index) => `${pctText(MOVE_STOPS[index])}: longs ${usdText(curveAt(drawing.long, MOVE_STOPS[index]))}, shorts ${usdText(curveAt(drawing.short, MOVE_STOPS[index]))}`}
                  tip={(index) => (
                    <>
                      <TipTitle>{`Within ${Math.round(MOVE_STOPS[index] * 100)}% of the mark of its market`}</TipTitle>
                      <TipLine>
                        <TipFigure label="Longs" value={usdText(curveAt(drawing.long, MOVE_STOPS[index]))} tone="up" />
                        <TipFigure label="Shorts" value={usdText(curveAt(drawing.short, MOVE_STOPS[index]))} tone="down" />
                      </TipLine>
                      <TipLine>{`${countText(drawing.counts.within("long", MOVE_STOPS[index]))} long and ${countText(drawing.counts.within("short", MOVE_STOPS[index]))} short positions`}</TipLine>
                    </>
                  )}
                />
              )}
            </ChartFill>
          )
        }
        table={<BucketTable caption="Open positions by distance to liquidation" head="Distance" rows={[...data.buckets.map((row) => ({ key: row.key, label: DISTANCE_TEXT[row.key] ?? row.key, value: row.value, positions: row.positions })), ...outsideBuckets(rows ?? [])]} phone={phone} />}
      />
    </Panel>
  );
}
