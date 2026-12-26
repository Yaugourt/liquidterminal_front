"use client";

import { memo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { SpotLaunchAuction, SpotLaunches, SpotSlot, SpotSlots } from "@/services/spot";
import { spanText } from "../../../hip4/settled/labels";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { slotHours } from "../../shared/auction";
import { hypeAmount } from "../../shared/labels";
import { FillHeight } from "../../shared/FillHeight";
import { blockNote } from "../../shared/reasons";
import { saleName } from "../cells";
import { endedSlots, stampText } from "../model";
import type { SpotLaunchesRead } from "../read";
import { SlotsChart } from "./SlotsChart";

const pick = (answer: SpotLaunches) => answer.slots;
const EXPECTED = ["hyperliquid", "liquidterminal"] as const;
const HEIGHT = 260;
/** The chart of a Capture image, under its claim and figures. */
const CHART_IMAGE = 190;

/** The key of one line of the chart. */
function Stroke({ label, className, dashed = false, dot = false }: { label: string; className: string; dashed?: boolean; dot?: boolean }) {
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap max-[760px]:whitespace-normal">
      <svg aria-hidden width={18} height={8} viewBox="0 0 18 8" className="shrink-0">
        <line x1={0} y1={4} x2={dot ? 13 : 18} y2={4} strokeWidth={1.5} strokeDasharray={dashed ? "3 3" : undefined} className={className} />
        {dot && <circle cx={14} cy={4} r={3} className={cn("fill-text-primary", className === "stroke-brand" && "fill-brand")} />}
      </svg>
      {label}
    </span>
  );
}

function slotTip(data: SpotSlots, next: SpotLaunchAuction["next"] | null, index: number) {
  const row: SpotSlot | undefined = data.rows[index];
  if (!row) {
    return next ? (
      <>
        <TipTitle>From {stampText(next.startAt)}</TipTitle>
        <TipLine>
          <TipFigure label="Start, expected" value={`${hypeAmount(next.startHype)} HYPE`} />
        </TipLine>
        <TipLine>Not started at the read</TipLine>
      </>
    ) : null;
  }
  const open = index === data.rows.length - 1;
  return (
    <>
      <TipTitle>
        {stampText(row.startAt)} to {stampText(row.endAt)}
      </TipTitle>
      {row.startHype !== null && (
        <TipLine>
          <TipFigure label={open ? "Start, read" : "Start, computed"} value={`${hypeAmount(row.startHype)} HYPE`} />
        </TipLine>
      )}
      {row.sale ? (
        <>
          <TipLine>
            <TipFigure label="Paid" value={`${hypeAmount(row.sale.paidHype)} HYPE`} />
            <TipFigure label="Sold after, computed" value={spanText(row.sale.at - row.startAt)} />
          </TipLine>
          <TipLine>{saleName(row.sale.token, row.sale.tokenReason)}</TipLine>
          {row.offRule && <TipLine>Off the rule: no start price is computed</TipLine>}
        </>
      ) : (
        <TipLine>{open ? "Open, no sale at the read" : "No sale"}</TipLine>
      )}
    </>
  );
}

/** The last slots as they fell, the open one and the one expected after it. */
export const SlotsPanel = memo(function SlotsPanel({ read }: { read: SpotLaunchesRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.slots ?? null;
  const data = block?.data ?? null;
  const auction = read.data?.auction.data ?? null;
  const auctionReadAt = read.data?.auction.readAt ?? null;
  const next = auction?.next ?? null;
  const now = auction && auction.priceHype !== null && auction.soldHype === null && auctionReadAt !== null ? { at: auctionReadAt, price: auction.priceHype } : null;
  const counted = data ? endedSlots(data.rows) : null;
  const open = data?.rows[data.rows.length - 1] ?? null;
  const lastSale = auction?.lastSale ?? null;
  const offRule = data?.rows.some((row) => row.offRule) ?? false;
  const note = block ? blockNote(block) : null;
  const label = counted ? `The last ${formatCount(counted.ended)} deploy auction slots that ended, the open one and the next: ${formatCount(counted.sold)} of those that ended were sold` : "";
  const claim = data && counted ? `${formatCount(counted.sold)} of the last ${formatCount(counted.ended)} slots of the spot deploy auction were sold.` : undefined;

  return (
    <Panel
      id="spot-launches-slots"
      title="Slots"
      suffix={data ? `HYPE, ${slotHours(data.slotMs)} h each` : "HYPE"}
      capture={{ filename: "spot-deploy-slots", claim }}
      figures={
        data &&
        counted && (
          <Figures>
            <Figure label="Sold" value={formatCount(counted.sold)} sub={`of the last ${formatCount(counted.ended)} that ended`} />
            <Figure
              label="Slots with no sale in a row"
              size="sm"
              value={formatCount(data.slotsWithoutSale)}
              sub={open?.sale ? "the open one is sold" : lastSale ? `since ${formatUtcDay(lastSale.at)}, the open one included` : "the open one included"}
            />
            <Figure label="Median wait, computed" size="sm" value={data.medianSoldAfterMs === null ? <NoData reason="No sale to time" /> : spanText(data.medianSoldAfterMs)} sub="into the slot, HYPE sales" />
          </Figures>
        )
      }
      legend={
        <Legend className="!whitespace-normal" items={[{ label: "Start prices after a sale are computed by the rule" }, ...(offRule ? [{ label: "A ring alone: a sale off the rule" }] : []), ...(note ? [{ label: note }] : [])]}>
          <Stroke label="Falls until the sale, dot at the price paid" className="stroke-text-primary" dot />
          <Stroke label="No sale: falls to the floor" className="stroke-text-tertiary" dashed />
          {now && <Stroke label="Price at the read" className="stroke-brand" dot />}
          <Stroke label="Dashed line across: the floor" className="stroke-border-strong" dashed />
        </Legend>
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      {data && (
        <FillHeight min={HEIGHT} image={CHART_IMAGE}>
          {(height) => <SlotsChart rows={data.rows} next={next} floorHype={data.floorHype} now={now} label={label} tip={(index: number) => slotTip(data, next, index)} height={height} />}
        </FillHeight>
      )}
    </Panel>
  );
});
