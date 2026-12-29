import type { ReactNode } from "react";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Block } from "@/services/spot/types";
import type { SpotBookHoursData, SpotBookHoursPair } from "@/services/spot/book-hours";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { noted, sourceText } from "../../shared/report-parts";
import { FitTable } from "../../shared/report-tables";
import { PairLinks } from "../../shared/TokenLink";
import { bpText, hourText } from "../hours-model";

/* The chapter of the Report on the cost of an order by hour of the day. */

const NONE = "No hour stands out for this pair";
const THIN = "Some hours have too few readings";

const hourCell = (row: SpotBookHoursPair, hours: (pair: NonNullable<SpotBookHoursPair["verdict"]>) => number[], bp: (pair: NonNullable<SpotBookHoursPair["verdict"]>) => number) =>
  row.verdict?.clear ? `${hourText(hours(row.verdict)[0])}, ${bpText(bp(row.verdict))}` : <NoData reason={row.verdict ? NONE : THIN} />;

const COLUMNS: ReadonlyArray<FitColumn<SpotBookHoursPair>> = [
  { id: "pair", header: "Pair", width: track(72, true), need: 72, fold: 0, cell: (row) => <PairLinks pair={row} /> },
  { id: "days", header: "Days", width: track(40), need: 40, fold: 1, numeric: true, cell: (row) => formatCount(row.days) },
  { id: "low", header: "Cheapest, UTC", width: track(104), need: 104, fold: 0, numeric: true, cell: (row) => hourCell(row, (v) => v.cheapestHours, (v) => v.cheapestBp) },
  { id: "high", header: "Dearest, UTC", width: track(104), need: 104, fold: 0, numeric: true, cell: (row) => hourCell(row, (v) => v.dearestHours, (v) => v.dearestBp) },
];

export interface HoursChapter {
  subject: string;
  title: string;
  text: string;
  caption: string;
  note: (source: number) => string;
  source: string;
  figure: ReactNode;
}

/** The chapter, or null while no pair has a curve: the Report writes only what has figures. */
export function hoursChapter(block: Block<SpotBookHoursData> | null): HoursChapter | null {
  const data = block?.data;
  const pairs = data?.pairs.filter((pair) => pair.hours.length > 0) ?? [];
  if (!block || !data || pairs.length === 0) return null;
  const clear = pairs.filter((pair) => pair.verdict?.clear).length;
  const read = `${formatCount(pairs.length)} ${pairs.length === 1 ? "pair" : "pairs"} read`;
  return {
    subject: "Hour of the day",
    title:
      clear > 0
        ? `${formatCount(clear)} of the ${read} ${clear === 1 ? "has" : "have"} an hour of the day that stands out for the cost of a $${formatCount(data.rules.orderUsd)} order.`
        : `No hour of the day stands out for the cost of a $${formatCount(data.rules.orderUsd)} order on the ${read}.`,
    text: `For each UTC hour, the median over the recorded days of the cost of the order. A cheapest and a dearest hour are named only when the gap between them is more than the usual spread between days, and more still while few days are recorded. A pair needs ${formatCount(data.rules.minDays)} full days.`,
    caption: "Cheapest and dearest hour of the day, by pair",
    note: (source) => noted("Median cost in basis points of the mid price.", block as Block<unknown>, [source]),
    source: sourceText("the hourly record of the spot order books", block as Block<unknown>),
    figure: <FitTable caption="Cheapest and dearest hour by pair" columns={COLUMNS} rows={pairs} rowId={(row) => row.coin} />,
  };
}
