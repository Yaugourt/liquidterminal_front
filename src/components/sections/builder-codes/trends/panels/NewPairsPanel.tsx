"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill, usePanelView, useViewRows } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { compactCount } from "@/lib/formatters/numberFormatting";
import type { BuilderCodesPairs, BuilderCodesTrends, BuilderCodesTrendsRange } from "@/services/builder-codes";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { dateText, pctText } from "../../../hip3/shared/labels";
import { Key } from "../../shared/Key";
import { fullCountText, usdText } from "../../shared/labels";
import { BuilderDayBars, type DayStack } from "../charts/BuilderDayBars";
import { lastIndexWith, medianOf, rangeWords } from "../model";
import { FILES_SOURCES, type TrendsRead } from "../read";
import { dayRows, type TrendsDayRow } from "../tables";

export const NEW_PAIRS_TITLE = "Are apps still finding new users?";
const pick = (answer: BuilderCodesTrends) => answer.pairs;
const isEmpty = (data: BuilderCodesPairs) => data.days.length === 0;
const axis = (value: number) => compactCount(value, { fallback: "" });
const NOT_READ = <NoData reason="This day was not read" />;
const known = (value: number | null, text: (n: number) => string) => (value === null ? NOT_READ : text(value));

/** Every day of the range as a row, newest first: what the daily charts of the page draw. */
function DayTable({ data }: { data: BuilderCodesTrends }) {
  const phone = useIsPhone();
  const page = useViewRows(10, 20);
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const rows = useMemo(() => dayRows(data), [data]);
  if (phone) {
    return (
      <PhoneCards
        rows={rows}
        rowId={(row) => row.day}
        title="Day by day"
        description="The days of the range, newest first."
        card={(row) => <PhoneCard head={dateText(row.day)} values={[<CardValue key="f" label="Builder fees" value={known(row.fees, usdText)} />, <CardValue key="p" label="Pairs" value={known(row.pairs, fullCountText)} />, <CardValue key="n" label="New" value={known(row.newPairs, fullCountText)} />]} />}
      />
    );
  }
  const columns: FitColumn<TrendsDayRow>[] = [
    { id: "day", header: "Day, UTC", width: track(104, true), need: 104, fold: 0, cell: (row) => dateText(row.day) },
    { id: "fees", header: "Builder fees", width: track(96), need: 96, fold: 0, numeric: true, cell: (row) => known(row.fees, usdText) },
    { id: "pairs", header: "Pairs", width: track(80), need: 80, fold: 0, numeric: true, cell: (row) => known(row.pairs, fullCountText) },
    { id: "new", header: "New pairs", width: track(80), need: 80, fold: 1, numeric: true, cell: (row) => known(row.newPairs, fullCountText) },
    { id: "each", header: "Fees per pair", width: track(96), need: 96, fold: 2, numeric: true, cell: (row) => known(row.perPair, usdText) },
    { id: "active", header: "Active builders", width: track(108), need: 108, fold: 4, numeric: true, cell: (row) => known(row.active, fullCountText) },
    { id: "top10", header: "Largest 10", width: track(84), need: 84, fold: 3, numeric: true, cell: (row) => known(row.top10, pctText) },
  ];
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption="Builder codes day by day" columns={fitColumns(columns, width)} rows={rows} rowId={(row) => row.day} rowHeight={32} pageSize={page} captureRows={14} />
    </div>
  );
}

/** The builder-user pairs of each day, those seen for the first time under the ones that came back. In Tables, every daily figure of the page, day by day. */
export function NewPairsPanel({ read, range }: { read: TrendsRead; range: BuilderCodesTrendsRange }) {
  const tables = usePanelView() === "tables";
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty });
  const data = read.data?.pairs.data ?? null;
  const view = useMemo(() => {
    if (!data?.newPairs) return null;
    const fresh = data.newPairs;
    const back = data.pairs.map((value, index) => (value === null || fresh[index] == null ? null : value - (fresh[index] as number)));
    const stacks: DayStack[] = [
      { key: "new", fill: "fill-series-1", values: fresh.map((value, index) => (back[index] === null ? null : value)) },
      { key: "back", fill: "fill-border-strong", values: back },
    ];
    return { fresh, back, stacks, share: medianOf(data.pairs.map((value, index) => (!value || fresh[index] == null ? null : (fresh[index] as number) / value))) };
  }, [data]);
  const last = data ? lastIndexWith(data.pairs) : -1;
  const words = rangeWords(range);
  const none = <NoData reason="No day of this range was read" />;
  return (
    <Panel
      id="builder-codes-new-pairs"
      title={tables ? "Day by day" : NEW_PAIRS_TITLE}
      suffix={words}
      capture={{ filename: tables ? "builder-codes-day-by-day" : "builder-codes-new-users", claim: !tables && view && view.share !== null ? `On the median day, ${pctText(view.share)} of the users of an app had never used it before.` : undefined }}
      figures={
        data &&
        !tables && (
          <Figures>
            <Figure label="New each day" value={view === null || view.share === null ? none : pctText(view.share)} sub="of the pairs, median day" />
            <Figure label="Builder-user pairs" size="sm" value={last < 0 ? none : fullCountText(data.pairs[last] as number)} sub={last < 0 ? undefined : dateText(data.days[last])} />
          </Figures>
        )
      }
      legend={
        tables ? (
          <Legend items={[{ label: "Pairs: one user of one app; a user of two counts twice" }, { label: "New: first day of that user in the files read for that app" }, { label: "Largest 10: their share of the day's fees" }]} />
        ) : (
          <>
            <Key swatch="bg-series-1">New to an app, not new to Hyperliquid</Key>
            <Key swatch="bg-border-strong">Back again</Key>
            <Legend items={[{ label: "New: first day in the files read for that app" }, { label: "A user of two apps counts twice" }]} />
          </>
        )
      }
      emptyLabel="No day was read in this range"
      skeleton="block"
      reserveHeight={260}
      {...state}
    >
      {tables && read.data && data && <DayTable data={read.data} />}
      {!tables && data && view && (
        <ChartFill height={200}>
          {(height) => (
            <BuilderDayBars
              days={data.days}
              stacks={view.stacks}
              label={`Builder-user pairs per day over ${words}, new and returning`}
              formatAxis={axis}
              formatTop={(value) => fullCountText(value)}
              height={height}
              tip={(index) => {
                const [fresh, back] = [view.fresh[index], view.back[index]];
                return (
                  <>
                    <TipTitle>{dateText(data.days[index])}, UTC day</TipTitle>
                    <TipLine>
                      {fresh == null || back === null ? (
                        "Not read"
                      ) : (
                        <>
                          <TipFigure label="New" value={fullCountText(fresh)} />
                          <TipFigure label="Back again" value={fullCountText(back)} />
                          {fresh + back > 0 && <TipFigure label="New, of all" value={pctText(fresh / (fresh + back))} />}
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
    </Panel>
  );
}
