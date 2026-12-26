"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { PanelStatus } from "@/components/socle/panel-state";
import { compactCount, formatCount } from "@/lib/formatters/numberFormatting";
import { useMarketBook, type MarketBookState } from "../book";
import { PanelSubject } from "../cells";
import { Ladder } from "../Ladder";

const DEPTHS = ["5", "10", "20"] as const;
type Depth = (typeof DEPTHS)[number];

const STATUS: Readonly<Record<MarketBookState, PanelStatus>> = {
  loading: "loading",
  silent: "ready",
  live: "ready",
  reconnecting: "stale",
  empty: "empty",
  unavailable: "empty",
  error: "ready",
  off: "empty",
};

/** The words that stand where the ladder would, with a Retry when asking again can help. */
function Line({ text, retry }: { text: string; retry?: () => void }) {
  return (
    <div role="status" data-book-line className="flex min-h-[160px] flex-1 flex-col items-center justify-center gap-3 text-center text-[13px] leading-5 text-text-secondary">
      <span>{text}</span>
      {retry && (
        <button type="button" onClick={retry} className="focus-ring inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary hover:bg-surface-2 max-[760px]:h-11">
          Retry
        </button>
      )}
    </div>
  );
}

export interface BookPanelProps {
  /** The first side's coin of the chosen outcome. */
  coin: string;
  /** Whose book it is: the outcome's name, or the first side's. */
  name: string;
  /** The market's closing time has passed: the orders left are not a quote. */
  closed: boolean;
  /** The outcome has settled: it has no book, and nothing is asked. */
  settled: boolean;
  /** For the image and the file name: the market's number. */
  number: string;
  /** Names the first side in the legend of an isolated outcome. */
  isolated: boolean;
}

/** The order book of the chosen outcome, followed live: one book for both sides, in the first side's prices. */
export function BookPanel({ coin, name, closed, settled, number, isolated }: BookPanelProps) {
  const book = useMarketBook(coin, !settled);
  const [depth, setDepth] = useState<Depth>("10");
  const drawn = book.state === "live" || book.state === "reconnecting";
  const totals = book.totals;
  const side = isolated ? "Prices of the first side" : "Prices of the Yes side";
  const legend = [
    { label: `${side}: one book serves both` },
    ...(closed ? [{ label: "Orders left after the close, not a quote" }] : []),
  ];

  return (
    <Panel
      id="hip4-market-book"
      title={closed ? "Orders left" : "Order book"}
      control={drawn ? <PanelSegment label="Levels shown" options={DEPTHS.map((value) => ({ value, label: value }))} value={depth} onChange={setDepth} /> : undefined}
      capture={{ filename: "hip4-market-book", claim: `${number} · ${closed ? "orders left in the book of one outcome" : "resting orders of one outcome"}.` }}
      figures={
        drawn &&
        totals && (
          <>
            <PanelSubject kind={isolated ? "Side" : "Outcome"} name={name} />
            <Figures>
              <Figure label="Resting bids" size="sm" value={compactCount(totals.bidSize)} sub="contracts" />
              <Figure label="Resting asks" size="sm" value={compactCount(totals.askSize)} sub="contracts" />
              <Figure label="Addresses" size="sm" value={formatCount(totals.makers)} sub="with an order" />
            </Figures>
          </>
        )
      }
      legend={<Legend items={legend} />}
      source="hypedexer"
      readAt={book.at}
      live={book.state === "live" && !closed}
      status={STATUS[book.state]}
      emptyLabel={settled ? "This outcome has settled: it has no book" : book.state === "unavailable" ? "No book is served for this outcome" : "No order rests"}
      skeletonSize={10}
      reserveHeight={420}
    >
      {drawn ? (
        <Ladder bids={book.bids} asks={book.asks} levels={Number(depth)} spread={!closed} />
      ) : book.state === "silent" ? (
        <Line text="No book has come back yet for this outcome." retry={book.retry} />
      ) : book.state === "error" ? (
        <Line text="The live feed of the book is not reached." retry={book.retry} />
      ) : null}
    </Panel>
  );
}
