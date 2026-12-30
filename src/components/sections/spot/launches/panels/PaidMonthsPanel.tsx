"use client";

import { memo, useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars } from "@/components/socle/charts/Bars";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotLaunches } from "@/services/spot";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { FillHeight } from "../../shared/FillHeight";
import { amountText, dayText, hypeAmount, shareText } from "../../shared/labels";
import { Swatch } from "../../shared/marks";
import { blockNote } from "../../shared/reasons";
import { hypePaidByMonth, oneSaleMonths, type PaidMonth } from "../charts-model";
import { saleName } from "../cells";
import { monthText, paidText } from "../model";
import type { SpotLaunchesRead } from "../read";

const pick = (answer: SpotLaunches) => answer.sales;
const EXPECTED = ["liquidterminal"] as const;
const HEIGHT = 240;
const CHART_IMAGE = 190;

/** `May 25`, the word under a bar. */
const shortMonth = (month: number) => `${formatUtcDay(month).split(" ")[1]} ${String(new Date(month).getUTCFullYear()).slice(2)}`;
/** HYPE compact, as the scale writes it. */
const axisHype = (value: number) => (value === 0 ? "0" : amountText(value).replace(/\.0+(?=[KMB])/, ""));
const salesText = (count: number) => `${formatCount(count)} ${count === 1 ? "sale" : "sales"}`;

function monthTip(month: PaidMonth) {
  return (
    <>
      <TipTitle>{`${monthText(month.month)}${month.partial ? ", a month in part" : ""}`}</TipTitle>
      <TipLine>
        <TipFigure label="Paid" value={`${hypeAmount(month.paid)} HYPE`} />
        <TipFigure label="Sales" value={formatCount(month.sales)} />
      </TipLine>
      {month.largest && (
        <>
          <TipLine>
            <TipFigure label="Largest" value={paidText(month.largest.paid, month.largest.currency)} />
          </TipLine>
          <TipLine>{saleName(month.largest.token, month.largest.tokenReason)}</TipLine>
        </>
      )}
    </>
  );
}

/** The HYPE the winners of the auction paid, month by month: how much does the auction take? */
export const PaidMonthsPanel = memo(function PaidMonthsPanel({ read }: { read: SpotLaunchesRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => !data.rows.some((row) => row.currency === "HYPE") });
  const block = read.data?.sales ?? null;
  const data = block?.data ?? null;
  const readAt = block?.readAt ?? read.data?.asOf ?? 0;
  const months = useMemo(() => (data ? hypePaidByMonth(data.rows, data.splitAt, readAt) : []), [data, readAt]);
  const whole = months.filter((month) => !month.partial);
  const highest = whole.reduce<PaidMonth | null>((best, month) => (best === null || month.paid > best.paid ? month : best), null);
  const lastWhole = whole[whole.length - 1];
  const newest = months[months.length - 1];
  const note = block ? blockNote(block) : null;
  const claim = lastWhole ? `The winners of the spot deploy auction paid ${hypeAmount(lastWhole.paid)} HYPE in ${monthText(lastWhole.month)}, over ${salesText(lastWhole.sales)}.` : undefined;

  return (
    <Panel
      id="spot-launches-paid-months"
      title="HYPE paid per month"
      suffix={data && months.length > 0 ? `${formatCount(months.length)} months` : "HYPE"}
      capture={{ filename: "spot-hype-paid-per-month", claim }}
      figures={
        data &&
        newest && (
          <Figures>
            {lastWhole && <Figure label="Last full month" value={amountText(lastWhole.paid)} sub={`HYPE, ${monthText(lastWhole.month)}`} />}
            {highest && <Figure label="Highest month" size="sm" value={amountText(highest.paid)} sub={`HYPE, ${monthText(highest.month)}`} />}
            {newest.partial && <Figure label="Month so far" size="sm" value={amountText(newest.paid)} sub={`HYPE, ${monthText(newest.month)}`} />}
          </Figures>
        )
      }
      legend={
        data && (
          <Legend className="!whitespace-normal">
            <Swatch className="bg-series-1" label="HYPE paid, by UTC month of the sale" />
            {months.some((month) => month.partial) && <span>{`Hatched: a month in part (HYPE from ${dayText(data.splitAt)}, the last one to the read)`}</span>}
            <span>Sales in USDC, before that day, are another unit: not added</span>
            {oneSaleMonths(months).map((month) => (
              <span key={month.month}>{`${monthText(month.month)}: one sale is ${shareText((month.largest?.paid ?? 0) / month.paid)} of it`}</span>
            ))}
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      emptyLabel="No sale in HYPE"
      {...state}
    >
      {data && (
        <FillHeight min={HEIGHT} image={CHART_IMAGE}>
          {(height) => (
            <Bars
              label="HYPE paid at the spot deploy auction per month"
              bars={months.map((month) => ({ key: String(month.month), value: month.paid, partial: month.partial }))}
              axisText={axisHype}
              slotText={(index) => shortMonth(months[index]?.month ?? 0)}
              tip={(index) => (months[index] ? monthTip(months[index]) : null)}
              from="end"
              height={height}
            />
          )}
        </FillHeight>
      )}
    </Panel>
  );
});
