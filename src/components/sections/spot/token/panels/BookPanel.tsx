"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { PanelStatus } from "@/components/socle/panel-state";
import type { SpotTokenPair } from "@/services/spot";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useLiveBook, type LiveBookState } from "../book";
import { pairSuffix } from "../format";
import { Ladder } from "../Ladder";
import { LADDER_LEVELS, LADDER_LEVELS_PHONE } from "../model";

const STATUS: Readonly<Record<LiveBookState, PanelStatus>> = { loading: "loading", silent: "error", live: "ready", reconnecting: "stale", empty: "empty", unavailable: "empty", error: "error" };
const SOURCE = "hyperliquid" as const;
/** The ladder, its heading and the line between the sides: the panel keeps this height while it connects. */
const ladderHeight = (levels: number) => levels * 40 + 29;

/**
 * The live order book of the pair shown, from the public feed. Mounted with its pair as key and only while the page shows
 * it, so the socket closes on leaving, on a change of pair, in the Report and in a closed fold.
 */
export function BookPanel({ pair }: { pair: SpotTokenPair }) {
  const phone = useIsPhone();
  const levels = phone ? LADDER_LEVELS_PHONE : LADDER_LEVELS;
  const book = useLiveBook(pair.coin);
  const unit = pair.base.name;

  return (
    <Panel
      id="spot-token-book"
      title="Order book"
      suffix={pairSuffix(pair.name, "live")}
      capture={{ filename: "spot-token-book", claim: `The live order book of ${pair.name}.` }}
      legend={<Legend className="!whitespace-normal" items={[{ label: "Asks", tone: "down" }, { label: "Bids", tone: "up" }, { label: "Total: resting from the best price" }]} />}
      source={SOURCE}
      readAt={book.at}
      status={STATUS[book.state]}
      live={book.state === "live"}
      onRetry={book.retry}
      emptyLabel={book.state === "unavailable" ? "No live book for this pair" : "No order rests in this book"}
      skeletonSize={levels * 2}
      reserveHeight={ladderHeight(levels)}
    >
      <div data-book-coin={pair.coin} className="[[data-capture-frame]_&]:!min-h-0" style={{ minHeight: ladderHeight(levels) }}>
        {(book.bids.length > 0 || book.asks.length > 0) && <Ladder bids={book.bids} asks={book.asks} levels={levels} unit={unit} quote={pair.quote.name} quoteUsd={pair.quoteUsd} />}
      </div>
    </Panel>
  );
}
