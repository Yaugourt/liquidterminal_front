"use client";

import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { ONE_LINE_IN_CAPTURE, RowName, type FoldColumn } from "../shared/FoldTable";
import { changeText, dayYearText, hypeText, monthYearText, plural, priceText } from "../shared/format";
import type { Fall, PriceDay, PriceMonth } from "./trends";

/* The columns of the tables of the page that are read from the daily candles, used by the Screen and by the Report. */

const CANDLE = "The prices of the day were not read";
const Change = ({ value, reason }: { value: number | null; reason: string }) => (value === null ? <NoData reason={reason} /> : <span className={value < 0 ? "text-down" : "text-up"}>{changeText(value)}</span>);

const TWO_LINES = `grid justify-items-end ${ONE_LINE_IN_CAPTURE}`;
export const FALL_COLUMNS: readonly FoldColumn<Fall>[] = [
  { id: "peak", header: "From the peak of", width: "minmax(0,1fr)", cell: (row) => <RowName sub={priceText(row.peakUsd)}>{dayYearText(row.peakDay)}</RowName> },
  { id: "low", header: "Lowest close", width: "auto", numeric: true, cell: (row) => <span className={TWO_LINES}><span>{priceText(row.lowUsd)}</span><span className="font-sans text-[12px] leading-4 text-text-secondary">{dayYearText(row.lowDay)}</span></span> },
  { id: "depth", header: "Fall", width: "auto", numeric: true, phone: true, cell: (row) => <span className="text-down">{changeText(row.depth)}</span> },
  { id: "back", header: "Back at the peak", width: "auto", numeric: true, cell: (row) => <span className={TWO_LINES}><span>{row.backDay ? dayYearText(row.backDay) : "not yet"}</span><span className="font-sans text-[12px] leading-4 text-text-secondary">{plural(row.days, "day")}</span></span> },
];

export const MONTH_COLUMNS: readonly FoldColumn<PriceMonth>[] = [
  { id: "month", header: "Month", width: "minmax(0,1fr)", cell: (row) => <>{monthYearText(`${row.month}-01`)}{row.days < row.of && <span className="ml-2 text-[12px] text-text-secondary">{`${row.days} of ${row.of} days`}</span>}</> },
  { id: "close", header: "Close", width: "auto", numeric: true, cell: (row) => priceText(row.closeUsd) },
  { id: "change", header: "HYPE", width: "auto", numeric: true, phone: true, cell: (row) => <Change value={row.change} reason="First month known" /> },
  { id: "btc", header: "BTC", width: "auto", numeric: true, cell: (row) => <Change value={row.btc} reason="No close of BTC to compare" /> },
  { id: "high", header: "Highest price", width: "auto", numeric: true, cell: (row) => priceText(row.highUsd) || <NoData reason={CANDLE} /> },
  { id: "low", header: "Lowest price", width: "auto", numeric: true, cell: (row) => priceText(row.lowUsd) || <NoData reason={CANDLE} /> },
  { id: "volume", header: "Traded on spot, HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.volumeHype) || <NoData reason="The volume of at least one day was not read" /> },
];

export const DAY_COLUMNS: readonly FoldColumn<PriceDay>[] = [
  { id: "day", header: "Day", width: "minmax(0,1fr)", cell: (row) => dayYearText(row.day) },
  { id: "close", header: "Close", width: "auto", numeric: true, phone: true, cell: (row) => priceText(row.closeUsd) || <NoData reason="No close" /> },
  { id: "change", header: "HYPE", width: "auto", numeric: true, phone: true, cell: (row) => <Change value={row.change} reason="No close to compare" /> },
  { id: "btc", header: "BTC", width: "auto", numeric: true, cell: (row) => <Change value={row.btc} reason="No close of BTC to compare" /> },
  { id: "high", header: "Highest price", width: "auto", numeric: true, cell: (row) => priceText(row.highUsd) || <NoData reason={CANDLE} /> },
  { id: "low", header: "Lowest price", width: "auto", numeric: true, cell: (row) => priceText(row.lowUsd) || <NoData reason={CANDLE} /> },
  { id: "volume", header: "Traded, HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.volumeHype) || <NoData reason="The volume of the day was not read" /> },
];
