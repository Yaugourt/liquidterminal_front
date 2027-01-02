"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { BtcDays, TradersDays } from "@/services/traders";
import { DotChart, type DotRule } from "../../../hype/shared/DotChart";
import { Key } from "../../../hype/shared/ink";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { evenAxis } from "../../shared/axes";
import { dayKey, type DaysRead } from "../../shared/days";
import { compactCountText, countText, pctSignedText, pctText } from "../../shared/labels";
import { DAY_CHART_HEIGHT, moveDays, moveHalves, movesBlock } from "../model";

// The counts are HypeDexer's and the closes Hyperliquid's: the panel stands on both.
const pick = (answer: TradersDays) => movesBlock(answer.active, answer.btc);
const EXPECTED = ["liquidterminal", "hypedexer", "hyperliquid"] as const;
const isEmpty = (data: BtcDays) => data.rows.length < 2;

/**
 * Do more people trade when Bitcoin moves: each closed day as a dot, how far BTC's daily close moved either way across,
 * how many addresses traded that day up. The two bars are the median day of the calmer half and of the other half. The
 * two go together or not: the panel never says that one brings the other.
 */
export function BtcMovePanel({ read }: { read: DaysRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const active = read.data?.active.data?.rows;
  const btc = read.data?.btc.data?.rows;
  const drawing = useMemo(() => {
    const days = active && btc ? moveDays(active, btc) : [];
    if (days.length === 0) return null;
    const halves = moveHalves(days);
    const x = evenAxis(days.map(({ move }) => Math.abs(move)), pctText, "BTC close against the day before, either way", { zero: true });
    const y = evenAxis(days.map(({ count }) => count), compactCountText, "Addresses that traded that day");
    const rules: DotRule[] =
      halves && halves.calm.median !== null && halves.moving.median !== null
        ? [
            { id: "calm", look: "median", from: [x.from, halves.calm.median], to: [halves.cut, halves.calm.median] },
            { id: "moving", look: "median", from: [halves.cut, halves.moving.median], to: [x.to, halves.moving.median] },
          ]
        : [];
    return { days, halves, x, y, rules, dots: days.map(({ day, move, count }) => ({ id: dayKey(day), x: Math.abs(move), y: count, ink: move >= 0 ? ("blue" as const) : ("amber" as const) })) };
  }, [active, btc]);
  const halves = drawing?.halves ?? null;
  const more = halves?.calm.median && halves.moving.median ? halves.moving.median / halves.calm.median - 1 : null;

  return (
    <Panel
      id="traders-btc-moves"
      title="Do more people trade when Bitcoin moves?"
      suffix="per UTC day"
      capture={{ filename: "traders-and-bitcoin-moves" }}
      figures={
        halves && (
          <Figures>
            <Figure label={`Addresses, BTC moved ${pctText(halves.cut)} or more`} value={countText(Math.round(halves.moving.median ?? 0))} sub={`median of ${countText(halves.moving.days)} days${more === null ? "" : `, ${pctSignedText(more)} on the calmer ones`}`} />
            <Figure label="Addresses, calmer days" size="sm" value={countText(Math.round(halves.calm.median ?? 0))} sub={`median of ${countText(halves.calm.days)} days`} />
          </Figures>
        )
      }
      legend={
        <>
          <Key ink="blue">BTC up that day</Key>
          <Key ink="amber">BTC down</Key>
          {halves && <Key ink="white">Median of each half</Key>}
          <Key>Counts not from zero. Neither is shown to cause the other</Key>
        </>
      }
      emptyLabel="No day has both a count and a BTC move yet"
      skeleton="block"
      reserveHeight={DAY_CHART_HEIGHT}
      {...state}
    >
      {drawing && (
        <ChartFill height={DAY_CHART_HEIGHT}>
          {(height) => (
            <DotChart
              dots={drawing.dots}
              x={drawing.x}
              y={drawing.y}
              rules={drawing.rules}
              height={height}
              radius={4}
              label="Addresses that traded in a UTC day by the size of Bitcoin's move that day"
              describe={(index) => `${formatUtcDay(drawing.days[index].day)}: BTC ${pctSignedText(drawing.days[index].move)}, ${countText(drawing.days[index].count)} addresses`}
              tip={(index) => (
                <>
                  <TipTitle>{formatUtcDay(drawing.days[index].day)}</TipTitle>
                  <TipLine>
                    <TipFigure label="BTC" value={pctSignedText(drawing.days[index].move)} tone={drawing.days[index].move >= 0 ? "up" : "down"} />
                    <TipFigure label="Addresses" value={countText(drawing.days[index].count)} />
                  </TipLine>
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
