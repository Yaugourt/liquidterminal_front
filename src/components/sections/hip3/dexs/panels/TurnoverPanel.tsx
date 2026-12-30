"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, Hip3HistoryData } from "@/services/hip3";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { MultiLineChart, type ChartSeries } from "../../../portfolio-margin/overview/panels/MultiLineChart";
import { useHistoryRead } from "../../overview/historyRead";
import { HISTORY_ROUTINE, historyWords, settle } from "../../overview/model";
import { DexSwatch } from "../../shared/DexSwatch";
import { hip3Door } from "../../shared/doors";
import { dateText } from "../../shared/labels";
import { buildPalette } from "../../shared/palette";
import { dayMarks, TURNOVER_OI_FLOOR_USD, turnoverText } from "../../shared/turnover";
import { dexTurnover } from "../charts-model";
import { joinNames } from "../labels";

const pick = (answer: { history: Block<Hip3HistoryData> }) => settle(answer.history, HISTORY_ROUTINE);
const EXPECTED = ["liquidterminal"] as const;
/** Under this many days with a value, the figures say it better than lines. */
const MIN_POINTS = 5;
const HEIGHT = 220;
const STROKE: Record<string, string> = { "fill-series-1": "stroke-series-1", "fill-series-2": "stroke-series-2", "fill-series-3": "stroke-series-3", "fill-series-4": "stroke-series-4", "fill-series-5": "stroke-series-5" };

/**
 * Which DEX turns its open interest over fastest, and is that changing? One line a DEX, one point a UTC day: the volume of
 * the 24 hours to 23:00 over the open interest at that hour. It reads the 30 days of `/hip3/history` once, when its place
 * nears the screen. A DEX under the open interest floor, a halted one and the day in progress are not drawn, and the
 * legend says so.
 */
export function TurnoverPanel({ order }: { order: readonly string[] }) {
  const read = useHistoryRead("30d");
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.history.data ?? null;
  const view = useMemo(() => (data ? dexTurnover(data, order) : null), [data, order]);
  const drawn = view !== null && view.lines.some((line) => line.points >= MIN_POINTS);

  // The colours of the page; without the registry, the order of the lines.
  const palette = buildPalette(order.length > 0 ? order : (view?.lines.map((line) => line.dex) ?? []));
  const colour = (dex: string) => palette.of(dex);
  const series: ChartSeries[] = view ? view.lines.map((line) => ({ id: line.dex, label: line.dex, stroke: STROKE[colour(line.dex).fill], values: line.values, dashed: colour(line.dex).rest })) : [];

  const failure = read.data ? historyWords(read.data.history) : null;
  if (failure) {
    return (
      <StatusLine title={failure.title} action={failure.retry ? { label: "Retry", onClick: read.refetch } : undefined}>
        {failure.text}
      </StatusLine>
    );
  }

  const fastest = view ? [...view.lines].filter((line) => line.last !== null).sort((a, b) => (b.last?.value ?? 0) - (a.last?.value ?? 0))[0] : undefined;
  const claim = fastest?.last ? `On ${dateText(fastest.last.day)}, ${fastest.dex} traded ${turnoverText(fastest.last.value)} its open interest in 24 hours.` : undefined;

  return (
    <Panel
      id="hip3-dexs-turnover"
      title="Turnover by DEX"
      suffix="by day, UTC"
      capture={{ filename: "hip3-turnover-by-dex", claim }}
      figures={
        view && view.lines.length > 0 ? (
          <Figures>
            {view.lines.map((line) => (
              <Figure key={line.dex} size="sm" label={line.dex} value={line.last ? turnoverText(line.last.value) : ""} sub={line.last && line.median !== null ? `${formatUtcDay(line.last.day)}, median ${turnoverText(line.median)}` : undefined} />
            ))}
          </Figures>
        ) : undefined
      }
      legend={
        view ? (
          <>
            {drawn &&
              view.lines.map((line) => (
                <span key={line.dex} className="flex items-center gap-1.5 whitespace-nowrap">
                  <DexSwatch className={colour(line.dex).swatch} />
                  {line.dex}
                </span>
              ))}
            <Legend
              items={[
                { label: "Times the open interest: 24h volume to 23:00 UTC over open interest then" },
                ...(view.days.length > 0 ? [{ label: `${dateText(view.days[0])} to ${dateText(view.days[view.days.length - 1])}, the day in progress left out` }] : []),
                ...(view.underFloor.length > 0 ? [{ label: `${joinNames(view.underFloor)} never reached ${formatUsdFigure(TURNOVER_OI_FLOOR_USD)} of open interest: not drawn` }] : []),
                ...(view.underFloorDays > 0 ? [{ label: `${formatCount(view.underFloorDays)} ${view.underFloorDays === 1 ? "day" : "days"} with a DEX under ${formatUsdFigure(TURNOVER_OI_FLOOR_USD)} of open interest, a gap in its line` }] : []),
                ...(view.halted > 0 ? [{ label: `${formatCount(view.halted)} halted ${view.halted === 1 ? "DEX" : "DEXs"} not drawn` }] : []),
                ...(view.beyond > 0 ? [{ label: `${formatCount(view.beyond)} smaller ${view.beyond === 1 ? "DEX" : "DEXs"} not drawn` }] : []),
                ...(view.missingDays > 0 ? [{ label: `${formatCount(view.missingDays)} ${view.missingDays === 1 ? "day" : "days"} missing` }] : []),
                ...(drawn ? [] : [{ label: `The lines are drawn from ${MIN_POINTS} recorded days` }]),
              ]}
            />
          </>
        ) : undefined
      }
      door={hip3Door("Overview")}
      skeleton="block"
      emptyLabel="Nothing recorded yet"
      reserveHeight={drawn || !data ? HEIGHT : 48}
      {...state}
    >
      {view && drawn && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <MultiLineChart
              series={series}
              marks={dayMarks(view.days, formatUtcDay)}
              height={height}
              formatValue={turnoverText}
              label={`Turnover of ${joinNames(view.lines.map((line) => line.dex))}: daily volume over open interest, one point per UTC day`}
              describe={(index) => `${dateText(view.days[index])}: ${view.lines.map((line) => `${line.dex} ${line.values[index] === null ? "no data" : turnoverText(line.values[index] as number)}`).join(", ")}`}
              tip={(index) => (
                <>
                  <TipTitle>{dateText(view.days[index])}, last hour UTC</TipTitle>
                  <TipLine>
                    {view.lines.map((line) => (
                      <TipFigure key={line.dex} label={line.dex} value={line.values[index] === null ? "no data" : turnoverText(line.values[index] as number)} />
                    ))}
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
