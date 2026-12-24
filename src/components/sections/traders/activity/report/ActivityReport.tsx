"use client";

import type { DataTableColumn } from "@/components/socle/DataTable";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet, type ReportFinding } from "@/components/socle/ReportSheet";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { TradersActivity } from "@/services/traders";
import { ReportFigure, ReportTable } from "../../../perpetuals/shared/report-parts";
import { changePercentText, countText, pctText, stampText } from "../../shared/labels";
import { WEEKDAYS } from "../model";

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
export function ActivityReport({ data, readAt }: { data: TradersActivity; readAt: number }) {
  const g = data.glance.data;
  const s = data.series.data;
  const w = data.weekday.data;
  const notRead = (what: string) => <p className="text-text-secondary">{`${what} could not be read for this Report.`}</p>;
  const counts: CountRow[] = g
    ? [
        ...(g.traded24h ? [{ id: "24h", label: "24 hours", count: g.traded24h.count }] : []),
        ...(g.traded7d ? [{ id: "7d", label: "7 days", count: g.traded7d.count }] : []),
        ...(g.traded30d ? [{ id: "30d", label: "30 days", count: g.traded30d.count }] : []),
        ...(g.tradedAll ? [{ id: "all", label: "Since the source starts", count: g.tradedAll.count }] : []),
      ]
    : [];
  const sorted = w ? [...w.days].sort((a, b) => b.mean - a.mean) : [];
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
          </p>
        ) : (
          notRead("The counts")
        )}
      </ReportChapter>
      <ReportChapter id="series" n={2} subject="Hourly samples" title="The 24 hour count over time">
        {s ? (
          <p>{`The API keeps one sample an hour since ${formatUtcDay(s.keptFrom)}. Over the window shown, the count peaked at ${countText(s.peak?.value)} (${stampText(s.peak?.time)}) and was lowest at ${countText(s.low?.value)} (${stampText(s.low?.time)}).${s.missingHours > 0 ? ` ${countText(s.missingHours)} hours have no sample.` : ""}`}</p>
        ) : (
          notRead("The hourly samples")
        )}
      </ReportChapter>
      <ReportChapter
        id="weekday"
        n={3}
        subject="Hourly samples"
        title="By weekday"
        figure={
          w &&
          w.days.length > 1 && (
            <ReportFigure label="Figure 1" caption="Mean of the 24 hour count, by weekday" note="Mean over the complete UTC days kept; the label of each row gives how many.">
              <RankBar
                caption="Mean of the 24 hour count per weekday, complete UTC days"
                head={["Weekday", "", "Mean, 24h count"]}
                rows={[...w.days]
                  .sort((a, b) => a.weekday - b.weekday)
                  .map((day) => ({ id: String(day.weekday), label: `${WEEKDAYS[day.weekday]}, ${day.days} days`, segments: [{ value: day.mean, tone: "native" as const }], value: countText(Math.round(day.mean)) }))}
              />
            </ReportFigure>
          )
        }
      >
        {w && sorted.length > 0 ? (
          <p>{`Over ${countText(w.daysComplete)} complete UTC days, the mean count is highest on ${WEEKDAYS[sorted[0].weekday]} (${countText(Math.round(sorted[0].mean))}) and lowest on ${WEEKDAYS[sorted[sorted.length - 1].weekday]} (${countText(Math.round(sorted[sorted.length - 1].mean))}).`}</p>
        ) : (
          notRead("The weekday means")
        )}
      </ReportChapter>
    </ReportSheet>
  );
}
