"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatMarketPrice } from "@/lib/formatters/numberFormatting";
import type { Hip3Auction, Hip3Overview } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { hip3Door } from "../../shared/doors";
import { instantText, spanText } from "../../shared/labels";
import { auctionFormulaHolds, auctionReadMs } from "../model";
import type { Hip3Read } from "../read";

const pick = (answer: Hip3Overview) => answer.auction;
const EXPECTED = ["hyperliquid"] as const;

/** A HYPE amount as the page writes it: a whole number for a round start or floor (`1,000`), the price's own decimals otherwise (`652.15`). */
const hype = (value: number) => (Number.isInteger(value) ? formatCount(value) : formatMarketPrice(value));

interface AuctionFigure {
  label: string;
  value: ReturnType<typeof hypeOrDash>;
  sub?: string;
}
const hypeOrDash = (value: number | null, reason: string) => (value === null ? <NoData reason={reason} /> : hype(value));

/** The figures of the slot as it stands: an open slot has a price and a time left, a finished one its outcome. */
function figuresOf(auction: Hip3Auction): AuctionFigure[] {
  const readMs = auctionReadMs(auction);
  const start: AuctionFigure = { label: "Starts at", value: hype(auction.slot.startGasHype), sub: "HYPE" };
  const last: AuctionFigure = auction.lastCleared
    ? { label: "Last cleared", value: hype(auction.lastCleared.priceHype), sub: `HYPE, slot ended ${formatUtcDay(auction.lastCleared.endedAt)}` }
    : { label: "Last cleared", value: <NoData reason="No slot has cleared in the history the service read" /> };
  switch (auction.status) {
    case "open":
      return [
        { label: "Price at the read", value: hypeOrDash(auction.priceAtReadHype, "The price of the slot is not read"), sub: `HYPE, ${formatUtcClock(readMs)} UTC` },
        start,
        { label: "Ends in", value: spanText(auction.timeLeftAtReadS), sub: `at ${formatUtcClock(auction.slot.endsAt)} UTC` },
        last,
      ];
    case "closed":
      return [
        { label: "Cleared at", value: auction.cleared ? hype(auction.cleared.priceHype) : <NoData reason="The price it cleared at is not read" />, sub: "HYPE" },
        start,
        { label: "Taken after", value: auction.cleared?.takenAfterS != null ? spanText(auction.cleared.takenAfterS) : <NoData reason="The time a taker came is not known" />, sub: "estimated" },
        { label: "Next starts at", value: hypeOrDash(auction.next.startHype, "The next start is not known yet"), sub: "HYPE" },
      ];
    case "expired":
      return [
        { label: "Expired at", value: hype(auction.slot.floorHype), sub: "HYPE, the floor" },
        start,
        { label: "Ended", value: instantText(auction.slot.endsAt) },
        last,
      ];
    case "ended_unknown":
      return [{ label: "Outcome", value: <NoData reason="The slot ended and what became of it is not read yet" />, sub: `ended ${instantText(auction.slot.endsAt)}` }, start, last];
  }
}

const TOP = 22;
const BOTTOM = 24;
const HEIGHT = 128;

/** The price falling in a straight line from the start price to the floor, with the point the read stands at. */
function AuctionLine({ auction, height }: { auction: Hip3Auction; height: number }) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const { startsAt, endsAt, startGasHype, floorHype } = auction.slot;
  const span = endsAt - startsAt;
  const readMs = auctionReadMs(auction);
  const open = auction.status === "open";
  const plot = height - TOP - BOTTOM;
  const pw = Math.max(0, width - 8);
  const range = startGasHype - floorHype;
  const y = (price: number) => TOP + plot * (range > 0 ? 1 - (price - floorHype) / range : 0.5);
  // The point on the line: the read for an open slot, the moment a taker came for a closed one.
  const pointT = open ? readMs : auction.status === "closed" && auction.cleared?.takenAfterS != null ? startsAt + auction.cleared.takenAfterS * 1000 : null;
  const pointPrice = open ? auction.priceAtReadHype : auction.status === "closed" ? (auction.cleared?.priceHype ?? null) : null;
  const fx = pointT === null ? null : Math.min(1, Math.max(0, (pointT - startsAt) / span));
  const x = (fraction: number) => fraction * pw;
  const label = `Price of the deploy auction, falling from ${hype(startGasHype)} to ${hype(floorHype)} HYPE${open && pointPrice !== null ? `, ${hype(pointPrice)} at the read` : ""}`;
  const halo = "mono fill-text-secondary text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px] stroke-surface";
  return (
    <div ref={boxRef} data-chart="auction-line" style={{ height }} className="relative w-full">
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
          <line x1={0} x2={pw} y1={y(floorHype)} y2={y(floorHype)} className="stroke-border-subtle" />
          <line x1={0} x2={pw} y1={y(startGasHype)} y2={y(startGasHype)} className="stroke-border-subtle" />
          {fx !== null && pointPrice !== null ? (
            <>
              <path d={`M${x(0)} ${y(startGasHype)} L${x(fx)} ${y(pointPrice)}`} className="fill-none stroke-text-primary" strokeWidth={1.5} />
              {open && <path d={`M${x(fx)} ${y(pointPrice)} L${x(1)} ${y(floorHype)}`} className="fill-none stroke-text-tertiary" strokeWidth={1.5} strokeDasharray="4 3" />}
              <circle cx={x(fx)} cy={y(pointPrice)} r={4} className="fill-text-primary" />
              <text x={Math.min(Math.max(x(fx), 28), pw - 28)} y={y(pointPrice) - 10} textAnchor="middle" className="mono fill-text-primary text-[12px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px] stroke-surface">
                {hype(pointPrice)}
              </text>
            </>
          ) : (
            <path d={`M${x(0)} ${y(startGasHype)} L${x(1)} ${y(floorHype)}`} className="fill-none stroke-text-tertiary" strokeWidth={1.5} strokeDasharray="4 3" />
          )}
          <text x={0} y={y(startGasHype) - 6} className={halo}>
            {hype(startGasHype)}
          </text>
          <text x={pw} y={y(floorHype) - 6} textAnchor="end" className={halo}>
            {hype(floorHype)}
          </text>
          <text x={0} y={height - 6} textAnchor="start" className="mono fill-text-secondary text-[12px]">
            {`${formatUtcClock(startsAt)}`}
          </text>
          <text x={pw} y={height - 6} textAnchor="end" className="mono fill-text-secondary text-[12px]">
            {`${formatUtcClock(endsAt)}`}
          </text>
          {open && fx !== null && fx > 0.18 && fx < 0.82 && (
            <text x={x(fx)} y={height - 6} textAnchor="middle" className="mono fill-text-primary text-[12px]">
              {formatUtcClock(readMs)}
            </text>
          )}
        </svg>
      )}
    </div>
  );
}

/**
 * The deploy auction: the price of the slot in progress, falling in a straight line from its start price to the floor
 * (the rule of the auction, applied at the time of the read: the page does not tick a clock), the time left and the last
 * price that cleared. A slot that is over shows its outcome instead. When the rule and Hyperliquid's own price differ,
 * the legend says by how much.
 */
export function AuctionPanel({ read }: { read: Hip3Read }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const auction = read.data?.auction.data ?? null;
  const figures = useMemo(() => (auction ? figuresOf(auction) : []), [auction]);
  const gap = auction && auction.status === "open" && !auctionFormulaHolds(auction) && auction.hlCurrentGasHype !== null ? auction.hlCurrentGasHype : null;
  const claim =
    auction && auction.status === "open" && auction.priceAtReadHype !== null
      ? `The deploy auction stands at ${hype(auction.priceAtReadHype)} HYPE at the read, ${spanText(auction.timeLeftAtReadS)} before its end${auction.lastCleared ? `; the last slot that found a taker cleared at ${hype(auction.lastCleared.priceHype)} HYPE` : ""}.`
      : undefined;

  return (
    <Panel
      id="hip3-auction"
      title="Deploy auction"
      suffix="HYPE"
      figures={
        auction && (
          <Figures className="max-[1100px]:flex max-[1100px]:flex-wrap max-[1100px]:items-end max-[1100px]:gap-x-6 max-[1100px]:gap-y-3">
            {figures.map((figure, index) => (
              <Figure key={figure.label} label={figure.label} value={figure.value} sub={figure.sub} size={index === 0 ? "lg" : "sm"} />
            ))}
          </Figures>
        )
      }
      legend={
        auction && (
          <Legend
            items={[
              ...(auction.status === "open" ? [{ label: "Computed at the read" }] : []),
              { label: `Floor ${hype(auction.slot.floorHype)} HYPE` },
              ...(gap !== null ? [{ label: `Hyperliquid reads ${hype(gap)} HYPE` }] : []),
            ]}
          />
        )
      }
      door={hip3Door("Auctions")}
      capture={{ filename: "hip3-deploy-auction", claim }}
      skeleton="block"
      reserveHeight={200}
      {...state}
    >
      {auction && <ChartFill height={HEIGHT}>{(height) => <AuctionLine auction={auction} height={height} />}</ChartFill>}
    </Panel>
  );
}
