"use client";

import { memo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars } from "@/components/socle/charts/Bars";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotCurrency, SpotLaunches, SpotMonths } from "@/services/spot";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { FillHeight } from "../../shared/FillHeight";
import { dayText, shareText } from "../../shared/labels";
import { Swatch } from "../../shared/marks";
import { blockNote } from "../../shared/reasons";
import { busiestMonth, emptiestMonth, monthText } from "../model";
import type { SpotLaunchesRead } from "../read";

const pick = (answer: SpotLaunches) => answer.months;
const EXPECTED = ["liquidterminal"] as const;
/** The least height of the chart; it takes what the panel beside it leaves. */
const HEIGHT = 190;
/** The chart of a Capture image. */
const CHART_IMAGE = 180;
const ERAS: Array<{ value: SpotCurrency; label: string }> = [
  { value: "HYPE", label: "HYPE" },
  { value: "USDC", label: "USDC" },
];

/** `May 25`, the word under a bar. */
const shortMonth = (month: number) => `${formatUtcDay(month).split(" ")[1]} ${String(new Date(month).getUTCFullYear()).slice(2)}`;
const total = <T,>(list: readonly T[], of: (item: T) => number) => list.reduce((sum, item) => sum + of(item), 0);

function HypeFigures({ months }: { months: NonNullable<SpotMonths["hype"]> }) {
  const ended = total(months, (month) => month.ended);
  const none = total(months, (month) => month.noSale);
  const emptiest = emptiestMonth(months);
  return (
    <Figures>
      <Figure label="Slots ended" value={formatCount(ended)} sub={months.length > 0 ? `since ${monthText(months[0].month)}` : ""} />
      <Figure label="No sale" size="sm" value={formatCount(none)} sub={ended > 0 ? `${shareText(none / ended)} of them` : ""} />
      {emptiest && <Figure label="Emptiest month" size="sm" word value={monthText(emptiest.month)} sub={`${formatCount(emptiest.noSale)} of ${formatCount(emptiest.ended)} unsold`} />}
    </Figures>
  );
}

function UsdcFigures({ months, until }: { months: SpotMonths["usdc"]; until: number | null }) {
  const busiest = busiestMonth(months);
  return (
    <Figures>
      {busiest && <Figure label="Busiest month" value={formatCount(busiest.sales)} sub={`${monthText(busiest.month)}, sales`} />}
      <Figure label="Months" size="sm" value={formatCount(months.length)} sub={until === null ? "with a sale" : `with a sale, until ${dayText(until)}`} />
    </Figures>
  );
}

/** Each month: in HYPE the slots that ended, sold at the floor, above it or with no sale; in USDC the sales. */
export const MonthsPanel = memo(function MonthsPanel({ read }: { read: SpotLaunchesRead }) {
  const [picked, setCurrency] = useState<SpotCurrency>("HYPE");
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.months ?? null;
  const data = block?.data ?? null;
  const hype = data?.hype ?? null;
  const usdc = data?.usdc ?? [];
  // With no computed slot the HYPE era has no month to draw: the USDC era is what there is.
  const counted = !data || hype !== null;
  const currency: SpotCurrency = counted ? picked : "USDC";
  const note = block ? blockNote(block) : null;
  const until = read.data?.sales.data?.splitAt ?? null;
  const claim =
    currency === "HYPE"
      ? hype && `${formatCount(total(hype, (month) => month.atFloor + month.aboveFloor))} of ${formatCount(total(hype, (month) => month.ended))} slots of the spot deploy auction that ended were sold.`
      : data && `${formatCount(total(usdc, (month) => month.sales))} sales in USDC at the spot deploy auction in ${formatCount(usdc.length)} months.`;

  const drawing = (height: number) => {
    if (currency === "HYPE") {
      if (!hype) return null;
      return (
        <Bars
          bars={hype.map((month) => ({
            key: String(month.month),
            value: month.ended,
            parts: [
              { value: month.atFloor, className: "fill-series-1" },
              { value: month.aboveFloor, className: "fill-series-4" },
              { value: month.noSale, className: "fill-border-strong" },
            ],
          }))}
          label="Slots ended per month"
          axisText={formatCount}
          slotText={(index) => shortMonth(hype[index].month)}
          tip={(index) => (
            <>
              <TipTitle>{monthText(hype[index].month)}</TipTitle>
              <TipLine>
                <TipFigure label="Slots ended" value={formatCount(hype[index].ended)} />
              </TipLine>
              <TipLine>
                <TipFigure label="At the floor" value={formatCount(hype[index].atFloor)} />
                <TipFigure label="Above it" value={formatCount(hype[index].aboveFloor)} />
                <TipFigure label="No sale" value={formatCount(hype[index].noSale)} />
              </TipLine>
            </>
          )}
          from="end"
          whole
          height={height}
        />
      );
    }
    if (usdc.length === 0) return <p className="text-[13px] leading-5 text-text-secondary">No sale in USDC</p>;
    return (
      <Bars
        bars={usdc.map((month) => ({ key: String(month.month), value: month.sales, parts: [{ value: month.sales, className: "fill-series-5" }] }))}
        label="Sales per month in the USDC era"
        axisText={formatCount}
        slotText={(index) => shortMonth(usdc[index].month)}
        tip={(index) => (
          <>
            <TipTitle>{monthText(usdc[index].month)}</TipTitle>
            <TipLine>
              <TipFigure label="Sales" value={formatCount(usdc[index].sales)} />
              {usdc[index].free > 0 && <TipFigure label="Paid 0" value={formatCount(usdc[index].free)} />}
            </TipLine>
          </>
        )}
        from="end"
        whole
        height={height}
      />
    );
  };

  return (
    <Panel
      id="spot-launches-months"
      title="Sales per month"
      suffix={currency}
      control={counted ? <PanelSegment<SpotCurrency> label="Unit paid" options={ERAS} value={currency} onChange={setCurrency} /> : undefined}
      controlWraps
      capture={{ filename: "spot-launches-per-month", claim: claim ?? undefined }}
      figures={data && (currency === "HYPE" ? hype && <HypeFigures months={hype} /> : <UsdcFigures months={usdc} until={until} />)}
      legend={
        <Legend className="!whitespace-normal" items={[
            ...(currency === "HYPE" ? [{ label: "Month the slot started" }] : [{ label: "Month of the sale" }]),
            ...(counted ? [] : [{ label: "The months in HYPE are not counted: the slots are not computed" }]),
            ...(note ? [{ label: note }] : []),
          ]}>
          {currency === "HYPE" ? (
            <>
              <Swatch className="bg-series-1" label="Sold at the floor" />
              <Swatch className="bg-series-4" label="Sold above it" />
              <Swatch className="bg-border-strong" label="No sale" />
            </>
          ) : (
            <Swatch className="bg-series-5" label="Sales" />
          )}
        </Legend>
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      {data && (
        <FillHeight min={HEIGHT} image={CHART_IMAGE}>
          {drawing}
        </FillHeight>
      )}
    </Panel>
  );
});
