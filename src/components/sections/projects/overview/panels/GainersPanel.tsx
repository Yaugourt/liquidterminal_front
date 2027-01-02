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
import { dayText, INDEX_LABEL, LENDING_NOTE, usdText } from "../../shared/labels";
import { cutName } from "../../shared/names";
import { hypeNotRead } from "../../shared/reasons";
import { lastWeek, WEEK_FULL, weekMove, type WeekSide } from "../figures";
import type { ProjectsRead } from "../read";

export const GAINERS_TITLE = "Who is gaining value, week after week?";
const pick = (answer: ProjectsOverview) => answer.history;
const NO_FOOT_SOURCE = [] as const;
const isEmpty = (data: ProjectsHistory) => data.weeks.length === 0;
const PHONE_ROWS = 14;
const SIDE_TEXT: Record<WeekSide, string> = { gained: "Gained", lost: "Lost", price: "HYPE's price alone may explain it" };
/** The palest a gain or a loss is drawn: under it, a cell is one that the price alone may explain. */
const LEAST_STRENGTH = 0.25;

/**
 * The change of each project's TVL over each of the last twelve weeks. The index does not say what a project holds: HYPE
 * moves with its price in dollars, stablecoins move against it in HYPE. So a cell is a gain or a loss only when dollars
 * and HYPE agree, as strong as the smaller of the two; where they do not, the price alone may explain it, and it is pale.
 * It is a change of value, not of deposits: a project that holds BTC or ETH is up in both when that coin rises enough.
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
      const move = rows[row] ? weekMove(rows[row], column) : null;
      if (move === null) return null;
      if (move.side === "price") return { tone: "ink" as const, strength: 0 };
      return { tone: move.side === "gained" ? ("series" as const) : ("ink" as const), strength: LEAST_STRENGTH + (1 - LEAST_STRENGTH) * Math.min(1, move.size / WEEK_FULL) };
    },
    [rows]
  );
  const spanOf = (column: number) => (data ? `${formatUtcDay(data.weekDays[column])} to ${formatUtcDay(data.weekDays[column + 1])}` : "");
  const every = phone ? 4 : 1;
  return (
    <Panel
      id="projects-gainers"
      title={GAINERS_TITLE}
      suffix={`last ${weeks || 12} weeks`}
      capture={{ filename: "projects-weekly-value", claim: last ? `${formatCount(last.up)} of ${formatCount(last.read)} projects gained value last week in dollars and in HYPE, by a third-party index. HYPE's price alone may explain ${formatCount(last.price)} others.` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="Gained last week" value={last ? `${formatCount(last.up)} of ${formatCount(last.read)}` : <NoData reason={noLast} />} sub="projects, in dollars and in HYPE" />
            {last && <Figure label="Lost last week" size="sm" value={`${formatCount(last.down)} of ${formatCount(last.read)}`} sub={`to ${dayText(data.to)}`} />}
            {last && last.price > 0 && <Figure label="Price alone may explain" size="sm" value={`${formatCount(last.price)} of ${formatCount(last.read)}`} sub="up in one, not in the other" />}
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
          <span className="flex items-center gap-1.5">
            <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] bg-text-primary opacity-[0.14]" />
            HYPE&apos;s price alone may explain it
          </span>
          <Legend
            items={[
              { label: `Full colour from ${Math.round(WEEK_FULL * 100)}% in a week` },
              { label: "Gained or lost: in dollars and in HYPE, so beyond HYPE's price" },
              { label: "The price of another coin it holds can still explain it" },
              { label: LENDING_NOTE },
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
          label="Weekly change of the TVL of each project on Hyperliquid, in dollars and counted in HYPE"
          describe={(row, column) => {
            const move = weekMove(rows[row], column);
            return `${rows[row].title}, ${spanOf(column)}: ${move === null ? "no figure" : `${SIDE_TEXT[move.side]}, ${changeText(move.usd)} in dollars, ${changeText(move.hype)} in HYPE`}`;
          }}
          tip={(row, column) => {
            const project = rows[row];
            const move = weekMove(project, column);
            const [before, after] = [data.hype[column], data.hype[column + 1]];
            return (
              <>
                <TipTitle>{project.title}</TipTitle>
                <TipLine>{spanOf(column)}</TipLine>
                <TipLine>
                  {move === null ? (
                    "No figure for this week"
                  ) : (
                    <>
                      <TipFigure label="In dollars" value={changeText(move.usd)} />
                      <TipFigure label="Counted in HYPE" value={changeText(move.hype)} />
                    </>
                  )}
                </TipLine>
                {move !== null && <TipLine>{`${usdText(project.usd[column])} to ${usdText(project.usd[column + 1])}. ${SIDE_TEXT[move.side]}.`}</TipLine>}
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
