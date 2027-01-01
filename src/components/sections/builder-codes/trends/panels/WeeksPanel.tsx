"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import { Bars } from "@/components/socle/charts/Bars";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { BarCell } from "@/components/socle/RankBar";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { BuilderCodesTrends, BuilderCodesWeek, BuilderCodesWeeks, Reasoned } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { changeText } from "../../../hip3/shared/labels";
import { HatchKey, Key } from "../../shared/Key";
import { fullCountText, reasonText, usdText } from "../../shared/labels";
import { FILES_SOURCES, type TrendsRead } from "../read";

const pick = (answer: BuilderCodesTrends) => answer.weeks;
const isEmpty = (data: BuilderCodesWeeks) => data.rows.length === 0;

/** `30 Nov to 6 Dec`. */
export const weekText = (week: Pick<BuilderCodesWeek, "start" | "end">) => `${formatUtcDay(week.start)} to ${formatUtcDay(week.end)}`;

const figure = (value: Reasoned, text: (n: number) => string) => (value.value === null ? <NoData reason={reasonText(value.reason)} /> : text(value.value));

/** A week whose days so far were all read: it is not over, nothing of it is missing. An older back does not say it. */
const isRunning = (week: BuilderCodesWeek) => !week.complete && week.daysDue !== undefined && week.daysRead === week.daysDue;

/** The weeks that carry figures, the one that is not over, and those with a day missing. */
export function weeksView(data: BuilderCodesWeeks) {
  const complete = data.rows.filter((row) => row.complete);
  const running = data.rows.find(isRunning) ?? null;
  const partial = data.rows.filter((row) => !row.complete && row !== running);
  const max = Math.max(1, ...complete.map((row) => row.builderFees.value ?? 0));
  return { complete, running, partial, max };
}

export const runningLine = (week: BuilderCodesWeek) => `The week of ${weekText(week)} is not over: ${week.daysRead} of its 7 days so far. Its figures come with the last one.`;

export function partialLine(partial: readonly BuilderCodesWeek[]): string {
  const started = partial.filter((week) => week.daysRead > 0);
  const before = partial.length - started.length;
  const parts = started.map((week) => `${weekText(week)} (${week.daysRead} of 7 days read)`);
  if (before > 0) parts.push(`${before} earlier ${before === 1 ? "week" : "weeks"} with no stored day`);
  return `No figure for ${partial.length} ${partial.length === 1 ? "week" : "weeks"}, a day was not read: ${parts.join(", ")}.`;
}

/**
 * The last 13 weeks, Monday to Sunday UTC. A week has figures only when all seven days were read, and its change is
 * given only against a complete week. The week that is not over and the weeks with a day missing are a line each under
 * the table, not rows of dashes. In Charts, one bar a week, a week without figures hatched.
 */
export function WeeksPanel({ read }: { read: TrendsRead }) {
  const phone = useIsPhone();
  const charts = usePanelView() === "charts";
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty });
  const data = read.data?.weeks.data ?? null;
  const view = useMemo(() => (data ? weeksView(data) : null), [data]);

  const columns = useMemo((): DataTableColumn<BuilderCodesWeek>[] => {
    const max = view?.max ?? 1;
    return [
      { id: "week", header: "Week, UTC", width: "auto", cell: (row) => weekText(row) },
      { id: "bar", header: "", width: "minmax(80px,1fr)", captureHide: true, cell: (row) => <BarCell segments={[{ value: row.builderFees.value ?? 0, tone: "hip3" }]} max={max} /> },
      {
        id: "fees",
        header: "Builder fees",
        width: "minmax(96px,auto)",
        numeric: true,
        cell: (row) => figure(row.builderFees, usdText),
      },
      { id: "change", header: "Change", width: "minmax(72px,auto)", numeric: true, cell: (row) => figure(row.change, changeText) },
      { id: "pairs", header: "Pairs per day", width: "minmax(96px,auto)", numeric: true, cell: (row) => figure(row.pairsPerDay, (n) => fullCountText(Math.round(n))) },
    ];
  }, [view?.max]);

  const gaps = (view?.partial.length ?? 0) > 0;
  const hatch = view?.running ? (gaps ? "No figure: the week is not over, or a day was not read" : `Not over: ${view.running.daysRead} of 7 days so far`) : gaps ? "A day was not read: no figure" : null;
  const latest = view?.complete[0] ?? null;
  // The answer gives the newest first; a chart runs from the oldest.
  const oldest = useMemo(() => [...(data?.rows ?? [])].reverse(), [data]);
  const claim = latest && latest.builderFees.value !== null ? `Builders earned ${usdText(latest.builderFees.value)} in fees in the week of ${weekText(latest)}${latest.change.value !== null ? `, ${changeText(latest.change.value)} on the week before` : ""}.` : undefined;

  return (
    <Panel
      id="builder-codes-weeks"
      title="By week"
      suffix="last 13 weeks"
      capture={{ filename: "builder-codes-by-week", claim }}
      figures={
        data &&
        view && (
          <Figures>
            <Figure label="Weeks complete" value={`${view.complete.length} of ${data.rows.length}`} sub="all seven days read" />
          </Figures>
        )
      }
      legend={
        charts ? (
          <>
            <Key swatch="bg-series-1">Builder fees of the week, Monday to Sunday UTC</Key>
            {hatch && <HatchKey>{hatch}</HatchKey>}
          </>
        ) : (
          <Legend items={[{ label: "Only complete weeks have figures" }, { label: "Change: between two complete weeks" }, { label: "Pairs: builder-user pairs a day, summed over builders" }]} />
        )
      }
      emptyLabel="No week to show"
      skeleton="block"
      reserveHeight={420}
      {...state}
    >
      {charts && data && (
        <ChartFill height={240}>
          {(height) => (
            <Bars
              height={height}
              from="end"
              label="Builder fees by week over the last 13 weeks"
              axisText={formatUsdAxis}
              slotText={(index) => formatUtcDay(oldest[index].start)}
              bars={oldest.map((week) => ({ key: week.start, value: week.complete ? week.builderFees.value : null }))}
              tip={(index) => {
                const week = oldest[index];
                return (
                  <>
                    <TipTitle>{weekText(week)}</TipTitle>
                    <TipLine>
                      {!week.complete || week.builderFees.value === null ? (
                        week === view?.running ? `Not over: ${week.daysRead} of 7 days so far` : `${week.daysRead} of 7 days read`
                      ) : (
                        <>
                          <TipFigure label="Builder fees" value={usdText(week.builderFees.value)} />
                          {week.change.value !== null && <TipFigure label="On the week before" value={changeText(week.change.value)} />}
                        </>
                      )}
                    </TipLine>
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
      {data && view && !charts && (
        <>
          {view.complete.length === 0 ? (
            <NoData reason="No week of the last 13 has all seven days read" />
          ) : phone ? (
            <PhoneCards
              rows={view.complete}
              rowId={(row) => row.start}
              title="Weeks"
              description="The complete weeks of the last 13."
              card={(row) => (
                <PhoneCard
                  head={<span className="mono">{weekText(row)}</span>}
                  values={[<CardValue key="f" label="Builder fees" value={figure(row.builderFees, usdText)} />, <CardValue key="c" label="Change" value={figure(row.change, changeText)} />, <CardValue key="p" label="Pairs a day" value={figure(row.pairsPerDay, (n) => fullCountText(Math.round(n)))} />]}
                />
              )}
            />
          ) : (
            <DataTable caption="Builder fees by complete week" columns={columns} rows={view.complete} rowId={(row) => row.start} rowHeight={38} captureRows={13} emptyLabel="No week" />
          )}
          {view.running && <p className="mt-3 text-[13px] leading-5 text-text-secondary" data-testid="running-week">{runningLine(view.running)}</p>}
          {view.partial.length > 0 && <p className="mt-3 text-[13px] leading-5 text-text-secondary" data-testid="partial-weeks">{partialLine(view.partial)}</p>}
        </>
      )}
    </Panel>
  );
}
