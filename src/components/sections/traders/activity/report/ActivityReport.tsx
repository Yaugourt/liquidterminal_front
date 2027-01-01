"use client";

import type { DataTableColumn } from "@/components/socle/DataTable";
import { ReportChapter, ReportSheet, type ReportFinding } from "@/components/socle/ReportSheet";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { Block, TradersActivity, TradersDays } from "@/services/traders";
import { ReportFigure, ReportTable } from "../../../perpetuals/shared/report-parts";
import { changePercentText, countText, missingText, oldText, pctText, stampText } from "../../shared/labels";
import { asDayCounts, judgedDays, moveDays, moveHalves, WEEKDAYS, weekdayHabits } from "../model";
import { WeekdayDots } from "../panels/WeekdayDots";

/** The count of a day is the sample of its last hour. */
const LAST_HOUR = 23 * 3_600_000;

interface CountRow {
  id: string;
  label: string;
  count: number;
}

const COUNT_COLUMNS: DataTableColumn<CountRow>[] = [
  { id: "window", header: "Window", width: "minmax(96px,1fr)", cell: (row) => row.label },
  { id: "count", header: "Addresses that traded", width: "minmax(96px,1fr)", numeric: true, cell: (row) => countText(row.count) },
];

/** The Report of the Activity: how many addresses trade and how the hourly count moves, as sentences about counts. */
export function ActivityReport({ data, closed, readAt }: { data: TradersActivity; closed: TradersDays | null; readAt: number }) {
  const g = data.glance.data;
  const s = data.series.data;
  const active = closed?.active.data?.rows ?? [];
  // The closed days of the Screen, not the days of the hourly window above: one base for both, so one busiest weekday.
  const days = asDayCounts(active);
  const last = judgedDays(days).at(-1);
  const halves = moveHalves(moveDays(active, closed?.btc.data?.rows ?? []));
  const notRead = (what: string, block: Block<unknown> | null | undefined) => <p className="text-text-secondary">{missingText(what, block)}</p>;
  const counts: CountRow[] = g
    ? [
        ...(g.traded24h ? [{ id: "24h", label: "24 hours", count: g.traded24h.count }] : []),
        ...(g.traded7d ? [{ id: "7d", label: "7 days", count: g.traded7d.count }] : []),
        ...(g.traded30d ? [{ id: "30d", label: "30 days", count: g.traded30d.count }] : []),
        ...(g.tradedAll ? [{ id: "all", label: "Since the source starts", count: g.tradedAll.count }] : []),
      ]
    : [];
  const sorted = weekdayHabits(days).sort((a, b) => b.median - a.median);
  const findings: ReportFinding[] = [
    ...(g?.traded24h ? [{ id: "traded", text: `${countText(g.traded24h.count)} addresses traded in the last 24 hours.` }] : []),
    ...(s?.change ? [{ id: "change", text: `The hourly 24 hour count moved ${changePercentText(s.change.pct)} from ${stampText(s.change.from.time)} to ${stampText(s.change.to.time)}.` }] : []),
  ];

  return (
    <ReportSheet
      kicker="Traders"
      title="How many addresses trade, hour by hour"
      deck="Counts of addresses with at least one fill, and the hourly samples the API keeps of the 24 hour count."
      readAt={new Date(readAt)}
      findings={findings}
      sources={[
        { n: 1, label: "The data source, counts and rankings of addresses that traded, most active lists" },
        { n: 2, label: "Liquid Terminal API, hourly samples of the 24 hour count" },
      ]}
    >
      <ReportChapter
        id="counts"
        n={1}
        subject="Addresses that traded"
        title="The counts"
        figure={
          counts.length > 1 && (
            <ReportFigure label="Table 1" caption="Addresses with at least one fill, by window" note="Each window counts addresses on its own; the longer ones contain the shorter ones.">
              <ReportTable caption="Addresses that traded, by window" columns={COUNT_COLUMNS} rows={counts} rowId={(row) => row.id} />
            </ReportFigure>
          )
        }
      >
        {g ? (
          <p>
            {g.traded24h ? `${countText(g.traded24h.count)} addresses traded in the last 24 hours` : "The 24 hour count was not read"}
            {g.traded7d && g.shares.dayOfWeek !== null ? `, ${pctText(g.shares.dayOfWeek)} of the ${countText(g.traded7d.count)} that traded in 7 days` : ""}.
            {counts.length > 1 ? " The 30 day and all-time counts are in Table 1." : ""}
            {oldText(data.glance)}
          </p>
        ) : (
          notRead("The counts", data.glance)
        )}
      </ReportChapter>
      <ReportChapter id="series" n={2} subject="Hourly samples" title="The 24 hour count over time">
        {s ? (
          <p>{`The API keeps one sample an hour since ${formatUtcDay(s.keptFrom)}. Over the window shown, the count peaked at ${countText(s.peak?.value)} (${stampText(s.peak?.time)}) and was lowest at ${countText(s.low?.value)} (${stampText(s.low?.time)}).${s.missingHours > 0 ? ` ${countText(s.missingHours)} hours have no sample.` : ""}${oldText(data.series, s.points.at(-1)?.time ?? null)}`}</p>
        ) : (
          notRead("The hourly samples", data.series)
        )}
      </ReportChapter>
      <ReportChapter
        id="weekday"
        n={3}
        subject="Closed days"
        title="By weekday"
        figure={
          sorted.length > 1 && (
            <ReportFigure label="Figure 1" caption="Addresses that traded in each UTC day, by weekday" note="One dot a day; the tick is the weekday's median and blue the last seven days counted. The scale is fitted, not from zero.">
              <WeekdayDots days={days} />
            </ReportFigure>
          )
        }
      >
        {sorted.length > 1 ? (
          <p>{`Over the ${countText(days.length)} closed UTC days stored since ${formatUtcDay(days[0].day)}, the median day is highest on ${WEEKDAYS[sorted[0].weekday]} (${countText(Math.round(sorted[0].median))}) and lowest on ${WEEKDAYS[sorted[sorted.length - 1].weekday]} (${countText(Math.round(sorted[sorted.length - 1].median))}). Each day is the count at its last hour, which covers that day alone.${oldText(closed?.active, days[days.length - 1].day + LAST_HOUR)}`}</p>
        ) : (
          notRead("The days", closed?.active)
        )}
      </ReportChapter>
      <ReportChapter id="last-day" n={4} subject="Closed days" title="The last closed day">
        {last ? (
          <p>
            {`${countText(last.value)} addresses traded on ${WEEKDAYS[last.weekday]} ${formatUtcDay(last.day)}`}
            {last.against !== null && last.usual !== null ? `, ${changePercentText(last.against * 100)} against the median ${WEEKDAYS[last.weekday]} before it (${countText(Math.round(last.usual))}, over ${countText(last.over)})` : ""}.
            {halves && halves.calm.median !== null && halves.moving.median !== null
              ? ` On the days BTC moved ${pctText(halves.cut)} or more, the median day has ${countText(Math.round(halves.moving.median))} addresses, against ${countText(Math.round(halves.calm.median))} on the others.`
              : ""}
          </p>
        ) : (
          notRead("The closed days", closed?.active)
        )}
      </ReportChapter>
    </ReportSheet>
  );
}
