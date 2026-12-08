"use client";

import { useMemo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatCount, formatPct, formatPoints, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsPositioning, PositioningTotals } from "@/services/perps";
import { bookFigures, cohortFigures, cohortNoun, COHORT_NOT_MARKET, historyFigures, HISTORY_WINDOWS } from "../model";
import { usePositioningPanel, type PositioningRead } from "../usePositioningPanel";

const pick = (answer: PerpsPositioning) => answer.totals;
const isEmpty = (data: PositioningTotals) => data.grossNotional === 0 && data.markets === 0;

const share = (value: number | null) => formatPct(value, { decimals: 1, fallback: "" });

/**
 * The headline of the tab: how long the cohort of top traders is, what it holds, how its long share moved over
 * the window, how many positions it has, and who is in it. Every figure is the cohort's, never the market's; the
 * legend says so. A cell whose block was not read is left out and the panel says it is partial.
 */
export function RibbonPanel({ read }: { read: PositioningRead }) {
  const state = usePositioningPanel(read, pick, { isEmpty });
  const answer = read.data;
  const book = useMemo(() => (answer?.totals.data ? bookFigures(answer.totals.data) : null), [answer]);
  const moved = useMemo(() => (answer?.history.data ? historyFigures(answer.history.data, "share") : null), [answer]);
  const cohort = useMemo(() => (answer?.cohort.data ? cohortFigures(answer.cohort.data, answer.members.data?.rows ?? null) : null), [answer]);
  // The history cell is about the window the answer was read for, which may be the previous one while a switch loads.
  const windowLabel = answer ? (HISTORY_WINDOWS.find((window) => window.value === answer.hours)?.label ?? `${answer.hours}h`) : "";
  const move = moved && moved.change !== null && moved.first ? { change: moved.change, start: moved.first.value, above: moved.hoursAboveHalf, present: moved.present } : null;
  // A cell that cannot be drawn (no history block, or one with fewer than two hours) leaves the panel partial, never ready with a cell silently missing.
  const missing = answer !== null && (move === null || cohort === null);
  const status = state.status === "ready" && missing ? "partial" : state.status;
  // A cell is drawn only with its figures: the ribbon counts the ones that are.
  const cells = (book ? 3 : 0) + (move ? 1 : 0) + (cohort ? 1 : 0);

  return (
    <Panel
      id="perps-pos-ribbon"
      title="Positioning"
      suffix={`of ${cohortNoun(answer?.cohort.data ?? null)}`}
      flush
      skeleton="kpis"
      emptyLabel="The cohort holds no position"
      capture={{ filename: "positioning" }}
      legend={
        <>
          <Legend items={[{ label: "Long", tone: "native" }, { label: "Short", tone: "muted" }, { label: COHORT_NOT_MARKET }]} />
          <Legend items={[{ label: "Native perpetuals only" }]} />
        </>
      }
      {...state}
      status={status}
    >
      {book && (
        <Ribbon count={cells}>
          <RibbonCell
            label="Long share"
            value={share(book.longShare)}
            split={[
              { value: book.longUsd, tone: "native" },
              { value: book.shortUsd, tone: "muted" },
            ]}
            lines={[
              { label: "Long", value: formatUsdFigure(book.longUsd) },
              { label: "Short", value: formatUsdFigure(book.shortUsd) },
            ]}
          />
          <RibbonCell
            label="Net exposure"
            value={formatUsdFigure(book.netUsd, { signed: true })}
            lines={[
              { label: "Gross", value: formatUsdFigure(book.grossUsd) },
              { label: "Per wallet", value: formatUsdFigure(book.perWallet) },
            ]}
          />
          {move && (
            <RibbonCell
              label={`Long share, ${windowLabel}`}
              value={`${formatPoints(move.change * 100, { signed: true })} pts`}
              lines={[
                { label: "Start", value: share(move.start) },
                { label: "Hours over 50%", value: `${formatCount(move.above)} of ${formatCount(move.present)}` },
              ]}
            />
          )}
          <RibbonCell
            label="Positions"
            value={formatCount(book.longPositions + book.shortPositions)}
            split={[
              { value: book.longPositions, tone: "native" },
              { value: book.shortPositions, tone: "muted" },
            ]}
            lines={[
              { label: "Long", value: formatCount(book.longPositions) },
              { label: "Short", value: formatCount(book.shortPositions) },
            ]}
          />
          {cohort && (
            <RibbonCell
              label="Top traders"
              value={formatCount(cohort.size)}
              lines={[
                { label: "On both lists", value: cohort.onBoth === null ? "" : formatCount(cohort.onBoth) },
                cohort.churn ? { label: "In, out", value: `${formatCount(cohort.churn.entered)}, ${formatCount(cohort.churn.left)}` } : { label: "Read", value: `${formatCount(book.scanned)} of ${formatCount(cohort.size)}` },
              ]}
            />
          )}
        </Ribbon>
      )}
    </Panel>
  );
}

