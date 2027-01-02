"use client";

import { INCOME_ORIGINS, type IncomeWindowKey, type ReserveYield, type RevenueRecipients, type RevenueStatement } from "@/services/hype";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { RowName, type FoldColumn } from "../shared/FoldTable";
import { changeText, countText, dayText, dayYearText, hypeText, monthYearText, priceText, shareText, usdText } from "../shared/format";
import type { IncomeBarDay } from "../shared/income";
import { Swatch } from "../shared/ink";
import { ORIGIN_INK, ORIGIN_LABEL, reasonText, RULE_TEXT } from "../shared/labels";
import { quarterText, RECIPIENT, WINDOW_LABEL, type IncomeHypeQuarter } from "./model";
import type { IncomeMonth, IncomeReading } from "./trends";

type OriginRow = RevenueStatement["rows"][number];
export type StatementRow = { kind: "origin"; id: string; origin: OriginRow } | { kind: "total"; id: string; label: string; usd: ReadonlyMap<IncomeWindowKey, number> };

export function statementRows(data: RevenueStatement): StatementRow[] {
  const total = (id: string, label: string, of: (row: RevenueStatement["totals"][number]) => number): StatementRow => ({ kind: "total", id, label, usd: new Map(data.totals.map((row) => [row.key, of(row)])) });
  return [
    ...data.rows.map((origin): StatementRow => ({ kind: "origin", id: origin.origin, origin })),
    total("total", "Total", (row) => row.totalUsd),
    total("total-ex", "Total without the reserve yield", (row) => row.totalExcludingReserveUsd),
  ];
}

const cellOf = (row: OriginRow, key: IncomeWindowKey) => row.cells.find((cell) => cell.key === key);
/** `keys`: the windows the table shows. `phoneKey`: the one that stays in the row once folded. */
export function statementColumns(data: RevenueStatement, keys: readonly IncomeWindowKey[], phoneKey: IncomeWindowKey, full: boolean): FoldColumn<StatementRow>[] {
  const usd = (key: IncomeWindowKey): FoldColumn<StatementRow> => {
    const window = data.windows.find((candidate) => candidate.key === key);
    return {
      id: key,
      header: key === "lastFullDay" && window ? dayText(window.to) : WINDOW_LABEL[key],
      width: "auto",
      numeric: true,
      phone: key === phoneKey,
      cell: (row) => {
        if (row.kind === "total") return <b className="font-semibold">{usdText(row.usd.get(key))}</b>;
        const cell = cellOf(row.origin, key);
        return cell?.usd == null ? <NoData reason={reasonText(cell?.reason)} /> : usdText(cell.usd);
      },
    };
  };
  const columns: FoldColumn<StatementRow>[] = [
    {
      id: "origin",
      header: "Origin",
      width: "minmax(0,1.2fr)",
      cell: (row) =>
        row.kind === "total" ? (
          <b className="font-semibold">{row.label}</b>
        ) : (
          <RowName mark={<Swatch ink={ORIGIN_INK[row.origin.origin].ink} fill={ORIGIN_INK[row.origin.origin].estimated ? "estimated" : "plain"} />} sub={full && row.origin.firstDay ? `from ${dayYearText(row.origin.firstDay)}` : undefined}>
            {ORIGIN_LABEL[row.origin.origin]}
          </RowName>
        ),
    },
  ];
  if (full) columns.push({ id: "basis", header: "Basis", width: "minmax(0,1fr)", cell: (row) => (row.kind === "total" ? null : <RowName sub={RULE_TEXT[row.origin.rule]}>{row.origin.basis === "measured" ? "Measured" : "Estimated"}</RowName>) });
  columns.push(...keys.map(usd));
  columns.push({ id: "share", header: `Share of ${WINDOW_LABEL[phoneKey]}`, width: "auto", numeric: true, cell: (row) => (row.kind === "total" ? null : shareText(cellOf(row.origin, phoneKey)?.share) || <NoData reason={reasonText(cellOf(row.origin, phoneKey)?.reason)} />) });
  return columns;
}

type Recipient = RevenueRecipients["rows"][number];
/** The dollars of a recipient, said to be an estimate when they are HYPE valued at a close. */
const paidDollars = (row: Recipient) => <>{usdText(row.usd)}{row.valuation === "dayClose" ? <span className="ml-1 font-sans text-[12px] text-text-secondary">est.</span> : null}</>;
export const RECIPIENT_COLUMNS: readonly FoldColumn<Recipient>[] = [
  { id: "who", header: "Recipient", width: "minmax(0,1fr)", cell: (row) => <RowName sub={RECIPIENT[row.key].sub}>{RECIPIENT[row.key].label}</RowName> },
  { id: "hype", header: "HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.hype) || <NoData reason={reasonText(row.reason)} /> },
  { id: "usd", header: "Dollars", width: "auto", numeric: true, phone: true, cell: (row) => (row.usd === null ? <span className="font-sans text-[12px] text-text-secondary">{reasonText(row.reason)}</span> : paidDollars(row)) },
];

const VALUATION = { paid: "The dollars spent", dayClose: "HYPE at the close of each day" } as const;
/** The same table with the page to itself: what each one gets and how its dollars are counted have their own columns. */
export const RECIPIENT_WIDE_COLUMNS: readonly FoldColumn<Recipient>[] = [
  { id: "who", header: "Recipient", width: "minmax(0,1fr)", cell: (row) => RECIPIENT[row.key].label },
  { id: "what", header: "What it gets", width: "minmax(0,1.2fr)", cell: (row) => <span className="text-text-secondary">{RECIPIENT[row.key].what}</span> },
  { id: "rule", header: "How the dollars are counted", width: "minmax(0,1.2fr)", cell: (row) => <span className="text-text-secondary">{row.valuation ? VALUATION[row.valuation] : reasonText(row.reason)}</span> },
  RECIPIENT_COLUMNS[1],
  { id: "usd", header: "Dollars", width: "auto", numeric: true, phone: true, cell: (row) => (row.usd === null ? <NoData reason={reasonText(row.reason)} /> : paidDollars(row)) },
];

export interface PaymentRow {
  id: string;
  interval: string;
  dates: string;
  paidOn: string;
  usd: number | null;
  toFund: number | null;
  change: number | null;
  expected: boolean;
}
export function paymentRows(data: ReserveYield, late: boolean): PaymentRow[] {
  const span = (interval: { from: string; to: string }) => `${dayText(interval.from)} to ${dayText(interval.to)}`;
  return [
    ...data.payments.map((payment, i): PaymentRow => {
      const before = data.payments[i - 1]?.usd;
      return { id: String(payment.paidAt), interval: payment.interval ? String(payment.interval.index) : "", dates: payment.interval ? span(payment.interval) : "", paidOn: dayYearText(payment.day), usd: payment.usd, toFund: payment.sentToFund?.usd ?? null, change: before ? payment.usd / before - 1 : null, expected: false };
    }),
    { id: "next", interval: String(data.next.interval.index), dates: span(data.next.interval), paidOn: `expected ${dayYearText(data.next.expectedDay)}${late ? ", not received yet" : ""}`, usd: null, toFund: null, change: null, expected: true },
  ];
}
const absent = (row: PaymentRow, otherwise: string) => <NoData reason={row.expected ? "Not paid yet" : otherwise} />;
export const PAYMENT_COLUMNS: readonly FoldColumn<PaymentRow>[] = [
  { id: "paid", header: "Paid on", width: "minmax(0,1fr)", cell: (row) => <span className={row.expected ? "text-text-secondary" : undefined}>{row.paidOn}</span> },
  { id: "dates", header: "For the dates", width: "minmax(0,1fr)", cell: (row) => row.dates || <NoData reason="The payment matches no interval" /> },
  { id: "interval", header: "Interval", width: "auto", numeric: true, cell: (row) => row.interval || <NoData reason="The payment matches no interval" /> },
  { id: "usd", header: "Amount", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) || absent(row, "Not read") },
  { id: "fund", header: "To the fund", width: "auto", numeric: true, cell: (row) => usdText(row.toFund) || absent(row, "No transfer to the fund was found") },
  { id: "change", header: "Change", width: "auto", numeric: true, cell: (row) => changeText(row.change) || absent(row, "First payment") },
];

/** The income of a median day by quarter, in HYPE and in dollars. */
export const HYPE_COLUMNS: readonly FoldColumn<IncomeHypeQuarter>[] = [
  { id: "quarter", header: "Quarter", width: "minmax(0,1fr)", cell: (row) => quarterText(row.quarter) },
  { id: "hype", header: "Median day, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.medianHype) },
  { id: "usd", header: "Median income", width: "auto", numeric: true, cell: (row) => usdText(row.medianUsd) },
  { id: "close", header: "Median close", width: "auto", numeric: true, cell: (row) => priceText(row.medianCloseUsd) },
  { id: "days", header: "Days", width: "auto", numeric: true, cell: (row) => countText(row.days) },
];

export const MONTH_COLUMNS: readonly FoldColumn<IncomeMonth>[] = [
  { id: "month", header: "Month", width: "minmax(0,1fr)", cell: (row) => monthYearText(`${row.month}-01`) },
  { id: "usd", header: "Income", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  { id: "perDay", header: "Per day", width: "auto", numeric: true, cell: (row) => usdText(row.perDayUsd) },
  { id: "change", header: "Per day, against the month before", width: "auto", numeric: true, cell: (row) => (row.change === null ? <NoData reason="First month known" /> : <span className={row.change < 0 ? "text-down" : "text-up"}>{changeText(row.change)}</span>) },
  { id: "estimated", header: "Of which estimated", width: "auto", numeric: true, cell: (row) => usdText(row.estimatedUsd) },
  { id: "reserve", header: "Reserve payment, on top", width: "auto", numeric: true, cell: (row) => (row.reserveUsd > 0 ? usdText(row.reserveUsd) : <span className="text-text-tertiary">none</span>) },
  { id: "days", header: "Days read", width: "auto", numeric: true, cell: (row) => `${row.days} of ${row.of}` },
];

export const READING_COLUMNS = (head: string): readonly FoldColumn<IncomeReading>[] => [
  { id: "day", header: head, width: "minmax(0,1fr)", cell: (row) => dayYearText(row.day) },
  { id: "usd", header: "Income", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  { id: "range", header: "Range of BTC", width: "auto", numeric: true, cell: (row) => shareText(row.range) || <NoData reason="The prices of BTC were not read" /> },
];

/** One column an origin that has ever brought something in, then the total. */
export function dayColumns(rows: readonly IncomeBarDay[]): FoldColumn<IncomeBarDay>[] {
  const origins = INCOME_ORIGINS.filter((origin) => rows.some((row) => (row.byOrigin[origin] ?? 0) > 0));
  return [
    { id: "day", header: "Day", width: "minmax(0,1fr)", cell: (row) => dayYearText(row.day) },
    ...origins.map((origin): FoldColumn<IncomeBarDay> => ({ id: origin, header: ORIGIN_LABEL[origin], width: "auto", numeric: true, cell: (row) => (row.byOrigin[origin] === null ? <NoData reason={row.missing.includes(origin) ? "Not read" : "Before the first day of this origin"} /> : usdText(row.byOrigin[origin])) })),
    { id: "total", header: "Total", width: "auto", numeric: true, phone: true, cell: (row) => (row.totalUsd === null ? <NoData reason="An origin of the day was not read" /> : <b className="font-semibold">{usdText(row.totalUsd)}</b>) },
  ];
}
