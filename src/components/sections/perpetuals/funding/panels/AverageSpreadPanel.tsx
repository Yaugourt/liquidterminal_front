"use client";

import { useMemo } from "react";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatFundingYearPercent, formatPct, formatShare } from "@/lib/formatters/numberFormatting";
import type { FundingAverages, PerpsFunding } from "@/services/perps";
import { useIsPhone } from "../../shared/checkup/PhoneFold";
import { marketText } from "../../shared/labels";
import { AVERAGE_LANES, AVERAGE_MIN_MARKETS, averageSpread, type AverageSpread } from "../charts-model";
import { basisSummary, basisWords } from "../model";
import { useHistoryPanel, type FundingRead } from "../useFundingPanel";

const LANE = 56;
/** What `DotRows` draws above and under its lanes. */
const FRAME = 44;
const HEIGHT = FRAME + LANE * AVERAGE_LANES.length;

const pick = (answer: PerpsFunding) => answer.averages;
const tooFew = (block: FundingAverages) => averageSpread(block).markets.length < AVERAGE_MIN_MARKETS;

/** A mark of the scale: `+10%`. The rates arrive in percent a year. */
const tickText = (value: number) => (Math.abs(value) < 1e-9 ? "0%" : formatPct(value / 100, { signed: true, decimals: Math.abs(value - Math.round(value)) < 1e-6 ? 0 : 1 }));

function Dots({ spread, height }: { spread: AverageSpread; height: number }) {
  const phone = useIsPhone();
  const lanes = useMemo<DotLane[]>(
    () =>
      spread.lanes.map((lane) => ({
        id: lane.window,
        label: lane.label,
        points: lane.points.map((point) => ({ id: point.id, value: point.value, tone: "accent" })),
        mark: lane.median,
        value: formatFundingYearPercent(lane.median),
      })),
    [spread]
  );
  const rates = useMemo(() => new Map(spread.markets.map((market) => [market.id, market])), [spread]);
  return (
    <DotRows
      label={`Average funding of the same ${spread.markets.length} markets over 24 hours, 7 days and 30 days, percent a year, one dot a market`}
      lanes={lanes}
      domain={spread.domain}
      reference={0}
      formatTick={tickText}
      labelWidth={phone ? 64 : 80}
      valueWidth={phone ? 56 : 64}
      valueHead="Median"
      laneHeight={Math.max(LANE, Math.floor((height - FRAME) / AVERAGE_LANES.length))}
      tip={(_, point) => {
        const market = rates.get(point.id);
        if (!market) return null;
        return (
          <>
            <TipTitle>{marketText(point.id)}, annualized</TipTitle>
            <TipLine>
              {AVERAGE_LANES.map((lane) => (
                <TipFigure key={lane.window} label={lane.label} value={formatFundingYearPercent(market[lane.window])} />
              ))}
            </TipLine>
          </>
        );
      }}
      describe={(lane, point) => `${marketText(point.id)}, ${lane.label}: ${formatFundingYearPercent(point.value)} a year, median of the lane ${lane.value}`}
    />
  );
}

/** Whether rates are more stretched over the last day than over a week or a month: each market's three averages. */
export function AverageSpreadPanel({ read }: { read: FundingRead }) {
  const phone = useIsPhone();
  const state = useHistoryPanel(read, pick, { isEmpty: tooFew });
  const block = read.data?.averages.data ?? null;
  const spread = useMemo(() => (block ? averageSpread(block) : null), [block]);
  const basis = useMemo(() => {
    if (!block || !spread) return null;
    const drawn = new Set(spread.markets.map((market) => market.id));
    return basisWords(basisSummary(block.rows.filter((row) => drawn.has(row.id)).flatMap((row) => AVERAGE_LANES.map((lane) => row[lane.window].basis))));
  }, [block, spread]);
  // A block read in part is not "ok", so the floor is applied here too, whatever the block's own state.
  const short = block !== null && tooFew(block);
  const [day, , month] = spread?.lanes ?? [];

  return (
    <Panel
      id="perps-funding-average-spread"
      title="Today against longer averages"
      suffix="annualized"
      emptyLabel={state.emptyLabel ?? "Too few markets with a history"}
      capture={{
        filename: "funding-today-against-averages",
        claim: day && month && !short ? `The median market's funding averaged ${formatFundingYearPercent(day.median)} a year over 24 hours and ${formatFundingYearPercent(month.median)} over 30 days, across the same ${formatCount(spread?.markets.length ?? 0)} markets.` : undefined,
      }}
      figures={
        spread &&
        !short && (
          <Figures>
            <Figure label="Stretched against 7d" value={formatCount(spread.further.week)} sub={`of ${formatCount(spread.markets.length)} markets`} />
            <Figure label="Against 30d" value={formatCount(spread.further.month)} sub={`of ${formatCount(spread.markets.length)} markets`} size="sm" />
          </Figures>
        )
      }
      legend={
        spread &&
        block &&
        !short && (
          <>
            <DotKey tone="accent">One market</DotKey>
            <TickKey>Median</TickKey>
            <span>Above 0%, longs pay</span>
            <span>Stretched: 24h further from 0%</span>
            {basis && <span>{basis}</span>}
            {spread.past > 0 && (
              <DotKey tone="quiet" open>
                {formatCount(spread.past)} past the scale, at the edge
              </DotKey>
            )}
            {/* A phone has room for one or two marks on the scale: its ends are said here. */}
            {phone && (
              <span>
                Scale {tickText(spread.domain[0])} to {tickText(spread.domain[1])}
              </span>
            )}
            <span>
              Same {formatCount(spread.markets.length)} markets in each lane, {formatCount(spread.leftOut)} under {formatShare(block.coverageFloor, 1)} of the hours left out
            </span>
          </>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
      status={short ? "empty" : state.status}
    >
      {spread && !short && <ChartFill height={HEIGHT}>{(height) => <Dots spread={spread} height={height} />}</ChartFill>}
    </Panel>
  );
}
