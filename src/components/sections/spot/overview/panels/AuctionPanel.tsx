"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotOverview } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { spanText } from "../../../hip4/settled/labels";
import { auctionPrice, slotHours } from "../../shared/auction";
import { spotDoor } from "../../shared/doors";
import { FillHeight } from "../../shared/FillHeight";
import { hypeAmount } from "../../shared/labels";
import { LabelLines } from "../../shared/LabelLines";
import { blockNote } from "../../shared/reasons";
import type { SpotRead } from "../read";
import { AuctionChart } from "./AuctionChart";

const pick = (answer: SpotOverview) => answer.auction;
const EXPECTED = ["hyperliquid"] as const;
/** The least height of the drawing; it takes what the panel beside it leaves. */
const CHART_MIN = 150;

/**
 * The slot of the spot deploy auction as read at one time: its price (or what it sold for), when it ends, and the sales of
 * the last 30 days with those paid at the floor. No price ticks between two reads.
 */
export function AuctionPanel({ read }: { read: SpotRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.auction ?? null;
  const data = block?.data ?? null;
  const readAt = block?.readAt ?? null;
  const price = data ? auctionPrice(data) : null;
  const ended = data !== null && readAt !== null && readAt >= data.endAt;
  const note = block ? blockNote(block) : null;
  const claim = data && price && price.value !== null ? `${price.claim} ${hypeAmount(price.value)} HYPE.` : undefined;

  // A slot can open at the floor already: nothing falls then.
  const slot = !data ? null : data.startHype > data.floorHype ? "The price falls in a straight line over the slot, down to the floor" : "The slot opened at the floor: its price does not move";
  return (
    <Panel
      id="spot-auction"
      title="Deploy auction"
      suffix="HYPE"
      capture={{ filename: "spot-deploy-auction", claim }}
      figures={
        data &&
        price && (
          // Three figures in a 360 px column: a narrower gutter and short sub-lines; the dates are under the chart.
          <Figures className="!gap-x-5">
            <Figure label={price.label} value={price.value === null ? <NoData reason="The price of the slot is not read" /> : hypeAmount(price.value)} sub={price.sub} />
            {ended || readAt === null ? (
              <Figure label="Slot" size="sm" value={ended ? "Ended" : formatReadTime(data.endAt, "clock")} sub={ended ? "before the read" : "ends"} />
            ) : (
              <Figure label="Slot ends in" size="sm" value={spanText(data.endAt - readAt)} sub="from the read" />
            )}
            <Figure
              label="Sales, 30 days"
              size="sm"
              value={data.sales30d === null ? <NoData reason="The list of sales is not read" /> : formatCount(data.sales30d)}
              sub={data.atFloor30d === null ? "not read" : `${formatCount(data.atFloor30d)} at the floor`}
            />
          </Figures>
        )
      }
      legend={<Legend items={[...(slot ? [{ label: slot }] : []), ...(note ? [{ label: note }] : [])]} className="!whitespace-normal" />}
      door={spotDoor("Launches")}
      skeleton="block"
      reserveHeight={260}
      {...state}
    >
      {data && (
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <FillHeight min={CHART_MIN} image={CHART_MIN}>{(height) => <AuctionChart auction={data} readAt={readAt} height={height} />}</FillHeight>
          {/* The dates of the slot are under the chart. An image keeps the chart alone: its scales say the start and the floor. */}
          <div data-capture-hide>
            <LabelLines
              lines={[
                { label: "Slot length", value: `${slotHours(data.endAt - data.startAt)} h` },
                { label: "Start price, HYPE", value: hypeAmount(data.startHype) },
                { label: "Floor, HYPE", value: hypeAmount(data.floorHype) },
              ]}
            />
          </div>
        </div>
      )}
    </Panel>
  );
}
