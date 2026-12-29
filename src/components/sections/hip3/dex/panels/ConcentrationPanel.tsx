"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3DexPage } from "@/services/hip3";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { MultiLineChart, type ChartSeries } from "../../../portfolio-margin/overview/panels/MultiLineChart";
import { DexSwatch } from "../../shared/DexSwatch";
import { pctText } from "../../shared/labels";
import { concentration, rankMarks } from "../charts-model";
import type { Hip3DexPageRead } from "../read";

const pick = (answer: Hip3DexPage) => answer.markets;
const EXPECTED = ["hyperliquid"] as const;
const HEIGHT = 220;
const markets = (count: number) => `${formatCount(count)} ${count === 1 ? "market" : "markets"}`;

/**
 * How much of the DEX sits in its few largest markets? The part of its volume, and of its open interest, held by the N
 * largest live markets. The horizontal axis is that N, a rank and not a time, and each line ranks the markets by its own
 * figure. The page draws it from `MIN_LIVE_MARKETS` live markets.
 */
export function ConcentrationPanel({ read, dex }: { read: Hip3DexPageRead; dex: string }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const rows = read.data?.markets.data?.rows;
  const view = useMemo(() => (rows ? concentration(rows) : null), [rows]);
  if (!view) return null;

  const series: ChartSeries[] = [
    { id: "volume", label: "Volume", stroke: "stroke-series-1", values: view.volume.cumulative },
    { id: "oi", label: "Open interest", stroke: "stroke-text-primary", values: view.oi.cumulative, dashed: true },
  ];
  const at = (values: readonly number[], index: number) => (index < values.length ? pctText(values[index]) : "no data");

  return (
    <Panel
      id="hip3-dex-concentration"
      title="Concentration"
      suffix="largest markets first"
      capture={{ filename: `hip3-dex-${dex}-concentration`, claim: `On ${dex}, half of the 24h volume is in ${markets(view.volume.half)} and half of the open interest in ${markets(view.oi.half)}.` }}
      figures={
        <Figures>
          <Figure label="Half of the volume" value={markets(view.volume.half)} sub={`of ${formatCount(view.markets)} live`} />
          <Figure label="Half of the open interest" size="sm" value={markets(view.oi.half)} sub={`of ${formatCount(view.markets)} live`} />
          <Figure label="Largest by volume" size="sm" value={pctText(view.volume.cumulative[0])} sub={view.volume.names[0]} />
          <Figure label="Largest by open interest" size="sm" value={pctText(view.oi.cumulative[0])} sub={view.oi.names[0]} />
        </Figures>
      }
      legend={
        <>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <DexSwatch className="bg-series-1" />
            Volume, 24h
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <i aria-hidden className="inline-block w-3.5 shrink-0 border-t-2 border-dashed border-text-primary" />
            Open interest
          </span>
          <Legend items={[{ label: "Share of the DEX held by the N largest live markets" }, { label: "Across: the rank N, not a time. Each line has its own ranking" }]} />
        </>
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      <ChartFill height={HEIGHT}>
        {(height) => (
          <MultiLineChart
            series={series}
            marks={rankMarks(view.markets)}
            height={height}
            formatValue={(value) => `${Math.round(value * 100)}%`}
            label={`Share of the volume and of the open interest of ${dex} held by its largest markets`}
            describe={(index) => `The ${markets(index + 1)} largest: ${at(view.volume.cumulative, index)} of volume, ${at(view.oi.cumulative, index)} of open interest`}
            tip={(index) => (
              <>
                <TipTitle>{`The ${index === 0 ? "largest market" : `${formatCount(index + 1)} largest markets`}`}</TipTitle>
                <TipLine>
                  <TipFigure label="Of volume" value={at(view.volume.cumulative, index)} />
                  <TipFigure label="Of open interest" value={at(view.oi.cumulative, index)} />
                </TipLine>
                <TipLine>
                  <TipFigure label={`No. ${formatCount(index + 1)} by volume`} value={view.volume.names[index] ?? "none"} />
                  <TipFigure label="By open interest" value={view.oi.names[index] ?? "none"} />
                </TipLine>
              </>
            )}
          />
        )}
      </ChartFill>
    </Panel>
  );
}
