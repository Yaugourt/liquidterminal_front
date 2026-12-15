"use client";

import { useMemo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOrderFlow } from "@/services/perps";
import { resultCell } from "../../shared/cells";
import { closedFigures, DEFAULT_CLOSED_WINDOW, DEFAULT_FLOOR, floorLabel, largeFigures, runningFigures, twapFigures } from "../model";
import { useBlocksPanel, type OrderFlowRead } from "../useOrderFlowPanel";

const pick = (answer: PerpsOrderFlow) => [answer.twap, answer.running, answer.fills, answer.closed];

/** The share of a part, whole percent, empty without a whole. */
const share = (part: number | null, whole: number | null) => formatShare(part, whole, { decimals: 0 });

/**
 * The headline of the tab, five cells from four blocks: the TWAP orders running and what is left of them, what the
 * TWAP orders of the day executed, the large trades held of the $1M class, and the closed trades of 24 hours. A cell
 * whose block was not read is left out and the panel says it is partial. Every large-trade figure is of the trades held,
 * and the cell says since when; the left to execute is an estimate until the back counts it from its live book.
 */
export function RibbonPanel({ read }: { read: OrderFlowRead }) {
  const state = useBlocksPanel(read, pick);
  const answer = read.data;
  const running = useMemo(() => (answer?.running.data ? runningFigures(answer.running.data) : null), [answer]);
  const twap = useMemo(() => (answer?.twap.data ? twapFigures(answer.twap.data) : null), [answer]);
  const large = useMemo(() => (answer?.fills.data ? largeFigures(answer.fills.data, DEFAULT_FLOOR, answer.updatedAt) : null), [answer]);
  const closed = useMemo(() => (answer?.closed.data?.[DEFAULT_CLOSED_WINDOW] ? closedFigures(answer.closed.data[DEFAULT_CLOSED_WINDOW]) : null), [answer]);
  const cells = (running ? 2 : 0) + (twap ? 1 : 0) + (large ? 1 : 0) + (closed ? 1 : 0);
  // The taker lines are shares of the trades whose taker is known (a liquidation or an unknown taker is in neither).
  const takerUsd = large ? large.takerBuy.usd + large.takerSell.usd : 0;
  const statusFinished = answer?.twap.data?.byStatus.finished.usd ?? null;
  const statusStopped = answer?.twap.data?.byStatus.stopped.usd ?? null;

  const claim = running ? `${formatCount(running.orders)} perpetual TWAP orders are running with ${formatUsdFigure(running.leftUsd)} left to execute${running.estimated ? " (an estimate)" : ""}.` : undefined;

  return (
    <Panel
      id="perps-of-ribbon"
      title="Order flow"
      suffix="perpetuals"
      flush
      skeleton="kpis"
      skeletonSize={5}
      emptyLabel="No order flow"
      capture={{ filename: "order-flow", claim }}
      legend={
        <>
          <Legend items={[{ label: "Buy", tone: "native" }, { label: "Sell", tone: "muted" }]} />
          {running && running.spotOrders > 0 && <Legend items={[{ label: `${formatCount(running.spotOrders)} spot orders not counted` }]} />}
          {running?.estimated && <Legend items={[{ label: "Left to execute is an estimate" }]} />}
          {large?.held && <Legend items={[{ label: `Large trades are of the trades held, ${large.held.label}` }, { label: "Buys and sells are the taker's side" }, ...(large.liquidations.count > 0 ? [{ label: "Liquidations are counted apart from buys and sells" }] : [])]} />}
        </>
      }
      {...state}
    >
      {cells > 0 ? (
        <Ribbon count={cells}>
          {running && (
            <RibbonCell
              label="TWAPs running, now"
              value={formatCount(running.orders)}
              split={[
                { value: running.buys, tone: "native" },
                { value: running.sells, tone: "muted" },
              ]}
              lines={[
                { label: "Buying", value: formatCount(running.buys), share: share(running.buys, running.orders) },
                { label: "Selling", value: formatCount(running.sells), share: share(running.sells, running.orders) },
              ]}
            />
          )}
          {running && (
            <RibbonCell
              label={running.estimated ? "Left to execute, now, est." : "Left to execute, now"}
              value={formatUsdFigure(running.leftUsd)}
              split={[
                { value: running.buyLeftUsd, tone: "native" },
                { value: running.sellLeftUsd, tone: "muted" },
              ]}
              lines={[
                { label: "To buy", value: formatUsdFigure(running.buyLeftUsd), share: share(running.buyLeftUsd, running.leftUsd) },
                { label: "To sell", value: formatUsdFigure(running.sellLeftUsd), share: share(running.sellLeftUsd, running.leftUsd) },
              ]}
            />
          )}
          {twap && (
            <RibbonCell
              label={`TWAPs executed, ${twap.span.label}`}
              value={formatUsdFigure(twap.executedUsd)}
              split={[
                { value: statusFinished ?? 0, tone: "native" },
                { value: statusStopped ?? 0, tone: "muted" },
              ]}
              lines={[
                { label: "Finished", value: formatUsdFigure(statusFinished), share: share(statusFinished, twap.executedUsd) },
                { label: "Stopped", value: formatUsdFigure(statusStopped), share: share(statusStopped, twap.executedUsd) },
              ]}
            />
          )}
          {large && (
            <RibbonCell
              label={`Large trades ${floorLabel(large.floorUsd)}+, ${large.held?.label ?? "held"}`}
              value={formatUsdFigure(large.volumeUsd)}
              split={[
                { value: large.takerBuy.usd, tone: "native" },
                { value: large.takerSell.usd, tone: "muted" },
              ]}
              lines={[
                { label: "Buys", value: large.takerSeen ? formatUsdFigure(large.takerBuy.usd) : <NoTaker />, share: large.takerSeen ? share(large.takerBuy.usd, takerUsd) : "" },
                { label: "Sells", value: large.takerSeen ? formatUsdFigure(large.takerSell.usd) : <NoTaker />, share: large.takerSeen ? share(large.takerSell.usd, takerUsd) : "" },
              ]}
            />
          )}
          {closed && (
            <RibbonCell
              label="Closed trades, 24h"
              value={resultCell(closed.pnlUsd)}
              lines={[
                { label: "Longs", value: resultCell(closed.long.pnlUsd) },
                { label: "Shorts", value: resultCell(closed.short.pnlUsd) },
              ]}
            />
          )}
        </Ribbon>
      ) : null}
    </Panel>
  );
}

/** A taker side that is not known for these trades: a muted dash that says so, never an empty line or a zero. */
function NoTaker() {
  const why = "Taker side not known for these trades";
  return (
    <span className="text-text-tertiary" title={why} aria-label={why}>
      &ndash;
    </span>
  );
}
