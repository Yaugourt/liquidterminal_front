"use client";

import { useMemo } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { LineChart } from "@/components/socle/charts/LineChart";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { compactCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { BuilderCodesBuilder, BuilderCodesHistory, BuilderCodesHistoryMonth } from "@/services/builder-codes";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { dateText, pctText } from "../../hip3/shared/labels";
import { HatchKey, Key } from "../shared/Key";
import { fullCountText, usdText } from "../shared/labels";
import { bpText, onTenThousand } from "../trends/rates";
import { FILES_SOURCES } from "../trends/read";
import { bestMonth, daysView, type DayRow } from "./days";
import { historyWeeks, type HistoryWeek } from "./history";

type BuilderRead = ReadState<BuilderCodesBuilder>;

const pick = (answer: BuilderCodesBuilder) => answer.history;
const noDay = (data: BuilderCodesHistory) => data.daysRead === 0;
const HEIGHT = 220;
const FEW = <NoData reason="Too few days read to say it" />;
const known = (value: number | null, text: (n: number) => string, reason = "Not read") => (value === null ? <NoData reason={reason} /> : text(value));
const spanText = (from: string, to: string) => `${formatUtcDay(from)} to ${formatUtcDay(to)}`;

/** The marks of an axis of days, counted back from the last one so that the newest day is always named. */
const dayMarks = (days: readonly string[], every = 7) => days.flatMap((day, index) => ((days.length - 1 - index) % every === 0 ? [{ index, label: formatUtcDay(day) }] : []));

/** The read of the panels of this file: the block of the history, and what its days say. */
function useDays(read: BuilderRead) {
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty: noDay });
  const data = read.data?.history.data ?? null;
  const view = useMemo(() => (data ? daysView(data) : null), [data]);
  return { state, data, view, suffix: data ? spanText(data.days[0], data.lastDay) : "last 5 weeks" };
}

/** What the tip says of a day without a figure: its file is still to come, or it was missed. */
const absent = (data: BuilderCodesHistory, day: string) => (day > data.lastDay ? "Its file is not read yet" : "Not read");

/** The table of the days, newest first: the seven columns the charts of this page draw. */
export function DaysTable({ data, page }: { data: BuilderCodesHistory; page: number }) {
  const phone = useIsPhone();
  const { rows } = useMemo(() => daysView(data), [data]);
  const all: DataTableColumn<DayRow>[] = [
    { id: "day", header: "Day, UTC", width: "minmax(88px,1fr)", cell: (row) => dateText(row.day) },
    { id: "fees", header: "Builder fees", width: "minmax(88px,1fr)", numeric: true, cell: (row) => known(row.fees, usdText) },
    { id: "users", header: "Users", width: "minmax(64px,1fr)", numeric: true, cell: (row) => known(row.users, fullCountText) },
    { id: "new", header: "New users", width: "minmax(76px,1fr)", numeric: true, cell: (row) => known(row.newUsers, fullCountText) },
    { id: "volume", header: "Volume", width: "minmax(76px,1fr)", numeric: true, cell: (row) => known(row.volume, usdText) },
    { id: "perUser", header: "Fees per user", width: "minmax(92px,1fr)", numeric: true, cell: (row) => known(row.perUser, usdText, "No user that day") },
    { id: "bp", header: "App fee", width: "minmax(72px,1fr)", numeric: true, cell: (row) => known(row.bp, (value) => bpText(value, 2), "No volume that day") },
  ];
  return <DataTable caption="This builder day by day" columns={phone ? all.filter((column) => ["day", "fees", "users", "new"].includes(column.id)) : all} rows={rows} rowId={(row) => row.day} rowHeight={32} pageSize={page} captureRows={14} />;
}

/** The same five weeks in blocks of seven days, newest first. */
function WeeksTable({ data }: { data: BuilderCodesHistory }) {
  const rows = useMemo(() => historyWeeks(data).reverse(), [data]);
  const columns: DataTableColumn<HistoryWeek>[] = [
    { id: "week", header: "Seven days", width: "minmax(104px,1fr)", cell: (row) => spanText(row.from, row.to) },
    { id: "fees", header: "Builder fees", width: "minmax(80px,auto)", numeric: true, cell: (row) => known(row.fees, usdText, "A day of this week was not read") },
    { id: "users", header: "Users, median day", width: "minmax(72px,auto)", numeric: true, cell: (row) => known(row.medianUsers, (value) => fullCountText(Math.round(value))) },
    { id: "new", header: "New users", width: "minmax(72px,auto)", numeric: true, cell: (row) => known(row.newUsers, fullCountText, "A day of this week was not read") },
  ];
  return <DataTable caption="This builder week by week" columns={columns} rows={rows} rowId={(row) => row.from} rowHeight={32} captureRows={5} />;
}

/** Is it still finding new people: the users of each day, those who had never used this app under the others. In Tables, week by week.
 * These whole bars are the page's chart of users by day: the history panel above draws none when this one is there. */
export function NewUsersPanel({ read }: { read: BuilderRead }) {
  const tables = usePanelView() === "tables";
  const phone = useIsPhone();
  const { state, data, view, suffix } = useDays(read);
  const { newUsers, returning } = view ?? { newUsers: null, returning: null };
  const share = view?.newShare ?? null;
  return (
    <Panel
      id="builder-codes-new-users"
      title="Is it still finding new people?"
      suffix={suffix}
      capture={{ filename: "builder-codes-builder-new-users", claim: share !== null ? `On its median day, ${pctText(share)} of the users of this builder had never used it before.` : undefined }}
      figures={
        view && (
          <Figures>
            <Figure label="New each day" value={share === null ? FEW : pctText(share)} sub="of its users, median day" />
            <Figure label="New users" size="sm" value={view.found === null ? FEW : fullCountText(view.found)} sub="over the days read" />
          </Figures>
        )
      }
      legend={
        tables ? (
          <Legend items={[{ label: "New: never used this app before that day" }, { label: "Blocks of seven days ending on the last day read" }]} />
        ) : (
          <>
            <Key swatch="bg-series-1">New: never used this app before</Key>
            <Key swatch="bg-border-strong">Back again</Key>
            <Legend items={[{ label: "The whole bar: all users of the day" }, { label: "Wallets, not people" }]} />
          </>
        )
      }
      emptyLabel="No day of these weeks was read"
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      {data && tables ? (
        <WeeksTable data={data} />
      ) : (
        data &&
        newUsers &&
        returning && (
          <ChartFill height={HEIGHT}>
            {(height) => (
              <Bars
                height={height}
                from="end"
                minEvery={phone ? 10 : 7}
                whole
                label="Users of this builder by day, new and returning"
                axisText={(value) => compactCount(value, { fallback: "" })}
                slotText={(index) => formatUtcDay(data.days[index])}
                bars={data.days.map((day, index) => {
                  const [fresh, back] = [newUsers[index], returning[index]];
                  return fresh === null || back === null ? { key: day, value: null } : { key: day, value: fresh + back, parts: [{ value: fresh, className: "fill-series-1" }, { value: back, className: "fill-border-strong" }] };
                })}
                tip={(index) => {
                  const [fresh, back] = [newUsers[index], returning[index]];
                  return (
                    <>
                      <TipTitle>{dateText(data.days[index])}, UTC day</TipTitle>
                      <TipLine>
                        {fresh === null || back === null ? (
                          absent(data, data.days[index])
                        ) : (
                          <>
                            <TipFigure label="Users" value={fullCountText(fresh + back)} />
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
        )
      )}
    </Panel>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Dec 26", or "Dec 2026" where there is room. */
export const monthText = (month: string, whole = false) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${whole ? month.slice(0, 4) : month.slice(2, 4)}`;
/** Why a month is not compared: it is not over, or some of its days are missing. */
const cutText = (month: BuilderCodesHistoryMonth, last: boolean) => (last ? `${month.daysRead} days read so far` : `${month.daysRead} of ${month.days} days read`);

/** When was its best month: its fees by calendar month since its first day. A month that is not whole is hatched behind, and never the best one. */
export function MonthsPanel({ read }: { read: BuilderRead }) {
  const tables = usePanelView() === "tables";
  const { state, data } = useDays(read);
  const months = useMemo(() => data?.months ?? [], [data]);
  const best = useMemo(() => bestMonth(months), [months]);
  const last = months.length - 1;
  const newest = useMemo(() => months.map((month, index) => ({ ...month, index })).reverse(), [months]);
  const cut = months.some((month) => !month.whole);
  const columns: DataTableColumn<(typeof newest)[number]>[] = [
    { id: "month", header: "Month, UTC", width: "minmax(88px,1fr)", cell: (row) => monthText(row.month, true) },
    { id: "fees", header: "Builder fees", width: "minmax(80px,auto)", numeric: true, cell: (row) => known(row.fees, usdText, "No day of this month was read") },
    { id: "perDay", header: "Per day read", width: "minmax(88px,auto)", numeric: true, cell: (row) => known(row.fees !== null && row.daysRead > 0 ? row.fees / row.daysRead : null, usdText, "No day of this month was read") },
    { id: "days", header: "Days read", width: "minmax(72px,auto)", numeric: true, cell: (row) => `${row.daysRead}` },
  ];
  return (
    <Panel
      id="builder-codes-months"
      title="When was its best month?"
      suffix={months.length > 0 ? `since ${monthText(months[0].month, true)}` : "by month"}
      capture={{ filename: "builder-codes-builder-months", claim: best ? `Its best month was ${monthText(best.month, true)}: ${usdText(best.fees as number)} in builder fees.` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="Best whole month" value={best ? usdText(best.fees as number) : <NoData reason="No whole month was read" />} sub={best ? monthText(best.month, true) : undefined} />
            {months[last]?.fees != null && <Figure label={monthText(months[last].month, true)} size="sm" value={usdText(months[last].fees as number)} sub={months[last].whole ? "whole month" : cutText(months[last], true)} />}
          </Figures>
        )
      }
      legend={
        <>
          {!tables && <Key swatch="bg-series-1">Builder fees of the month</Key>}
          {!tables && cut && <HatchKey>Month not whole: compare its height with care</HatchKey>}
          {tables && <Legend items={[{ label: "Per day read: compares a month that is not over with the others" }]} />}
        </>
      }
      emptyLabel="No month was read"
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      {data && tables ? (
        <DataTable caption="Builder fees by month" columns={columns} rows={newest} rowId={(row) => row.month} rowHeight={32} pageSize={5} captureRows={12} />
      ) : (
        data && (
          <ChartFill height={HEIGHT}>
            {(height) => (
              <Bars
                height={height}
                from="end"
                label="Builder fees of this builder by month"
                axisText={formatUsdAxis}
                slotText={(index) => monthText(months[index].month)}
                valueText={usdText}
                bars={months.map((month) => ({ key: month.month, value: month.fees, partial: !month.whole }))}
                tip={(index) => {
                  const month = months[index];
                  return (
                    <>
                      <TipTitle>{monthText(month.month, true)}</TipTitle>
                      <TipLine>
                        {month.fees === null ? (
                          "Not read"
                        ) : (
                          <>
                            <TipFigure label="Builder fees" value={usdText(month.fees)} />
                            {month.daysRead > 0 && <TipFigure label="Per day read" value={usdText(month.fees / month.daysRead)} />}
                          </>
                        )}
                      </TipLine>
                      {!month.whole && <TipLine>{cutText(month, index === last)}</TipLine>}
                    </>
                  );
                }}
              />
            )}
          </ChartFill>
        )
      )}
    </Panel>
  );
}

/** One measure of the builder a day, as a line that breaks where a day was not read. */
function DayLinePanel({ read, id, title, legend, axis, text, of, median, claim, figure }: {
  read: BuilderRead;
  id: string;
  title: string;
  legend: readonly string[];
  axis: (value: number) => string;
  text: (value: number) => string;
  of: (view: ReturnType<typeof daysView>) => ReadonlyArray<number | null> | null;
  median: (view: ReturnType<typeof daysView>) => number | null;
  claim: (value: number) => string;
  figure: { label: string; sub: (value: number) => string };
}) {
  const { state, data, view, suffix } = useDays(read);
  const values = view ? of(view) : null;
  const middle = view ? median(view) : null;
  const given = values?.filter((value): value is number => value !== null) ?? [];
  const marks = useMemo(() => (data ? dayMarks(data.days) : []), [data]);
  return (
    <Panel
      id={id}
      title={title}
      suffix={suffix}
      capture={{ filename: id, claim: middle !== null ? claim(middle) : undefined }}
      figures={
        view && (
          <Figures>
            <Figure label={figure.label} value={middle === null ? FEW : text(middle)} sub={middle === null ? undefined : figure.sub(middle)} />
            {given.length > 0 && <Figure label="Lowest and highest day" size="sm" value={`${text(Math.min(...given))} to ${text(Math.max(...given))}`} />}
          </Figures>
        )
      }
      legend={<Legend items={legend.map((label) => ({ label }))} />}
      emptyLabel="No day of these weeks was read"
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      {data && values && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <LineChart
              height={height}
              values={values}
              marks={marks}
              gutter={56}
              formatValue={axis}
              label={title}
              describe={(index) => `${dateText(data.days[index])}: ${values[index] === null ? absent(data, data.days[index]) : text(values[index] as number)}`}
              tip={(index) => {
                const value = values[index];
                return (
                  <>
                    <TipTitle>{dateText(data.days[index])}, UTC day</TipTitle>
                    <TipLine>{value === null ? absent(data, data.days[index]) : <TipFigure label={figure.label.replace(/, median day$/, "")} value={text(value)} />}</TipLine>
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

const PER_USER_LEGEND = ["Builder fees of the day over its users of the day", "A day not read breaks the line"] as const;
export const PerUserDayPanel = ({ read }: { read: BuilderRead }) => (
  <DayLinePanel
    read={read}
    id="builder-codes-per-user-day"
    title="How much does it make per user?"
    legend={PER_USER_LEGEND}
    axis={formatUsdAxis}
    text={usdText}
    of={(view) => view.perUser}
    median={(view) => view.perUserMedian}
    claim={(value) => `This builder makes ${usdText(value)} from each user on its median day.`}
    figure={{ label: "Per user, median day", sub: () => "in builder fees" }}
  />
);

const PRICE_LEGEND = ["Builder fees over the volume of the same fills, in basis points", "The average paid: it also moves when its users change market"] as const;
export const PriceDayPanel = ({ read }: { read: BuilderRead }) => (
  <DayLinePanel
    read={read}
    id="builder-codes-price-day"
    title="Did it change its price?"
    legend={PRICE_LEGEND}
    axis={(value) => `${Number(value.toFixed(2))} bp`}
    text={(value) => bpText(value, 2)}
    of={(view) => view.bp}
    median={(view) => view.bpMedian}
    claim={(value) => `This builder charges ${bpText(value, 2)} on its median day, ${onTenThousand(value)}.`}
    figure={{ label: "App fee, median day", sub: onTenThousand }}
  />
);
