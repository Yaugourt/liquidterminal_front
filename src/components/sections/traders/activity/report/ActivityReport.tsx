"use client";

import { ReportChapter, ReportSheet, type ReportFinding } from "@/components/socle/ReportSheet";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { TradersActivity } from "@/services/traders";
import { changePercentText, countText, pctText, stampText } from "../../shared/labels";
import { WEEKDAYS } from "../model";

/** The Report of the Activity: how many addresses trade and how the hourly count moves, as sentences about counts. */
export function ActivityReport({ data, readAt }: { data: TradersActivity; readAt: number }) {
  const g = data.glance.data;
  const s = data.series.data;
  const w = data.weekday.data;
  const notRead = (what: string) => <p className="text-text-secondary">{`${what} could not be read for this Report.`}</p>;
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
      <ReportChapter id="counts" n={1} subject="Addresses that traded" title="The counts">
        {g ? (
          <p>
            {[
              g.traded24h ? `${countText(g.traded24h.count)} addresses traded in 24 hours` : null,
              g.traded7d ? `${countText(g.traded7d.count)} in 7 days${g.shares.dayOfWeek !== null ? ` (the 24 hours are ${pctText(g.shares.dayOfWeek)} of them)` : ""}` : null,
              g.traded30d ? `${countText(g.traded30d.count)} in 30 days` : null,
              g.tradedAll ? `${countText(g.tradedAll.count)} since the source starts` : null,
            ]
              .filter(Boolean)
              .join(", ")}
            .
          </p>
        ) : (
          notRead("The counts")
        )}
      </ReportChapter>
      <ReportChapter id="series" n={2} subject="Hourly samples" title="The 24 hour count over time">
        {s ? (
          <p>{`The API keeps a sample a hour since ${formatUtcDay(s.keptFrom)}. Over the window shown, the count peaked at ${countText(s.peak?.value)} (${stampText(s.peak?.time)}) and was lowest at ${countText(s.low?.value)} (${stampText(s.low?.time)}).${s.missingHours > 0 ? ` ${countText(s.missingHours)} hours have no sample.` : ""}`}</p>
        ) : (
          notRead("The hourly samples")
        )}
      </ReportChapter>
      <ReportChapter id="weekday" n={3} subject="Hourly samples" title="By weekday">
        {w && sorted.length > 0 ? (
          <p>{`Over ${countText(w.daysComplete)} complete UTC days, the mean count is highest on ${WEEKDAYS[sorted[0].weekday]} (${countText(Math.round(sorted[0].mean))}, ${sorted[0].days} days) and lowest on ${WEEKDAYS[sorted[sorted.length - 1].weekday]} (${countText(Math.round(sorted[sorted.length - 1].mean))}, ${sorted[sorted.length - 1].days} days).`}</p>
        ) : (
          notRead("The weekday means")
        )}
      </ReportChapter>
    </ReportSheet>
  );
}
