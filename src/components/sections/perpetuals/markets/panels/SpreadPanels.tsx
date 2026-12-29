"use client";

import { useMemo } from "react";
import { DotKey, DotRows, TickKey, type DotLane, type DotTone } from "@/components/socle/charts/DotRows";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatPct, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow, MarketsResponse } from "@/services/perps";
import { directionTone } from "../../shared/cells";
import { useIsPhone } from "../../shared/checkup/PhoneFold";
import { categoryLabel, marketText } from "../../shared/labels";
import { BASE_RATE_YR, categorySpread, SMALL_LANE, SPREAD_MIN_MARKETS, type Spread } from "../charts-model";
import { MOVE_FLOOR_USD } from "../model";
import { oldestOf, useMarketsPanel, type MarketsRead } from "../useMarketsPanel";

/** Height of a lane in Both; in Charts the lanes share what the row gives. */
const LANE = 56;
/** What `DotRows` draws above and under its lanes: the head of the values and the marks of the scale. */
const FRAME = 44;

const moveOf = (row: MarketRow) => row.chg24h;
const fundingOf = (row: MarketRow) => row.fundingYr;
const readAt = (data: MarketsResponse) => oldestOf(data.readAt, data.categoriesReadAt);
const unavailable = (data: MarketsResponse) => data.categoriesReadAt === null;
const tooFewMoves = (data: MarketsResponse) => categorySpread(data.rows, moveOf, MOVE_FLOOR_USD).markets < SPREAD_MIN_MARKETS;
const tooFewRates = (data: MarketsResponse) => categorySpread(data.rows, fundingOf, MOVE_FLOOR_USD).markets < SPREAD_MIN_MARKETS;

const laneName = (key: string) => (key === SMALL_LANE ? "Small groups" : categoryLabel(key));

interface Unit {
  /** A value as the lanes and the tips write it. */
  value: (value: number) => string;
  tick: (value: number) => string;
  tone: (value: number) => DotTone;
  valueTone: (value: number) => "up" | "down" | undefined;
  figure: string;
}

const signed = (value: number, decimals: number) => formatPct(value, { signed: true, decimals });

const MOVES: Unit = {
  value: (value) => signed(value, 2),
  tick: (value) => (Math.abs(value) < 1e-9 ? "0%" : signed(value, Math.abs(value * 100 - Math.round(value * 100)) < 1e-6 ? 0 : 1)),
  tone: (value) => (value > 0 ? "up" : value < 0 ? "down" : "quiet"),
  valueTone: directionTone,
  figure: "24h move",
};

// Funding arrives in percent a year. Its sign says who pays, not a gain or a loss: one colour, read against zero.
const RATES: Unit = {
  value: (value) => signed(value / 100, 2),
  tick: (value) => (Math.abs(value) < 1e-9 ? "0%" : signed(value / 100, Math.abs(value - Math.round(value)) < 1e-6 ? 0 : 1)),
  tone: () => "accent",
  valueTone: () => undefined,
  figure: "Funding a year",
};

function SpreadDots({ spread, unit, label, height }: { spread: Spread; unit: Unit; label: string; height: number }) {
  const phone = useIsPhone();
  const lanes = useMemo<DotLane[]>(
    () =>
      spread.lanes.map((lane) => ({
        id: lane.key,
        label: laneName(lane.key),
        sub: formatCount(lane.points.length),
        points: lane.points.map((point) => ({ id: point.id, value: point.value, tone: unit.tone(point.value), radius: 3.5 })),
        mark: lane.median,
        value: unit.value(lane.median),
        valueTone: unit.valueTone(lane.median),
      })),
    [spread, unit]
  );
  const volumeOf = (id: string) => spread.lanes.flatMap((lane) => lane.points).find((point) => point.id === id)?.volumeUsd ?? null;
  return (
    <DotRows
      label={label}
      lanes={lanes}
      domain={spread.domain}
      reference={0}
      formatTick={unit.tick}
      labelWidth={phone ? 104 : 120}
      valueWidth={phone ? 56 : 64}
      valueHead="Median"
      laneHeight={Math.max(LANE, Math.floor((height - FRAME) / Math.max(1, lanes.length)))}
      tip={(lane, point) => (
        <>
          <TipTitle>{marketText(point.id)}</TipTitle>
          <TipLine>
            <TipFigure label={unit.figure} value={unit.value(point.value)} />
            <TipFigure label="24h volume" value={formatUsdFigure(volumeOf(point.id))} />
          </TipLine>
          <TipLine>
            <TipFigure label={`Median of ${lane.label}`} value={lane.value} />
          </TipLine>
        </>
      )}
      describe={(lane, point) => `${marketText(point.id)}, ${lane.label}: ${unit.value(point.value)}, median of the lane ${lane.value}`}
    />
  );
}

/** What is in and what is out, the same words on both panels. */
function SpreadNotes({ spread, unit }: { spread: Spread; unit: Unit }) {
  const phone = useIsPhone();
  const small = spread.lanes.find((lane) => lane.key === SMALL_LANE);
  return (
    <>
      {spread.past > 0 && (
        <DotKey tone="quiet" open>
          {formatCount(spread.past)} past the scale, at the edge
        </DotKey>
      )}
      {/* A phone has room for one or two marks on the scale: its ends are said here. */}
      {phone && (
        <span>
          Scale {unit.tick(spread.domain[0])} to {unit.tick(spread.domain[1])}
        </span>
      )}
      <span>
        {formatUsdAxis(MOVE_FLOOR_USD)}+ 24h volume: {formatCount(spread.markets)} markets, {formatCount(spread.under)} left out
      </span>
      {spread.missing > 0 && <span>{formatCount(spread.missing)} with no figure left out</span>}
      {small && <span>Small groups: {small.categories.map(categoryLabel).join(", ")}</span>}
    </>
  );
}

const heightOf = (spread: Spread | null) => FRAME + LANE * (spread?.lanes.length ?? 4);

/** How far the move goes through each category: every market's 24 h change as a dot, a tick at the median. */
export function MoveSpreadPanel({ read }: { read: MarketsRead }) {
  const state = useMarketsPanel(read, { readAt, unavailable, isEmpty: tooFewMoves });
  const data = read.data;
  const spread = useMemo(() => (data ? categorySpread(data.rows, moveOf, MOVE_FLOOR_USD) : null), [data]);
  const height = heightOf(spread);

  return (
    <Panel
      id="perps-markets-move-spread"
      title="24h moves"
      suffix="by category"
      capture={{
        filename: "24h-moves-by-category",
        claim: spread && spread.median !== null ? `Over 24 hours the median of ${formatCount(spread.markets)} markets with ${formatUsdAxis(MOVE_FLOOR_USD)} of volume or more was ${MOVES.value(spread.median)}.` : undefined,
      }}
      legend={
        spread && (
          <>
            <DotKey tone="up">Up over 24h</DotKey>
            <DotKey tone="down">Down</DotKey>
            <TickKey>Median of the lane</TickKey>
            <SpreadNotes spread={spread} unit={MOVES} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={height}
      emptyLabel="Too few markets to draw"
      {...state}
    >
      {spread && (
        <ChartFill height={height}>
          {(box) => <SpreadDots spread={spread} unit={MOVES} height={box} label={`24 hour price change of ${spread.markets} markets by category, one dot a market, a tick at the median of each`} />}
        </ChartFill>
      )}
    </Panel>
  );
}

/** Whether a high or a low funding rate is the whole category or a few markets: every market's current rate as a dot. */
export function FundingSpreadPanel({ read }: { read: MarketsRead }) {
  const state = useMarketsPanel(read, { readAt, unavailable, isEmpty: tooFewRates });
  const data = read.data;
  const spread = useMemo(() => (data ? categorySpread(data.rows, fundingOf, MOVE_FLOOR_USD) : null), [data]);
  const base = spread ? spread.lanes.reduce((sum, lane) => sum + lane.points.filter((point) => Math.abs(point.value - BASE_RATE_YR) < 0.005).length, 0) : 0;
  const height = heightOf(spread);

  return (
    <Panel
      id="perps-markets-funding-spread"
      title="Funding rates"
      suffix="by category, annualized"
      capture={{
        filename: "funding-rates-by-category",
        claim: spread && spread.median !== null ? `The median funding rate of ${formatCount(spread.markets)} markets with ${formatUsdAxis(MOVE_FLOOR_USD)} of volume or more is ${RATES.value(spread.median)} a year.` : undefined,
      }}
      legend={
        spread && (
          <>
            <DotKey tone="accent">Current rate</DotKey>
            <TickKey>Median of the lane</TickKey>
            <span>Above 0%, longs pay</span>
            {base > 0 && (
              <span>
                {formatCount(base)} at the {BASE_RATE_YR}% base rate
              </span>
            )}
            <SpreadNotes spread={spread} unit={RATES} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={height}
      emptyLabel="Too few markets to draw"
      {...state}
    >
      {spread && (
        <ChartFill height={height}>
          {(box) => <SpreadDots spread={spread} unit={RATES} height={box} label={`Annual funding rate of ${spread.markets} markets by category, one dot a market, a tick at the median of each`} />}
        </ChartFill>
      )}
    </Panel>
  );
}
