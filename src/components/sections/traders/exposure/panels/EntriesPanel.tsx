"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { ExposurePositions, TradersExposure } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { ArrowKey, DotKey, TickKey } from "@/components/socle/charts/DotRows";
import { countText, pctText, signedUsdText } from "../../shared/labels";
import { bookResult } from "../model";
import type { ExposureRead } from "../read";
import { EntryDots, useEntryLanes } from "./EntryDots";

const pick = (answer: TradersExposure) => answer.positions;
const EXPECTED = ["hypedexer", "hyperliquid"] as const;
const isEmpty = (data: ExposurePositions) => data.rows.length === 0;

/**
 * Are the top traders in profit on what they hold, and since what price: each open position of the largest markets as a
 * dot, by the price move since its entry. Made from the positions the page already reads: no request of its own. The
 * figures are the whole book read, and name the one position that weighs most, since one wallet can make the sum.
 */
export function EntriesPanel({ read }: { read: ExposureRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const positions = read.data?.positions.data ?? null;
  const drawing = useEntryLanes(read.data?.markets.data ?? null, positions);
  const book = useMemo(() => (positions ? bookResult(positions.rows) : null), [positions]);
  if (!positions || !drawing || !book) return <Panel id="traders-entries" title="Are they in profit on what they hold?" skeleton="block" reserveHeight={460} {...state} />;
  const largest = book.largest;
  const edge = pctText(drawing.reach).replace(".0%", "%");

  return (
    <Panel
      id="traders-entries"
      title="Are they in profit on what they hold?"
      suffix={`top traders, ${drawing.markets} largest markets`}
      capture={{ filename: "traders-in-profit-since-entry" }}
      figures={
        <Figures>
          <Figure label="In profit, by value" value={pctText(book.winningShare)} sub={`${countText(book.winning)} of ${countText(book.read)} positions`} />
          <Figure label="Unrealized, all markets" size="sm" value={signedUsdText(book.total)} tone={book.total > 0 ? "up" : book.total < 0 ? "down" : "neutral"} sub="every position read" />
          {largest && <Figure label="Largest single result" size="sm" value={signedUsdText(largest.unrealizedPnl)} tone={largest.unrealizedPnl > 0 ? "up" : "down"} sub={`one ${largest.coin} ${largest.side}`} />}
        </Figures>
      }
      legend={
        <Legend items={[{ label: "Right of Entry: the price moved in favour of the position" }, { label: "Before leverage and funding" }, { label: "Area: value of the position" }]}>
          <DotKey tone="up">Long</DotKey>
          <DotKey tone="down">Short</DotKey>
          <TickKey>Average of the side, by money entered</TickKey>
          {drawing.averagePast && <ArrowKey>{`Average past ${edge}`}</ArrowKey>}
          {drawing.past > 0 && <DotKey tone="quiet" open>{`${countText(drawing.past)} ${drawing.past === 1 ? "position" : "positions"} past ${edge}, held at the edge`}</DotKey>}
        </Legend>
      }
      emptyLabel="No position is open"
      reserveHeight={460}
      {...state}
    >
      <EntryDots drawing={drawing} positions={positions} />
    </Panel>
  );
}
