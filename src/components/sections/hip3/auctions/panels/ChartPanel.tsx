"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3Auctions } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlocksPanel } from "../../../perpetuals/shared/useBlocksPanel";
import { dateText, instantText, spanText } from "../../shared/labels";
import { AuctionChart } from "../AuctionChart";
import { hypeFigure, REASON, slotHours } from "../labels";
import { CHART_SLOTS, chartSlots, type ChartSlot } from "../model";
import type { Hip3AuctionsRead } from "../read";

const pick = (answer: Hip3Auctions) => [answer.history, answer.current];
const EXPECTED = ["hyperliquid", "hypedexer"] as const;

/** What the tip of the chart says about a slot: its time, its start price and how it ended. */
function SlotTip({ slot }: { slot: ChartSlot }) {
  const outcome = slot.status === "open" ? "In progress" : slot.status === "closed" ? "Cleared" : "No taker";
  return (
    <>
      <TipTitle>{`${instantText(slot.startsAt)}, ${outcome}`}</TipTitle>
      <TipLine>
        <TipFigure label="Start" value={`${hypeFigure(slot.startPrice)} HYPE`} />
        {slot.price !== null && <TipFigure label={slot.status === "open" ? "At the read" : "Cleared"} value={`${hypeFigure(slot.price)} HYPE`} />}
      </TipLine>
      {slot.status === "closed" && (
        <TipLine>{slot.flat ? <span>Starts at the floor, so it does not fall</span> : slot.row?.takenAfterS != null && <TipFigure label="Taken after, est." value={spanText(slot.row.takenAfterS)} />}</TipLine>
      )}
    </>
  );
}

/**
 * The last 20 deploy auctions and the one in progress on one time axis: each auction is a line that falls from its start
 * price, with a dot where a taker came. The figures above it are the median price that cleared, the highest, and the
 * median wait. The wait and the dot's moment are worked out from the price on the straight-line rule (the figure and the tip
 * say "est."); the price itself is the source's.
 */
export function ChartPanel({ read }: { read: Hip3AuctionsRead }) {
  const state = useBlocksPanel(read, pick, EXPECTED);
  const answer = read.data;
  const history = answer?.history.data ?? null;
  const current = answer?.current.data ?? null;
  const readAt = answer?.current.readAt ?? null;
  const slots = useMemo(() => (history ? chartSlots(history, current, readAt) : []), [history, current, readAt]);
  if (!history || slots.length === 0) return null;

  const stats = history.stats;
  const held = history.rows.length;
  // The service dates the highest price by the slot's end, a day or more after a taker came: the figure names the day the
  // slot opened instead, which is the day its dot sits on in the chart.
  const highestSlot = stats.highestCleared ? history.rows.find((row) => row.endedAt === stats.highestCleared?.endedAt) ?? null : null;
  const highestDay = highestSlot ? `slot of ${dateText(highestSlot.startedAt)}` : stats.highestCleared ? `slot ended ${dateText(stats.highestCleared.endedAt)}` : undefined;
  const hasFlat = slots.some((slot) => slot.flat);
  const hasExpired = slots.some((slot) => slot.status === "expired");
  const wasOpen = slots.some((slot) => slot.status === "open");
  const shown = Math.min(CHART_SLOTS, held);
  const behind = answer?.history.reasons.includes("HIP3_AUCTION_HISTORY_BEHIND") ?? false;
  const claim = stats.medianClearedHype !== null ? `${formatCount(stats.closed)} of the last ${formatCount(stats.closed + stats.expired)} auctions found a taker, at ${hypeFigure(stats.medianClearedHype)} HYPE at the median.` : undefined;

  return (
    <Panel
      id="hip3-auctions-chart"
      title="Auction history"
      suffix={`HYPE, last ${formatCount(shown)}`}
      capture={{ filename: "hip3-auctions-history", claim }}
      figures={
        <Figures>
          <Figure label="Median cleared" value={stats.medianClearedHype !== null ? hypeFigure(stats.medianClearedHype) : <NoData reason="No slot has cleared in the history the service read" />} sub={`HYPE, ${formatCount(stats.closed)} cleared`} />
          <Figure
            label="Highest cleared"
            size="sm"
            value={stats.highestCleared ? hypeFigure(stats.highestCleared.priceHype) : <NoData reason="No slot has cleared in the history the service read" />}
            sub={highestDay ? `HYPE, ${highestDay}` : undefined}
          />
          <Figure
            label="Taken after, est."
            size="sm"
            value={stats.medianTakenAfterS !== null ? spanText(stats.medianTakenAfterS) : <NoData reason={REASON.takenAfter} />}
            sub={stats.medianTakenAfterS !== null && current ? `at the median, of ${slotHours(current.slot.durationS)}h` : undefined}
          />
        </Figures>
      }
      legend={
        <Legend
          items={[
            { label: "Cleared, dot at the price" },
            ...(hasExpired ? [{ label: "No taker, dotted" }] : []),
            ...(hasFlat ? [{ label: "Flat: starts at the floor" }] : []),
            ...(wasOpen ? [{ label: "In progress, price at the read" }] : []),
            ...(behind ? [{ label: "The slot that just ended is not in the history yet" }] : []),
            ...(history.unreadRows > 0 ? [{ label: `${formatCount(history.unreadRows)} past ${history.unreadRows === 1 ? "slot" : "slots"} could not be read` }] : []),
          ]}
        />
      }
      skeleton="block"
      reserveHeight={260}
      {...state}
    >
      <AuctionChart slots={slots} label={`The last ${formatCount(shown)} deploy auctions and the one in progress: each falls in a straight line from its start price`} tip={(slot) => <SlotTip slot={slot} />} />
    </Panel>
  );
}
