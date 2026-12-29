"use client";

import { useState } from "react";
import { DepthChart } from "../shared/DepthChart";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { PegBook, PegGlance, PegTrading } from "@/services/stable";
import { Fig, Figs, QuietButton, ReadNotes, SUPPLY_DOOR, Tile, Tiles, Val } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { countText, gapText, plural, priceText, stampText, symbolOptions, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import { reasonText } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { pairColumns, tradingColumns, type Side } from "./columns";
import { currentHref } from "@/lib/moved-pages";

export function PegGlancePanel({ block, state }: PanelOf<PegGlance>) {
  const d = block?.data ?? null;
  return (
    <Panel id="peg-glance" title="Peg at a glance" suffix={d ? `${plural(d.pairs, "pair")} against USDC` : undefined} {...state} flush skeleton="kpis" skeletonSize={4} reserveHeight={130} legend={d && block?.reasons.length ? <ReadNotes block={block} /> : undefined}>
      {d && (
        <Tiles columns={4}>
          <Tile label="Mids within 0.2% of $1" value={`${countText(d.midsWithin20bp)} of ${countText(d.pairs)}`} note="The middle of the best bid and the best ask" />
          <Tile label="Deep books" value={`${countText(d.deepBooks)} of ${countText(d.pairs)}`} note="$100K or more on each side within 0.2%" />
          <Tile label="Closes beyond 0.2%, 14d" value={<Val text={d.hours14d ? `${countText(d.hours14d.beyond20bp)} of ${countText(d.hours14d.counted)}` : ""} reason={reasonText("STABLE_CANDLES_NO_DATA")} />} note="Hours counted, the pairs together" />
          <Tile label="Traded, 24h" value={<Val text={usdText(d.volume24hUsd)} reason="Not read" />} note="Against USDC, the pairs together" />
        </Tiles>
      )}
    </Panel>
  );
}

const SIDES = [
  { value: "sell" as const, label: "Sell" },
  { value: "buy" as const, label: "Buy" },
];

export function PairsPanel({ block, state }: PanelOf<{ rows: PegBook[] }>) {
  const [side, setSide] = useState<Side>("sell");
  const [thin, setThin] = useState(false);
  const all = block?.data?.rows ?? [];
  const thinCount = all.filter((row) => row.thin).length;
  const rows = thin ? all : all.filter((row) => !row.thin);
  const orders = (all[0]?.sell ?? []).map((order) => order.orderUsd);
  return (
    <Panel
      id="peg-pairs"
      title="Pairs now"
      suffix="20 levels a side at most"
      {...state}
      status={block?.data && rows.length === 0 ? "empty" : state.status}
      emptyLabel="No book of a counted stablecoin read"
      control={
        <>
          {thinCount > 0 && (
            <QuietButton pressed={thin} onClick={() => setThin((value) => !value)}>
              {`${thin ? "Hide" : "Show"} ${plural(thinCount, "thin market")}`}
            </QuietButton>
          )}
          <PanelSegment label="Side of the order" options={SIDES} value={side} onChange={setSide} />
        </>
      }
      controlWraps
      skeletonSize={3}
      legend={
        block?.data && (
          <>
            <Key>Cost of an order against the mid</Key>
            <Key>≥ at least: the levels read stop before the edge</Key>
            <Key>0.2% / 1%: against the $100K and $1M a side the documentation asks</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={{ label: "Spot", href: currentHref("/market/spot") }}
    >
      {rows.length > 0 && <FoldTable caption={`The pairs against USDC, and what it costs to ${side}`} columns={pairColumns(side, orders)} rows={rows} rowId={(row) => row.coin} rowHeight={38} />}
    </Panel>
  );
}

export function BookPanel({ block, state }: PanelOf<{ rows: PegBook[] }>) {
  const [picked, setPicked] = useState<string | null>(null);
  const rows = (block?.data?.rows ?? []).filter((row) => !row.thin);
  const book = rows.find((row) => row.symbol === picked) ?? rows[0] ?? null;
  return (
    <Panel
      id="peg-book"
      title="Order book"
      suffix={book ? `${book.symbol}/USDC` : undefined}
      {...state}
      status={block?.data && !book ? "empty" : state.status}
      emptyLabel="No book of a counted stablecoin read"
      control={rows.length > 1 && book ? <PanelSegment label="Stablecoin" options={symbolOptions(rows.map((row) => row.symbol as "USDT0"))} value={book.symbol as "USDT0"} onChange={setPicked} /> : undefined}
      reserveHeight={280}
      figures={
        book && (
          <Figs>
            <Fig label="Best bid" value={<Val text={priceText(book.bid)} reason={reasonText("STABLE_BOOK_ONE_SIDED")} />} sub={`${plural(book.levels.bids, "level")} read`} />
            <Fig label="Best ask" value={<Val text={priceText(book.ask)} reason={reasonText("STABLE_BOOK_ONE_SIDED")} />} sub={`${plural(book.levels.asks, "level")} read`} />
            <Fig label="The levels read end at" value={`${gapText(book.endsAtBp.bid, false) || "no bid"} / ${gapText(book.endsAtBp.ask) || "no ask"}`} sub="last bid / last ask, against $1" />
          </Figs>
        )
      }
      legend={
        book && (
          <>
            <Key ink="gain">Bids</Key>
            <Key ink="loss">Asks</Key>
            <Key>Scale: basis points from $1. Shaded: 0.2% each side</Key>
            <Key>{`Book of ${stampText(book.bookAt)}`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {book && <DepthChart book={book} />}
    </Panel>
  );
}

export function TradingPanel({ block, state }: PanelOf<{ rows: PegTrading[] }>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="peg-trading"
      title="Trading behind the price"
      suffix="24h and 14 days"
      {...state}
      status={d && d.rows.length === 0 ? "empty" : state.status}
      emptyLabel="No trading read"
      skeletonSize={3}
      legend={
        d && (
          <>
            <Key>Volume in dollars, of the pair against USDC</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={SUPPLY_DOOR}
    >
      {d && d.rows.length > 0 && <FoldTable caption="The trading of each pair" columns={tradingColumns} rows={d.rows} rowId={(row) => row.symbol} rowHeight={38} />}
    </Panel>
  );
}
