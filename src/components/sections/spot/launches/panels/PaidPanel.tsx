"use client";

import { memo, useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotCurrency, SpotLaunches, SpotPaid, SpotSale } from "@/services/spot";
import { spanText } from "../../../hip4/settled/labels";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayText, hypeAmount } from "../../shared/labels";
import { FillHeight } from "../../shared/FillHeight";
import { blockNote, unreadText } from "../../shared/reasons";
import { saleName } from "../cells";
import { minuteText, paidText, spanDays, totalText, windowSales, windowStart } from "../model";
import type { SpotLaunchesRead } from "../read";
import { PaidChart } from "./PaidChart";

const pick = (answer: SpotLaunches) => answer.paid;
const EXPECTED = ["liquidterminal"] as const;
const HEIGHT = 260;
/** The chart of a Capture image, under its claim and figures. */
const CHART_IMAGE = 190;
const DAY_MS = 86_400_000;

type Window = "30d" | "90d" | "all";
const ERAS: Array<{ value: SpotCurrency; label: string }> = [
  { value: "HYPE", label: "HYPE" },
  { value: "USDC", label: "USDC" },
];
const WINDOWS: Array<{ value: Window; label: string }> = [
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All" },
];

const windowId = (currency: SpotCurrency, span: Window) => (currency === "USDC" ? "usdc" : span === "all" ? "hype" : span);

function PaidFigures({ paid, currency, span }: { paid: SpotPaid; currency: SpotCurrency; span: Window }) {
  const window = paid.windows.find((entry) => entry.window === windowId(currency, span));
  const month = paid.windows.find((entry) => entry.window === "30d");
  if (!window) return null;
  const none = <NoData reason="No sale in this window" />;
  return (
    <Figures>
      <Figure label="Median paid" value={window.medianPaid === null ? none : hypeAmount(window.medianPaid)} sub={currency} />
      <Figure label="Highest paid" size="sm" value={window.highest ? hypeAmount(window.highest.paid) : none} sub={window.highest ? `${currency}, ${dayText(window.highest.at)}` : currency} />
      {currency === "HYPE" && month && (
        <Figure label="Sales, 30 days" size="sm" value={formatCount(month.sales)} sub={month.atFloor === null || month.aboveFloor === null ? "" : `${formatCount(month.atFloor)} at the floor, ${formatCount(month.aboveFloor)} above`} />
      )}
      <Figure label="Paid in total" size="sm" value={totalText(window.totalPaid, currency)} sub={currency} />
    </Figures>
  );
}

const tip = (sale: SpotSale) => (
  <>
    <TipTitle>{minuteText(sale.at)} UTC</TipTitle>
    <TipLine>{saleName(sale.token, sale.tokenReason)}</TipLine>
    <TipLine>
      <TipFigure label="Paid" value={paidText(sale.paid, sale.currency)} />
    </TipLine>
    {sale.slot && (
      <TipLine>
        {sale.slot.startHype !== null && <TipFigure label="Slot start, computed" value={`${hypeAmount(sale.slot.startHype)} HYPE`} />}
        <TipFigure label="Sold after, computed" value={spanText(sale.slot.soldAfterMs)} />
      </TipLine>
    )}
    {sale.slot?.offRule && <TipLine>Off the rule</TipLine>}
  </>
);

/** What each sale paid: its figures over a window, and a dot per sale over time. The two units are never drawn together. */
export const PaidPanel = memo(function PaidPanel({ read }: { read: SpotLaunchesRead }) {
  const [currency, setCurrency] = useState<SpotCurrency>("HYPE");
  const [span, setSpan] = useState<Window>("all");
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.paid ?? null;
  const data = block?.data ?? null;
  const list = read.data?.sales ?? null;
  const rows = list?.data?.rows ?? null;
  const splitAt = list?.data?.splitAt ?? null;
  const asOf = read.data?.asOf ?? 0;
  const points = useMemo(() => (rows ? windowSales(rows, windowId(currency, span), asOf) : []), [rows, currency, span, asOf]);
  const window = data?.windows.find((entry) => entry.window === windowId(currency, span));

  const oldest = points.length > 0 ? points[points.length - 1].at : asOf;
  const from = currency === "HYPE" && span !== "all" ? windowStart(span, asOf) : oldest - 3 * DAY_MS;
  const to = currency === "USDC" && points.length > 0 ? points[0].at + 3 * DAY_MS : asOf;
  const days = currency === "USDC" ? (splitAt === null ? "" : `, until ${dayText(splitAt)}`) : span === "all" ? (splitAt === null ? "" : `, since ${dayText(splitAt)}`) : `, ${spanDays(windowStart(span, asOf), asOf)}`;
  const note = block ? blockNote(block) : null;
  const offRule = currency === "HYPE" && points.some((sale) => sale.slot?.offRule);
  const floor = currency === "HYPE" ? (data?.floorHype ?? null) : null;
  const claim =
    window && window.medianPaid !== null
      ? `${formatCount(window.sales)} sales of the spot deploy auction in this view, ${hypeAmount(window.medianPaid)} ${currency} at the median.`
      : undefined;

  return (
    <Panel
      id="spot-launches-paid"
      title="Price paid"
      suffix={`${currency}${data ? days : ""}`}
      control={
        <div className="flex flex-wrap items-center gap-2">
          <PanelSegment<SpotCurrency> label="Unit paid" options={ERAS} value={currency} onChange={setCurrency} />
          {currency === "HYPE" && <PanelSegment<Window> label="Window" options={WINDOWS} value={span} onChange={setSpan} />}
        </div>
      }
      controlWraps
      capture={{ filename: "spot-launch-prices", claim }}
      figures={data && <PaidFigures paid={data} currency={currency} span={span} />}
      legend={
        <Legend
          className="!whitespace-normal"
          items={[
            ...(currency === "HYPE" ? [{ label: "A dot per sale" }] : [{ label: "A dot per sale, log scale" }, { label: "Sales at 0 are not drawn" }]),
            ...(offRule ? [{ label: "A ring: a sale off the rule of the slots" }] : []),
            ...(floor !== null ? [{ label: "Dashed line: the floor" }] : []),
            ...(note ? [{ label: note }] : []),
          ]}
        />
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      {data &&
        (rows === null ? (
          <p className="text-[13px] leading-5 text-text-secondary">{`The sales are not drawn: ${unreadText("The past sales", list?.reasons ?? [])}.`}</p>
        ) : points.length === 0 ? (
          <p style={{ height: HEIGHT }} className="flex items-center justify-center text-[13px] leading-5 text-text-secondary">
            No sale in this window
          </p>
        ) : (
          <FillHeight min={HEIGHT} image={CHART_IMAGE}>
            {(height) => (
              <PaidChart
                sales={points}
                from={from}
                to={to}
                floor={currency === "HYPE" ? data.floorHype : null}
                label={`The price paid by ${formatCount(points.length)} sales of the deploy auction in ${currency}`}
                tip={tip}
                height={height}
              />
            )}
          </FillHeight>
        ))}
    </Panel>
  );
});
