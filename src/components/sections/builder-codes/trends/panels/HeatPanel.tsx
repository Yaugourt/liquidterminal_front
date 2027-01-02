"use client";

import { useCallback, useMemo } from "react";
import { HeatGrid } from "@/components/socle/charts/HeatGrid";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { BuilderCodesDailyFees, BuilderCodesTrends, BuilderCodesTrendsRange } from "@/services/builder-codes";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { AppName } from "../../shared/AppName";
import { builderLabel } from "../../shared/BuilderCell";
import { usdText } from "../../shared/labels";
import { followedText, rangeWords } from "../model";
import { FILES_SOURCES, type TrendsRead } from "../read";
import { weekShares } from "../tables";

export const HEAT_TITLE = "Who gained ground, week after week?";
const pick = (answer: BuilderCodesTrends) => answer.fees;
/** Under three whole weeks there is no "after". */
const LEAST_WEEKS = 3;

/** The largest builders of the range, one row each, one cell a week: its part of that week's fees of the builders followed. Whole weeks only. */
export function HeatPanel({ read, range }: { read: TrendsRead; range: BuilderCodesTrendsRange }) {
  const phone = useIsPhone();
  const missingFrom = read.data?.coverage.data?.behind?.from ?? null;
  const isEmpty = useCallback((fees: BuilderCodesDailyFees) => weekShares(fees, missingFrom).weeks.length < LEAST_WEEKS, [missingFrom]);
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty });
  const data = read.data?.fees.data ?? null;
  const view = useMemo(() => (data ? weekShares(data, missingFrom) : null), [data, missingFrom]);
  const paint = useCallback(
    (row: number, column: number) => {
      const share = view?.shares[row]?.[column] ?? 0;
      return view && share > 0 ? { tone: "series" as const, strength: Math.max(0.06, share / view.most) } : null;
    },
    [view]
  );
  const rows = data?.builders ?? [];
  const weeks = view?.weeks ?? [];
  // The largest move between the first whole week and the last one.
  const moves =
    view && weeks.length >= LEAST_WEEKS
      ? view.shares
          .flatMap((list, index) => {
            const [from, to] = [list[0], list[list.length - 1]];
            return from === null || to === null ? [] : [{ index, from, to, by: to - from }];
          })
          .sort((a, b) => b.by - a.by)
      : [];
  const [gained, lost] = [moves[0], moves[moves.length - 1]];
  const points = (by: number) => `${by > 0 ? "+" : ""}${(by * 100).toFixed(1)} points`;
  // About twelve words of 45 px fit over the grid, three on a phone.
  const every = Math.max(1, Math.ceil(weeks.length / (phone ? 3 : 12)));
  return (
    <Panel
      id="builder-codes-week-shares"
      title={HEAT_TITLE}
      suffix={rangeWords(range)}
      capture={{ filename: "builder-codes-week-shares", claim: view && gained && gained.by > 0 ? `One builder went from ${pctText(gained.from)} to ${pctText(gained.to)} of the fees of ${followedText(read.data)} in ${weeks.length} weeks.` : undefined }}
      figures={
        gained &&
        lost && (
          <Figures>
            {gained.by > 0 && <Figure label="Gained the most" size="sm" value={builderLabel(rows[gained.index])} sub={`${points(gained.by)} of the fees, first week to last`} />}
            {lost.by < 0 && <Figure label="Lost the most" size="sm" value={builderLabel(rows[lost.index])} sub={`${points(lost.by)} of the fees`} />}
          </Figures>
        )
      }
      legend={
        <>
          <span className="flex items-center gap-1.5">
            <i aria-hidden className="inline-block h-2.5 w-14 shrink-0 rounded-[2px] bg-gradient-to-r from-series-2/10 to-series-2" />
            {`0% to ${pctText(view?.most ?? 0)} of the week's fees of ${followedText(read.data)}`}
          </span>
          <Legend items={[{ label: `The ${rows.length} largest of the range` }, { label: "Monday to Sunday UTC, whole weeks only" }, ...(view && view.left > 0 ? [{ label: `${view.left} ${view.left === 1 ? "week" : "weeks"} left out: not fully read` }] : []), { label: "No cell: no fee that week" }]} />
        </>
      }
      emptyLabel="Fewer than three whole weeks in this range"
      skeleton="block"
      reserveHeight={340}
      {...state}
    >
      {data && view && weeks.length >= LEAST_WEEKS && (
        <HeatGrid
          rowCount={rows.length}
          columnCount={weeks.length}
          rowHeight={26}
          rowLabel={(row) => <AppName row={rows[row]} />}
          paint={paint}
          axis={weeks.flatMap((week, index) => (index % every === 0 ? [{ index, label: formatUtcDay(week.start) }] : []))}
          label="Part of each week's builder fees taken by the largest builders"
          describe={(row, column) => {
            const share = view.shares[row][column];
            return `${builderLabel(rows[row])}, week of ${formatUtcDay(weeks[column].start)}: ${share === null ? "a day was not read" : pctText(share)}`;
          }}
          tip={(row, column) => {
            const share = view.shares[row][column];
            return (
              <>
                <TipTitle>{builderLabel(rows[row])}</TipTitle>
                <TipLine>{`${formatUtcDay(weeks[column].start)} to ${formatUtcDay(weeks[column].end)}`}</TipLine>
                <TipLine>
                  {share === null ? (
                    "A day of this week was not read for this builder"
                  ) : (
                    <>
                      <TipFigure label="Of the week's fees" value={pctText(share)} />
                      <TipFigure label="Builder fees" value={usdText(share * weeks[column].total)} />
                    </>
                  )}
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
