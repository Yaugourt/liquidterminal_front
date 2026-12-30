"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { ActivityHours, ActivityMostActive, TradersActivity } from "@/services/traders";
import { DotChart } from "../../../hype/shared/DotChart";
import { Key } from "../../../hype/shared/ink";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { logAxis, ratioRules } from "../../shared/axes";
import { compactCountText, countText, usdText } from "../../shared/labels";
import { DAY_CHART_HEIGHT, HOURS_OPTIONS, HOURS_TEXT, median } from "../model";
import type { ActivityRead } from "../read";

const pick = (answer: TradersActivity) => answer.mostActive;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: ActivityMostActive) => data.rows.every((row) => row.fills <= 0 || row.volume <= 0);
/** Average sizes the dashed lines mark, dollars a fill. */
const SIZES = [10, 100, 1_000, 10_000, 100_000].map((ratio) => ({ ratio, text: `${usdText(ratio)} a fill` }));

/**
 * Many small trades, or a few big ones: the most active addresses by their fills and their volume, on two scales of
 * equal ratios, with dashed lines of equal average size. An address high over the others trades big; one far to the right trades often.
 */
export function FillsVolumePanel({ read, hours, onHours }: { read: ActivityRead; hours: ActivityHours; onHours: (hours: ActivityHours) => void }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.mostActive.data ?? null;
  const drawing = useMemo(() => {
    const rows = (data?.rows ?? []).filter((row) => row.fills > 0 && row.volume > 0);
    if (rows.length === 0) return null;
    const x = logAxis(rows.map((row) => row.fills), compactCountText, "Fills");
    const y = logAxis(rows.map((row) => row.volume), usdText, "Volume");
    return { rows, x, y, rules: ratioRules(x, y, SIZES), dots: rows.map((row) => ({ id: row.address, x: row.fills, y: row.volume, ink: "blue" as const })) };
  }, [data]);
  const sizes = drawing?.rows.map((row) => row.volume / row.fills) ?? [];
  const middle = median(sizes);
  const w = HOURS_TEXT[(data?.hours as ActivityHours) ?? hours] ?? `${hours}h`;

  return (
    <Panel
      id="traders-fills-volume"
      title="Many small trades, or a few big ones?"
      suffix={w}
      control={<PanelSegment label="Window" options={HOURS_OPTIONS} value={`${hours}` as `${ActivityHours}`} onChange={(value) => onHours(Number(value) as ActivityHours)} />}
      controlWraps
      capture={{ filename: "traders-fills-and-volume" }}
      figures={
        middle !== null && (
          <Figures>
            <Figure label="Median average fill" value={usdText(middle)} sub={`of ${countText(sizes.length)} addresses`} />
            <Figure label="Smallest average" size="sm" value={usdText(Math.min(...sizes))} sub="of one address" />
            <Figure label="Largest average" size="sm" value={usdText(Math.max(...sizes))} sub="of one address" />
          </Figures>
        )
      }
      legend={
        <>
          <Key ink="blue">{`One of the ${countText(drawing?.rows.length ?? 0)} addresses with the most fills`}</Key>
          <Key>Dashed: the same average size. On both scales, equal steps are equal ratios</Key>
        </>
      }
      emptyLabel="The data source listed no address for this window"
      skeleton="block"
      reserveHeight={DAY_CHART_HEIGHT}
      {...state}
    >
      {drawing && (
        <ChartFill height={DAY_CHART_HEIGHT}>
          {(height) => (
            <DotChart
              dots={drawing.dots}
              x={drawing.x}
              y={drawing.y}
              rules={drawing.rules}
              height={height}
              radius={4}
              label={`The most active addresses by fills and volume, ${w}`}
              describe={(index) => `${truncateAddress(drawing.rows[index].address)}: ${countText(drawing.rows[index].fills)} fills, ${usdText(drawing.rows[index].volume)}`}
              tip={(index) => {
                const row = drawing.rows[index];
                return (
                  <>
                    <TipTitle>{row.name ?? truncateAddress(row.address)}</TipTitle>
                    <TipLine>
                      <TipFigure label="Fills" value={countText(row.fills)} />
                      <TipFigure label="Volume" value={usdText(row.volume)} />
                    </TipLine>
                    <TipLine>
                      <TipFigure label="A fill" value={usdText(row.volume / row.fills)} />
                      <TipFigure label="Markets" value={countText(row.markets)} />
                    </TipLine>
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
