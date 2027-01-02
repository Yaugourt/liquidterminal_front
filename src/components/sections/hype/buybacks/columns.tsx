"use client";

import type { BuybackDays, BuybackPrices } from "@/services/hype";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import type { FoldColumn } from "../shared/FoldTable";
import { changeText, countText, dayYearText, hypeText, priceText, shareText, usdText } from "../shared/format";
import { hourText, type HourOfDay } from "./model";
import { placeInRange, type PriceRow } from "./prices";

/* The columns of the tables of the page, used by the Screen and by the Report. */

export type EveryDayRow = BuybackDays["days"][number] & { price: PriceRow | null };
export const everyDay = (days: BuybackDays, prices: BuybackPrices | null): EveryDayRow[] => {
  const byDay = new Map(prices?.days.map((row) => [row.day, row]));
  return [...days.days].reverse().map((row) => ({ ...row, price: byDay.get(row.day) ?? null }));
};
const NO_CANDLE = "The prices of the day were not read";
// The image has room for six: the place in the day is made of the two it leaves out.
export const EVERY_DAY_COLUMNS: readonly FoldColumn<EveryDayRow>[] = [
  { id: "day", header: "Day", width: "minmax(0,1fr)", cell: (row) => dayYearText(row.day) },
  { id: "usd", header: "Spent", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  { id: "hype", header: "HYPE bought", width: "auto", numeric: true, cell: (row) => hypeText(row.hype) },
  { id: "paid", header: "Average price", width: "auto", numeric: true, cell: (row) => (row.hype > 0 ? priceText(row.usd / row.hype) : <NoData reason="No purchase" />) },
  { id: "low", header: "Lowest of the day", width: "auto", numeric: true, captureHide: true, cell: (row) => priceText(row.price?.lowUsd) || <NoData reason={NO_CANDLE} /> },
  { id: "high", header: "Highest", width: "auto", numeric: true, captureHide: true, cell: (row) => priceText(row.price?.highUsd) || <NoData reason={NO_CANDLE} /> },
  { id: "place", header: "Place in the day", width: "auto", numeric: true, cell: (row) => shareText(row.price && placeInRange(row.price)) || <NoData reason={NO_CANDLE} /> },
  { id: "change", header: "HYPE that day", width: "auto", numeric: true, cell: (row) => (row.price?.change == null ? <NoData reason={NO_CANDLE} /> : <span className={row.price.change < 0 ? "text-down" : "text-up"}>{changeText(row.price.change)}</span>) },
];

export const HOUR_COLUMNS: readonly FoldColumn<HourOfDay>[] = [
  { id: "hour", header: "Hour, UTC", width: "minmax(0,1fr)", cell: (row) => <span className="mono">{`${hourText(row.hour)} to ${hourText((row.hour + 1) % 24)}`}</span> },
  { id: "median", header: "Median hour", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.median) || <NoData reason="Too few hours read" /> },
  { id: "lowest", header: "Lowest", width: "auto", numeric: true, cell: (row) => usdText(row.lowest) },
  { id: "highest", header: "Highest", width: "auto", numeric: true, cell: (row) => usdText(row.highest) },
  { id: "none", header: "With no purchase", width: "auto", numeric: true, cell: (row) => countText(row.noPurchase) },
  { id: "read", header: "Hours read", width: "auto", numeric: true, cell: (row) => countText(row.read) },
];
