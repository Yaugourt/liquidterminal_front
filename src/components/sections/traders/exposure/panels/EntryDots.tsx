"use client";

import { useMemo } from "react";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { ExposureMarkets, ExposurePositions } from "@/services/traders";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { DotRows, type DotLane } from "@/components/socle/charts/DotRows";
import { pctSignedText, signedUsdText, usdText } from "../../shared/labels";
import { entryLanes, entryReach, priceText } from "../model";

const MARKETS_SCREEN = 8;
const MARKETS_PHONE = 5;
const MIN_RADIUS = 2.5;
const MAX_RADIUS = 11;

/** What the drawing holds, for the panel's legend: the markets, the half width of the scale and the dots past it. */
export function useEntryLanes(markets: ExposureMarkets | null, positions: ExposurePositions | null) {
  const count = useIsPhone() ? MARKETS_PHONE : MARKETS_SCREEN;
  return useMemo(() => {
    if (!markets || !positions) return null;
    const lanes = entryLanes(markets.rows, positions.rows, count);
    const reach = entryReach(lanes);
    return { lanes, reach, markets: Math.min(count, markets.rows.length), averagePast: lanes.some((lane) => lane.moves.length > 1 && Math.abs(lane.average) > reach), past: lanes.reduce((sum, lane) => sum + lane.moves.filter(({ move }) => Math.abs(move) > reach).length, 0) };
  }, [markets, positions, count]);
}
export type EntryDrawing = NonNullable<ReturnType<typeof useEntryLanes>>;

/** One dot per open position, by what the price did since its entry: right of zero it is in profit, whatever its side. */
export function EntryDots({ drawing, positions }: { drawing: EntryDrawing; positions: ExposurePositions }) {
  const phone = useIsPhone();
  const { lanes: sides, reach } = drawing;
  const lanes = useMemo(() => {
    const largest = Math.max(1, ...sides.flatMap((lane) => lane.moves.map(({ row }) => row.value)));
    return sides.map((lane, index): DotLane => {
      const tone = lane.side === "long" ? "up" : "down";
      return {
        id: `${lane.coin}:${lane.side}`,
        label: index === 0 || sides[index - 1].coin !== lane.coin ? lane.coin : "",
        starts: index === 0 || sides[index - 1].coin !== lane.coin,
        sub: `${lane.side === "long" ? "Long" : "Short"} ${lane.moves.length}`,
        // The area follows the value of the position, never the radius.
        points: lane.moves.map(({ row, move }) => ({ id: String(row.wallet), value: move, tone, radius: Math.max(MIN_RADIUS, MAX_RADIUS * Math.sqrt(row.value / largest)) })),
        // One position is its own average: a tick would only hide it.
        mark: lane.moves.length > 1 ? lane.average : null,
        value: signedUsdText(lane.pnl),
        valueTone: lane.pnl > 0 ? "up" : lane.pnl < 0 ? "down" : undefined,
      };
    });
  }, [sides]);
  const find = (lane: DotLane, id: string) => sides.find((side) => `${side.coin}:${side.side}` === lane.id)?.moves.find(({ row }) => String(row.wallet) === id);
  const who = (wallet: number) => positions.wallets[wallet]?.name ?? truncateAddress(positions.wallets[wallet]?.address ?? "");

  return (
    <DotRows
      lanes={lanes}
      domain={[-reach, reach]}
      reference={0}
      formatTick={(value) => (value === 0 ? "Entry" : pctSignedText(value).replace(".0%", "%"))}
      labelWidth={phone ? 104 : 128}
      valueWidth={phone ? 60 : 72}
      valueHead="Unrealized"
      laneHeight={26}
      label="Open positions of the read wallets by the price move since their entry, for the largest markets"
      describe={(lane, point) => {
        const hit = find(lane, point.id);
        return hit ? `${hit.row.coin} ${hit.row.side}, ${who(hit.row.wallet)}: ${pctSignedText(hit.move)} since entry, ${usdText(hit.row.value)}` : "";
      }}
      tip={(lane, point) => {
        const hit = find(lane, point.id);
        if (!hit) return null;
        const pnl = hit.row.unrealizedPnl;
        return (
          <>
            <TipTitle>{`${hit.row.coin} ${hit.row.side}, ${who(hit.row.wallet)}`}</TipTitle>
            <TipLine>
              <TipFigure label="Entry" value={priceText(hit.row.entryPx)} />
              <TipFigure label="Mark" value={priceText(hit.row.markPx)} />
            </TipLine>
            <TipLine>
              <TipFigure label="In its favour" value={pctSignedText(hit.move)} />
              <TipFigure label="Value" value={usdText(hit.row.value)} />
            </TipLine>
            {pnl !== null && (
              <TipLine>
                <TipFigure label="Unrealized" value={signedUsdText(pnl)} tone={pnl > 0 ? "up" : pnl < 0 ? "down" : undefined} />
                <TipFigure label="Leverage" value={`${hit.row.leverage}x`} />
              </TipLine>
            )}
          </>
        );
      }}
    />
  );
}
