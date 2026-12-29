"use client";

import type { ReactNode } from "react";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { SOURCES } from "@/components/socle/sources";
import { formatCount, formatPct } from "@/lib/formatters/numberFormatting";
import type { NewMarketVolume } from "@/services/hip3/new-market-volume";
import type { OffHours } from "@/services/hip3/off-hours";
import { readNote, ReportTable } from "../../../perpetuals/shared/report-parts";
import { headlineKept, keptFigures, offHoursSummary, type Kept } from "./model";

export interface CandleChapter {
  chapter: { id: string; subject: string; title: string; text: string };
  figure: { label: string; caption: string; note: ReactNode; figure: ReactNode };
}

const share = (value: number) => formatPct(value, { decimals: 0, fallback: "" });

interface MeasureRow {
  label: string;
  value: string;
}
const MEASURES: DataTableColumn<MeasureRow>[] = [
  { id: "measure", header: "Measure", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "value", header: "Share", width: "72px", numeric: true, cell: (row) => row.value },
];

const KEPT_COLUMNS: DataTableColumn<Kept>[] = [
  { id: "age", header: "Against day 1", width: "minmax(0,1fr)", cell: (row) => `Day ${row.age}` },
  { id: "median", header: "Middle market", width: "minmax(104px,auto)", numeric: true, cell: (row) => share(row.median!) },
  { id: "markets", header: "Markets", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.markets) },
  { id: "lower", header: "Traded less", width: "minmax(88px,auto)", numeric: true, cell: (row) => formatCount(row.lower) },
];

/**
 * The chapters of the two charts drawn from candles: written only when there are figures, after the other chapters.
 * `cite` gives a source its number, `label` the next table its own.
 */
export function candleChapters(offHours: OffHours | null, newMarket: NewMarketVolume | null, cite: (key: string, text: string) => number, label: () => string): CandleChapter[] {
  const chapters: CandleChapter[] = [];
  const closed = offHours?.block?.data;
  const summary = closed ? offHoursSummary(closed.days) : null;
  if (offHours?.block && closed && summary) {
    const source = cite("off-hours", `${SOURCES.hyperliquid.label}, hourly candles of ${formatCount(closed.markets.length)} HIP-3 stock markets${readNote(offHours.block.readAt)}.`);
    const caption = `Stock markets, volume traded while New York was closed, ${formatCount(summary.days)} days`;
    const rows: MeasureRow[] = [
      { label: "All days, while closed", value: share(summary.share) },
      ...(summary.tradingShare !== null ? [{ label: "NYSE trading days, while closed", value: share(summary.tradingShare) }] : []),
      { label: "Weekends and holidays, of all volume", value: share(summary.closedDaysShare) },
    ];
    chapters.push({
      chapter: {
        id: "off-hours",
        subject: "Stocks while New York is closed",
        title: `${share(summary.share)} of the volume of the largest HIP-3 stock markets traded while New York was closed`,
        text: `The markets are ${closed.markets.join(", ")}. New York is open from 9:30 to 16:00 on the days of the exchange, to 13:00 on its early closes; an hourly candle cannot split 9:30, so the 9:00 hour is counted as open. Weekends and holidays are closed all day.`,
      },
      figure: {
        label: label(),
        caption,
        note: `A day is a New York date; dollars are units times the closing price of each hour. Source ${source}.`,
        figure: <ReportTable caption={caption} columns={MEASURES} rows={rows} rowId={(row) => row.label} />,
      },
    });
  }
  const young = newMarket?.block?.data;
  const kept = young ? keptFigures(young.markets) : [];
  const headline = headlineKept(kept);
  if (newMarket?.block && young && headline) {
    const source = cite("new-market-volume", `${newMarket.block.source.flatMap((id) => (id in SOURCES ? [SOURCES[id as keyof typeof SOURCES].label] : [])).join(" and ")}, volume of each HIP-3 market by day since its listing${readNote(newMarket.block.readAt)}.`);
    const caption = "Volume after listing, each market against its own first day";
    chapters.push({
      chapter: {
        id: "new-market-volume",
        subject: "Volume after listing",
        title: `The middle HIP-3 market traded ${share(headline.median!)} of its first-day volume ${headline.age} days after listing`,
        text: "Day 1 is the first whole UTC day after the listing. Each line compares the markets that have both days, so the lines do not hold the same markets: a market listed less than 90 days ago is not in the day 90 line yet. Delisted markets are counted.",
      },
      figure: {
        label: label(),
        caption,
        note: `Days read so far: ${formatCount(young.fromTable)} from the hourly record, ${formatCount(young.fromCandles)} from daily candles (units times closing price). Source ${source}.`,
        figure: <ReportTable caption={caption} columns={KEPT_COLUMNS} rows={kept} rowId={(row) => String(row.age)} />,
      },
    });
  }
  return chapters;
}
