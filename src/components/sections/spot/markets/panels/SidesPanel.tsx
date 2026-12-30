"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotBookRow, SpotMarkets, SpotMarketsBooks } from "@/services/spot";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { FillHeight } from "../../shared/FillHeight";
import { bookBpText, pairText, readSpanText, volumeText } from "../../shared/labels";
import { Swatch } from "../../shared/marks";
import { blockNote } from "../../shared/reasons";
import { bookSides } from "../charts-model";
import type { SpotMarketsRead } from "../read";

const pick = (answer: SpotMarkets) => answer.books;
const EXPECTED = ["hyperliquid"] as const;
/** Rows before "All". */
const ROWS = 10;
/** The names of the columns, and one row. */
const HEAD = 24;
const ROW = 28;
type Shown = "top" | "all";
const TONES = { left: "bg-series-5", right: "bg-series-1" };

const sideText = (bp: number | null) => (bp === null ? "not filled" : `${bookBpText(bp)} bp`);

/** The end of a row: the cost to buy less the cost to sell, or the side the book cannot fill, by name. */
function gapText({ buyBp, sellBp }: SpotBookRow): string {
  if (buyBp === null) return sellBp === null ? "neither" : "no buy";
  if (sellBp === null) return "no sell";
  const gap = buyBp - sellBp;
  return Math.abs(gap) < 0.005 ? "0.00" : `${gap > 0 ? "+" : "-"}${bookBpText(Math.abs(gap))}`;
}

const notFilled = (row: SpotBookRow, rules: SpotMarketsBooks["rules"]) =>
  row.costReason === "book_too_small" ? "Not filled: that side of the book holds less than the order" : `Not filled by the ${formatCount(rules.levels)} levels read`;

/** What a $10,000 order costs to buy against what it costs to sell, book by book: is it dearer to get in than to get out? */
export function SidesPanel({ read }: { read: SpotMarketsRead }) {
  const phone = useIsPhone();
  const [shown, setShown] = useState<Shown>("top");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.every((row) => row.reason !== null) });
  const block = read.data?.books ?? null;
  const data = block?.data ?? null;
  const rules = data?.rules ?? null;
  const facts = useMemo(() => (data ? bookSides(data) : null), [data]);
  const rows = facts ? (shown === "all" ? facts.rows : facts.rows.slice(0, ROWS)) : [];
  // A block read in part is not "ok", so "nothing read" is said here too, whatever the block's own state.
  const nothing = facts !== null && facts.rows.length === 0;
  const byCoin = new Map(rows.map((row) => [row.coin, row]));
  const summary = data?.summary ?? null;
  const span = summary && summary.readFrom !== null && summary.readTo !== null ? readSpanText(summary.readFrom, summary.readTo) : null;
  const note = block ? blockNote(block) : null;
  const order = rules ? `$${formatCount(rules.orderUsd)}` : "";
  const notBoth = facts ? facts.noBuy + facts.noSell + facts.neither : 0;
  const claim =
    facts && facts.both > 0
      ? `Of ${formatCount(facts.both)} spot books that fill a ${order} order on both sides, ${formatCount(facts.dearerBuy)} cost more to buy and ${formatCount(facts.dearerSell)} more to sell.`
      : undefined;
  const height = HEAD + Math.max(1, rows.length) * ROW;

  return (
    <Panel
      id="spot-markets-sides"
      title="Buy and sell cost"
      suffix={rules ? `${order} order` : undefined}
      control={
        facts && facts.rows.length > ROWS ? (
          <PanelSegment<Shown> label="Books shown" options={[{ value: "top", label: `Largest ${ROWS}` }, { value: "all", label: `All ${formatCount(facts.rows.length)}` }]} value={shown} onChange={setShown} />
        ) : undefined
      }
      controlWraps
      capture={{ filename: "spot-buy-and-sell-cost", claim }}
      figures={
        facts &&
        !nothing && (
          <Figures>
            <Figure label="Dearer to buy" value={formatCount(facts.dearerBuy)} sub={`of ${formatCount(facts.both)} with both sides`} />
            <Figure label="Dearer to sell" size="sm" value={formatCount(facts.dearerSell)} sub={facts.same > 0 ? `${formatCount(facts.same)} ${facts.same === 1 ? "costs" : "cost"} the same` : "of them"} />
            <Figure label="A side not filled" size="sm" value={formatCount(notBoth)} sub={`of ${formatCount(facts.rows.length)} books read`} />
          </Figures>
        )
      }
      legend={
        facts &&
        !nothing &&
        rules && (
          <Legend className="!whitespace-normal">
            <Swatch className={TONES.left} label="Cost to sell" />
            <Swatch className={TONES.right} label="Cost to buy" />
            <span>Basis points against the mid price, one scale</span>
            <span>Gap: buy less sell. A side the book cannot fill has no bar</span>
            <span>Most traded pairs first</span>
            {facts.unread > 0 && <span>{`Left out, book not read: ${formatCount(facts.unread)}`}</span>}
            {span !== null && <span>{`Books read ${span}`}</span>}
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeletonSize={ROWS}
      reserveHeight={HEAD + ROWS * ROW}
      emptyLabel="No book read"
      {...state}
      status={nothing ? "empty" : state.status}
    >
      {rules && !nothing && (
        <FillHeight min={height} image={height}>
          {(room) => (
            <FlowBars
              caption={`Cost of a ${order} order to sell and to buy, in basis points`}
              rows={rows.map((row) => ({ id: row.coin, sold: row.sellBp ?? 0, bought: row.buyBp ?? 0 }))}
              words={phone ? { name: "Pair", left: "Sell", right: "Buy", end: "Gap, bp" } : { name: "Pair", left: "Cost to sell", right: "Cost to buy", end: "Gap, bp" }}
              tones={TONES}
              height={room}
              name={(flow) => {
                const row = byCoin.get(flow.id);
                if (!row) return null;
                return (
                  <span tabIndex={0} aria-label={`${pairText(row)}: ${sideText(row.sellBp)} to sell, ${sideText(row.buyBp)} to buy`} className="focus-ring rounded-sm">
                    {pairText(row)}
                  </span>
                );
              }}
              end={(flow) => {
                const row = byCoin.get(flow.id);
                return row ? gapText(row) : null;
              }}
              tip={(flow) => {
                const row = byCoin.get(flow.id);
                if (!row) return null;
                return (
                  <>
                    <TipTitle>{pairText(row)}</TipTitle>
                    <TipLine>
                      <TipFigure label="Sell" value={sideText(row.sellBp)} />
                      <TipFigure label="Buy" value={sideText(row.buyBp)} />
                    </TipLine>
                    {(row.buyBp === null || row.sellBp === null) && <TipLine>{notFilled(row, rules)}</TipLine>}
                    <TipLine>
                      <TipFigure label="Volume, 24h" value={volumeText(row.volume24h)} />
                    </TipLine>
                    {row.readAt !== null && <TipLine>{`Book read ${formatReadTime(row.readAt, "clock")}${row.source === "hypedexer" ? ", from HypeDexer" : ""}`}</TipLine>}
                  </>
                );
              }}
            />
          )}
        </FillHeight>
      )}
    </Panel>
  );
}
