"use client";

import { INCOME_ORIGINS, type HypeRevenue } from "@/services/hype";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import type { FoldColumn } from "../shared/FoldTable";
import { changeText, countText, dayText, dayYearText, hypeText, plural, shareText, usdText } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { originsLacking, originsNotRead } from "../shared/income";
import { ORIGIN_INK, ORIGIN_LABEL, originNames } from "../shared/labels";
import { ChapterTable, HypeReport, hypeSources, type HypeChapter } from "../shared/report";
import { nextPayment, nextPaymentText } from "../shared/reserve";
import { HYPE_COLUMNS, MONTH_COLUMNS, PAYMENT_COLUMNS, paymentRows, RECIPIENT_COLUMNS, statementColumns, statementRows } from "./columns";
import { feesStart, feesStartIn, heldTop, incomeHypeQuarters, incomeHypeSummary, incomeInHype, knownQuarters, quarterLacks, quarterText, type Quarter } from "./model";
import { IncomeHypeChart } from "./panels/IncomeHypeChart";
import { THIRDS } from "./panels/WildDaysPanel";
import { incomeMonths, noWholeDayText, twoYears, wildDays } from "./trends";

/** The months of the table, the newest first: the Screen has them all. */
const MONTHS = 13;
const MONTH_REPORT = ["month", "usd", "perDay", "change", "days"];

const quarterColumns = (start: string | null): readonly FoldColumn<Quarter>[] => [
  { id: "quarter", header: "Quarter", width: "minmax(0,1fr)", cell: (row) => (feesStartIn(row, start) ? `${quarterText(row.quarter)}, fees from ${dayText(start ?? row.from)}` : row.whole ? quarterText(row.quarter) : `${quarterText(row.quarter)}, ${dayText(row.from)} to ${dayText(row.to)}`) },
  { id: "total", header: "Income", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.totalUsd) },
  { id: "ex", header: "Without reserve", width: "auto", numeric: true, cell: (row) => usdText(row.totalExcludingReserveUsd) },
  { id: "estimated", header: "Estimated", width: "auto", numeric: true, cell: (row) => usdText(row.estimatedUsd) },
  { id: "perps", header: "Perps", width: "auto", numeric: true, cell: (row) => (row.byOrigin.perp === null || row.totalUsd <= 0 ? <NoData reason="Not read" /> : shareText(row.byOrigin.perp / row.totalUsd)) },
];

export function RevenueReport({ data, onRetry }: { data: HypeRevenue; onRetry: () => void }) {
  const sources = hypeSources();
  const chapters: HypeChapter[] = [];
  const n = () => chapters.length + 1;
  const { statement, windows, daily, quarters, recipients, reserveYield } = data;
  const origins = windows.data?.origins ?? statement.data?.rows ?? [];
  const start = feesStart(origins);

  const month = windows.data?.windows.find((window) => window.key === "30d");
  if (statement.data && month) {
    const s = statement.data;
    const top = [...s.rows].map((row) => ({ origin: row.origin, cell: row.cells.find((cell) => cell.key === "30d") })).sort((a, b) => (b.cell?.usd ?? 0) - (a.cell?.usd ?? 0))[0];
    const stats = daily.data?.stats.find((row) => row.key === "30d");
    const lacks = originsLacking(month, origins);
    const none = daily.data ? noWholeDayText(daily.data) : null;
    chapters.push({
      id: "statement",
      subject: "Income by origin",
      title: `${usdText(month.totalUsd)} of protocol income in 30 days${lacks.length > 0 ? `, ${plural(lacks.length, "origin")} not read` : ""}`,
      text: (
        <>
          Over the 30 days to {dayText(month.to)}, {usdText(month.measuredUsd)} was measured and {usdText(month.estimatedUsd)} estimated. {lacks.length > 0 && <>That total is not complete, it lacks what was not read: {originNames(lacks)}. </>}{top?.cell?.usd != null && <>{ORIGIN_LABEL[top.origin]} brought in the most, {usdText(top.cell.usd)}, {shareText(top.cell.share)} of the total. </>}
          {month.reserveUsd > 0 && <>Without the reserve payment of {usdText(month.reserveUsd)} the total is {usdText(month.totalExcludingReserveUsd)}. </>}
          {stats?.lowestExcludingReserve && stats.highestExcludingReserve && <>Days went from {usdText(stats.lowestExcludingReserve.usd)} to {usdText(stats.highestExcludingReserve.usd)}, the reserve payment aside. </>}
          {none && <>{none}. This Report then has no average day, no month and no income in HYPE. </>}
          This is what the protocol takes in, not what holders receive. {sources.cite("statement", "Income by origin", statement)}
        </>
      ),
      figure: <ChapterTable n={n()} caption={`Income by origin, to ${dayText(month.to)}`} note="Hatched: estimated. Figure 1 gives the shares." columns={statementColumns(s, ["7d", "30d", "52w", "all"], "30d", false).filter((column) => column.id !== "share")} rows={statementRows(s)} rowId={(row) => row.id} />,
    });
  }
  if (quarters.data) {
    const known = knownQuarters(quarters.data.quarters, start);
    const last = known.at(-1);
    if (last) {
      const lacks = quarterLacks(last, originsNotRead(origins));
      const lacksText = lacks && (lacks.names ? `${lacks.names} were never read` : lacks.short);
      chapters.push({
        id: "quarters",
        subject: "By quarter",
        title: `${quarterText(last.quarter)}${last.whole ? "" : " so far"}: ${usdText(last.totalUsd)}${lacks ? `, ${lacks.short}` : ""}`,
        text: <>{!last.whole ? `The quarter runs to ${dayText(last.to)} here, so it is not comparable with a full one.` : lacksText ? "The last quarter is over." : "The last quarter is complete."}{lacksText && <> Its total is not complete: {lacksText}.</>}{last.reserveUsd > 0 && <> It includes {usdText(last.reserveUsd)} of reserve yield; without it the quarter stands at {usdText(last.totalExcludingReserveUsd)}.</>}{start && <> The fees are known from {dayYearText(start)}{known.some((q) => feesStartIn(q, start)) && <>, so the quarter of that day is not a full one</>}.</>} {sources.cite("quarters", "Income by quarter", quarters)}</>,
        figure: <ChapterTable n={n()} caption="Income by calendar quarter" note="Perps: share of the income of the quarter." columns={quarterColumns(start)} rows={[...known].reverse()} rowId={(row) => row.quarter} />,
      });
    }
  }
  const months = daily.data ? incomeMonths(daily.data) : [];
  if (daily.data && months.length > 1) {
    const years = twoYears(daily.data);
    chapters.push({
      id: "months",
      subject: "By month",
      title: years ? `${usdText(years.lastTotal)} in the last 365 days, ${changeText(years.lastTotal / years.beforeTotal - 1)} on the year before` : `${plural(months.length, "month")} of income`,
      text: <>{years && <>The 365 days before brought in {usdText(years.beforeTotal)}. Both totals leave the reserve payments out{years.notRead > 0 && <>, and the {plural(years.notRead, "day")} not read</>}. </>}Months are compared by their average day, so one that is not over compares with a whole one. {sources.cite("in-hype", "Income per day and closes of HYPE", daily)}</>,
      figure: <ChapterTable n={n()} caption={`Income by month, the last ${Math.min(MONTHS, months.length)}`} note="Without the reserve payments." columns={MONTH_COLUMNS.filter((column) => MONTH_REPORT.includes(column.id))} rows={[...months].reverse().slice(0, MONTHS)} rowId={(row) => row.month} />,
    });
  }
  const wild = daily.data ? wildDays(daily.data) : null;
  if (wild) {
    const ratio = wild.wild.medianUsd / wild.calm.medianUsd;
    chapters.push({
      id: "wild-days",
      subject: "Income and the swings of BTC",
      title: `The wildest days of BTC bring in ${ratio.toFixed(1)} times the calmest`,
      text: <>The last {plural(wild.dots.length, "day")} with an income and a price range of BTC, cut in three. On the wildest third, where BTC moved {shareText(wild.wild.from)} or more between its lowest and its highest price, the median day took in {usdText(wild.wild.medianUsd)}; on the calmest, {usdText(wild.calm.medianUsd)}. The two go together; that does not say one causes the other.{wild.notKnown > 0 && <> {plural(wild.notKnown, "day")} without the range of BTC {wild.notKnown === 1 ? "is" : "are"} left out.</>} {sources.cite("in-hype", "Income per day and closes of HYPE", daily)}</>,
      figure: (
        <ChapterTable n={n()} caption="Median income of a day, by the range of BTC" note="Range: highest over lowest price of BTC in the UTC day." rows={[...THIRDS].reverse()} rowId={(row) => row.id}
          columns={[
            { id: "third", header: "Days", width: "minmax(0,1fr)", cell: (row) => row.label },
            { id: "range", header: "Range of BTC", width: "auto", numeric: true, cell: (row) => `${shareText(wild[row.id].from)} to ${shareText(wild[row.id].to)}` },
            { id: "median", header: "Median income", width: "auto", numeric: true, phone: true, cell: (row) => usdText(wild[row.id].medianUsd) },
            { id: "days", header: "Number", width: "auto", numeric: true, cell: (row) => countText(wild[row.id].days) },
          ]}
        />
      ),
    });
  }
  const inHype = daily.data ? incomeInHype(daily.data) : [];
  const s = incomeHypeSummary(inHype, inHype);
  if (s) {
    chapters.push({
      id: "in-hype",
      subject: "Income in HYPE",
      title: `A median day of income buys ${hypeText(s.last.median)} HYPE`,
      text: <>That is the median of the 30 days to {dayYearText(s.last.to)}, each day&apos;s income divided by the close of HYPE that day.{s.yearBefore && <> A year before it was {hypeText(s.yearBefore.median)} HYPE.</>} The highest day was {dayYearText(s.highest.day)} with {hypeText(s.highest.hype)} HYPE, the lowest {dayYearText(s.lowest.day)} with {hypeText(s.lowest.hype)}. The figure moves with the income and with the price: when HYPE costs more, the same income buys less.{s.estimatedShare !== null && <> {shareText(s.estimatedShare)} of the income counted here is estimated.</>} {sources.cite("in-hype", "Income per day and closes of HYPE", daily)}</>,
      figure: <ChapterTable n={n()} caption="The median day of each quarter" note="Without the reserve payments. Days with a full income and a close only." columns={HYPE_COLUMNS} rows={[...incomeHypeQuarters(inHype)].reverse()} rowId={(row) => row.quarter} />,
    });
  }
  if (recipients.data) {
    const r = recipients.data;
    const fund = r.rows.find((row) => row.key === "assistanceFund");
    const unknown = r.rows.filter((row) => row.usd === null).length;
    chapters.push({
      id: "recipients",
      subject: "Who receives",
      title: fund?.usd != null ? `The Assistance Fund bought ${usdText(fund.usd)} of HYPE` : "The part of each recipient is not known",
      text: <>From {dayText(r.from)} to {dayText(r.to)}, {plural(r.daysRead, "day")} read of {r.daysExpected}{fund?.hype != null && <>, the fund bought {hypeText(fund.hype)} HYPE</>}. {unknown > 0 && <>{plural(unknown, "recipient")} {unknown === 1 ? "has" : "have"} no amount, because no source we read publishes it. </>}{sources.cite("recipients", "Recipients", recipients)}</>,
      figure: <ChapterTable n={n()} caption={`Recipients, ${dayText(r.from)} to ${dayText(r.to)}`} note="Est.: HYPE at the close of each day." columns={RECIPIENT_COLUMNS} rows={r.rows} rowId={(row) => row.key} twoLines />,
    });
  }
  if (reserveYield.data) {
    const r = reserveYield.data;
    chapters.push({
      id: "reserve",
      subject: "Reserve yield",
      title: `${usdText(r.paidInAllUsd)} of reserve yield in ${plural(r.payments.length, "payment")}`,
      text: <>The next payment is {nextPaymentText(r, reserveYield.readTo)}. The date is inferred: the past payments came {r.next.rule.payoutLagDays} days after intervals of {r.next.rule.intervalDates} dates, and {r.next.paymentsMatchingRule} of {r.next.paymentsSeen} match that rule. {r.sentNextDay.count} of {r.sentNextDay.of} were sent to the Assistance Fund the next day. {sources.cite("reserve", "Reserve yield", reserveYield)}</>,
      figure: <ChapterTable n={n()} caption="Payments of the reserve yield" note="Change: from the payment before." columns={PAYMENT_COLUMNS.filter((column) => column.id !== "dates" && column.id !== "interval")} rows={paymentRows(r, nextPayment(r, reserveYield.readTo).late)} rowId={(row) => row.id} />,
    });
  }
  const figures: HeadFigure[] = [];
  if (month && windows.data) {
    const read = INCOME_ORIGINS.flatMap((origin) => (month.byOrigin[origin] === null ? [] : [{ origin, usd: month.byOrigin[origin] }]));
    const lacks = originsLacking(month, origins);
    if (read.length > 0) {
      figures.push({
        id: "origins",
        caption: "Protocol income over 30 days, by origin",
        note: `${dayText(month.from)} to ${dayText(month.to)}. Hatched: estimated.${lacks.length > 0 ? ` Not read: ${lacks.map((origin) => ORIGIN_LABEL[origin]).join(", ")}.` : ""} Not what holders receive. ${sources.cite("statement", "Income by origin", windows)}`,
        drawing: <BarRows heads={{ label: "Origin", value: "Dollars", more: "Share" }} rows={read.map(({ origin, usd }) => ({ id: origin, label: ORIGIN_LABEL[origin], parts: [{ value: usd, ...ORIGIN_INK[origin] }], value: usdText(usd), more: month.totalUsd > 0 ? shareText(usd / month.totalUsd) : "" }))} />,
      });
    }
  }
  if (s) {
    const held = heldTop(inHype.flatMap((row) => row.hype ?? []));
    figures.push({
      id: "in-hype",
      caption: "HYPE that a day of income buys",
      note: `Blue: median of 30 days. Grey: each UTC day.${held ? ` ${plural(held.held, "day")} above the scale: open marks on the top edge.` : ""} Without the reserve payments. ${sources.cite("in-hype", "Income per day and closes of HYPE", daily)}`,
      drawing: <IncomeHypeChart rows={inHype} cap={held?.cap} height={180} />,
    });
  }
  return (
    <HypeReport figures={figures} page={data.page} tab="Revenue" chapters={chapters} sources={sources} onRetry={onRetry} deck="What the Hyperliquid protocol takes in, by origin, from the same readings as the Screen."
      method={[
        "Measured income is counted or paid in dollars. Spot auctions paid in HYPE are valued at the close of their day.",
        "Estimated income is worked out: spot fees double the share the protocol keeps; HYPE paid for HIP-3 auctions and priority fees is valued at the close of its UTC day.",
        "A day that lacks an origin is in no average. An amount no source publishes is left out, not guessed.",
      ]}
    />
  );
}
