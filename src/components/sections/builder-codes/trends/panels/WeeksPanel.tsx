"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { BuilderCodesTrends, BuilderCodesWeek, BuilderCodesWeeks, Reasoned } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { changeText } from "../../../hip3/shared/labels";
import { fullCountText, reasonText, usdText } from "../../shared/labels";
import { FILES_SOURCES, type TrendsRead } from "../read";

const pick = (answer: BuilderCodesTrends) => answer.weeks;
const isEmpty = (data: BuilderCodesWeeks) => data.rows.length === 0;

/** `30 Nov to 6 Dec`. */
export const weekText = (week: Pick<BuilderCodesWeek, "start" | "end">) => `${formatUtcDay(week.start)} to ${formatUtcDay(week.end)}`;

const figure = (value: Reasoned, text: (n: number) => string) => (value.value === null ? <NoData reason={reasonText(value.reason)} /> : text(value.value));

/** The weeks that carry figures, and the one line that lists the others. */
export function weeksView(data: BuilderCodesWeeks) {
  const complete = data.rows.filter((row) => row.complete);
  const partial = data.rows.filter((row) => !row.complete);
  const max = Math.max(1, ...complete.map((row) => row.builderFees.value ?? 0));
  return { complete, partial, max };
}

export function partialLine(partial: readonly BuilderCodesWeek[]): string {
  const started = partial.filter((week) => week.daysRead > 0);
  const before = partial.length - started.length;
  const parts = started.map((week) => `${weekText(week)} (${week.daysRead} of 7 days read)`);
  if (before > 0) parts.push(`${before} earlier ${before === 1 ? "week" : "weeks"} with no stored day`);
  return `No figure for ${partial.length} ${partial.length === 1 ? "week" : "weeks"}, a day was not read: ${parts.join(", ")}.`;
}

/**
 * The last 13 weeks, Monday to Sunday UTC. A week has figures only when all seven days were read, and its change is
 * given only against a complete week. The weeks that are not complete are one line under the table, not rows of
 * dashes.
 */
export function WeeksPanel({ read }: { read: TrendsRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty });
  const data = read.data?.weeks.data ?? null;
  const view = useMemo(() => (data ? weeksView(data) : null), [data]);

  const columns = useMemo((): DataTableColumn<BuilderCodesWeek>[] => {
    const max = view?.max ?? 1;
    return [
      { id: "week", header: "Week, UTC", width: "minmax(0,1fr)", cell: (row) => weekText(row) },
      {
        id: "fees",
        header: "Builder fees",
        width: "minmax(132px,auto)",
        numeric: true,
        cell: (row) => (
          <span className="flex flex-col items-end leading-5">
            <span>{figure(row.builderFees, usdText)}</span>
            <i aria-hidden className="mt-1 block h-[3px] rounded-[1px] bg-series-1" style={{ width: `${Math.max(2, Math.round(((row.builderFees.value ?? 0) / max) * 100))}%` }} />
          </span>
        ),
      },
      { id: "change", header: "Change", width: "minmax(72px,auto)", numeric: true, cell: (row) => figure(row.change, changeText) },
      { id: "pairs", header: "Pairs per day", width: "minmax(96px,auto)", numeric: true, cell: (row) => figure(row.pairsPerDay, (n) => fullCountText(Math.round(n))) },
    ];
  }, [view?.max]);

  const latest = view?.complete[0] ?? null;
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
      legend={<Legend items={[{ label: "Only complete weeks have figures" }, { label: "Change: between two complete weeks" }, { label: "Pairs: builder-user pairs a day, summed over builders" }]} />}
      emptyLabel="No week to show"
      skeleton="block"
      reserveHeight={420}
      {...state}
    >
      {data && view && (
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
          {view.partial.length > 0 && <p className="mt-3 text-[13px] leading-5 text-text-secondary" data-testid="partial-weeks">{partialLine(view.partial)}</p>}
        </>
      )}
    </Panel>
  );
}
