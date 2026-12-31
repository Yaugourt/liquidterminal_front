"use client";

import { useCallback, useMemo } from "react";
import { HeatGrid } from "@/components/socle/charts/HeatGrid";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { ProjectsHistory, ProjectsOverview } from "@/services/projects";
import { changeText } from "../../../hip3/shared/labels";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayText, INDEX_LABEL, usdText } from "../../shared/labels";
import { cutName } from "../../shared/names";
import { hypeNotRead } from "../../shared/reasons";
import { lastWeek, WEEK_FULL } from "../figures";
import type { ProjectsRead } from "../read";

export const GAINERS_TITLE = "Who is gaining deposits, week after week?";
const pick = (answer: ProjectsOverview) => answer.history;
const NO_FOOT_SOURCE = [] as const;
const isEmpty = (data: ProjectsHistory) => data.weeks.length === 0;
const PHONE_ROWS = 14;

/**
 * The change of each project's TVL over each of the last twelve weeks, counted in HYPE: a rise of the price alone paints
 * nothing on a project that holds HYPE. A project that holds stablecoins falls in this count when HYPE rises, and the
 * index does not say which is which, so the legend does.
 */
export function GainersPanel({ read }: { read: ProjectsRead }) {
  const phone = useIsPhone();
  const block = useBlockPanel(read, pick, { expected: NO_FOOT_SOURCE, isEmpty });
  // Without HYPE's closes no week is computed: a read that failed, not a list with no whole week.
  const state = hypeNotRead(read.data?.history) ? { ...block, status: "error" as const } : block;
  const data = read.data?.history.data ?? null;
  const rows = useMemo(() => (data ? data.weeks.slice(0, phone ? PHONE_ROWS : undefined) : []), [data, phone]);
  const weeks = Math.max(0, (data?.weekDays.length ?? 0) - 1);
  const last = useMemo(() => (data ? lastWeek(data) : null), [data]);
  const noLast = data && (data.hype[weeks] == null || data.hype[weeks - 1] == null) ? "HYPE's price for last week could not be read" : "No project has a figure for last week";
  const paint = useCallback(
    (row: number, column: number) => {
      const change = rows[row]?.changes[column] ?? null;
      return change === null ? null : { tone: change >= 0 ? ("series" as const) : ("ink" as const), strength: Math.min(1, Math.abs(change) / WEEK_FULL) };
    },
    [rows]
  );
  const spanOf = (column: number) => (data ? `${formatUtcDay(data.weekDays[column])} to ${formatUtcDay(data.weekDays[column + 1])}` : "");
  const every = phone ? 4 : 1;
  return (
    <Panel
      id="projects-gainers"
      title={GAINERS_TITLE}
      suffix={`last ${weeks || 12} weeks, counted in HYPE`}
      capture={{ filename: "projects-weekly-deposits", claim: last ? `${formatCount(last.up)} of ${formatCount(last.read)} projects gained deposits last week once counted in HYPE, by a third-party index.` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="Gained last week" value={last ? `${formatCount(last.up)} of ${formatCount(last.read)}` : <NoData reason={noLast} />} sub="projects, counted in HYPE" />
            {last && <Figure label="Lost last week" size="sm" value={`${formatCount(last.down)} of ${formatCount(last.read)}`} sub={`to ${dayText(data.to)}`} />}
          </Figures>
        )
      }
      legend={
        <>
          <span className="flex items-center gap-1.5">
            <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] bg-series-2" />
            Gained
          </span>
          <span className="flex items-center gap-1.5">
            <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] bg-text-primary" />
            Lost
          </span>
          <Legend
            items={[
              { label: `Full colour from ${Math.round(WEEK_FULL * 100)}% in a week` },
              { label: "Stablecoin deposits fall in this count when HYPE rises" },
              { label: data ? `No cell: under ${usdText(data.floorUsd)} at the start of the week, or no figure` : "No cell: no figure" },
              ...(data && rows.length < data.weeks.length ? [{ label: `The ${rows.length} largest of ${formatCount(data.weeks.length)}` }] : []),
              { label: `Source: Hyperliquid for HYPE's price, ${INDEX_LABEL.toLowerCase()} for the TVL` },
            ]}
          />
        </>
      }
      emptyLabel="No project has a whole week stored"
      skeleton="block"
      reserveHeight={480}
      {...state}
      source={NO_FOOT_SOURCE}
    >
      {data && rows.length > 0 && (
        <HeatGrid
          rowCount={rows.length}
          columnCount={weeks}
          rowHeight={phone ? 24 : 22}
          rowLabel={(row) => <span title={rows[row].title}>{cutName(rows[row].title, phone ? 14 : 24)}</span>}
          paint={paint}
          axis={Array.from({ length: weeks }, (_, index) => index).flatMap((index) => (index % every === 0 ? [{ index, label: formatUtcDay(data.weekDays[index]) }] : []))}
          label="Weekly change of the TVL of each project on Hyperliquid, counted in HYPE"
          describe={(row, column) => `${rows[row].title}, ${spanOf(column)}: ${rows[row].changes[column] === null ? "no figure" : changeText(rows[row].changes[column] as number)}`}
          tip={(row, column) => {
            const project = rows[row];
            const [change, from, to] = [project.changes[column], project.usd[column], project.usd[column + 1]];
            const [before, after] = [data.hype[column], data.hype[column + 1]];
            return (
              <>
                <TipTitle>{project.title}</TipTitle>
                <TipLine>{spanOf(column)}</TipLine>
                <TipLine>
                  {change === null || from === null || to === null ? (
                    "No figure for this week"
                  ) : (
                    <>
                      <TipFigure label="Counted in HYPE" value={changeText(change)} />
                      <TipFigure label="In dollars" value={`${usdText(from)} to ${usdText(to)}`} />
                    </>
                  )}
                </TipLine>
                {before !== null && after !== null && before > 0 && (
                  <TipLine>
                    <TipFigure label="HYPE" value={changeText(after / before - 1)} />
                  </TipLine>
                )}
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
