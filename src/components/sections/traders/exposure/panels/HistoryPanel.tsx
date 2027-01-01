"use client";

import { useMemo } from "react";
import { DotKey } from "@/components/socle/charts/DotRows";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PerpsPositioning, PositioningSeries } from "@/services/perps";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { evenAxis } from "../../shared/axes";
import { CurveChart } from "../../shared/charts/CurveChart";
import { DAY_MS } from "../../shared/days";
import { countText, pctSignedText, pctText, stampText, usdText } from "../../shared/labels";
import { walletsReadRange } from "../model";

const pick = (answer: PerpsPositioning) => answer.history;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: PositioningSeries) => data.coverage.present < 2;
/** Days between two marks of the time axis, under and over ten days drawn. */
const everyDays = (hours: number) => (hours <= 240 ? 1 : 4);

/**
 * Have they been adding or cutting: what the cohort held long and short, hour by hour over 30 days, from the history the
 * Positioning tab keeps. The group is picked again at each reading, so a step can be a wallet that joined or left: the
 * legend gives how many did over the window, and how many wallets were read an hour.
 */
export function HistoryPanel({ read }: { read: ReadState<PerpsPositioning> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const series = read.data?.history.data ?? null;
  const drawing = useMemo(() => {
    if (!series) return null;
    const read = series.times.flatMap((_, index) => (series.longNotional[index] !== null && series.shortNotional[index] !== null ? [index] : []));
    if (read.length < 2) return null;
    const [first, last] = [read[0], read[read.length - 1]];
    const times = series.times.slice(first, last + 1);
    const long = series.longNotional.slice(first, last + 1);
    const short = series.shortNotional.slice(first, last + 1);
    const wallets = series.tradersScanned.slice(first, last + 1);
    const values = [...long, ...short].filter((value): value is number => value !== null);
    const ticks = times.flatMap((at) => (at % DAY_MS === 0 && Math.floor(at / DAY_MS) % everyDays(times.length) === 0 ? [{ at, text: formatUtcDay(at) }] : []));
    // Null without a stored group: the count of who came in is then not said, never zero.
    const entered = series.entered.filter((value): value is number => value !== null);
    const joined = entered.length > 0 ? entered.reduce((sum, value) => sum + value, 0) : null;
    return {
      times,
      long,
      short,
      wallets,
      walletsRange: walletsReadRange(wallets),
      joined,
      x: { from: times[0], to: times[times.length - 1], ticks },
      y: evenAxis(values, usdText, undefined, { zero: true }),
      curves: [
        { id: "long", name: "Long", ink: "gain" as const, points: times.map((x, index) => ({ x, y: long[index] })) },
        { id: "short", name: "Short", ink: "loss" as const, points: times.map((x, index) => ({ x, y: short[index] })) },
      ],
    };
  }, [series]);
  const change = (values: readonly (number | null)[]) => {
    const [first, last] = [values[0], values[values.length - 1]];
    return first && last !== null ? last / first - 1 : null;
  };
  const end = (values: readonly (number | null)[]) => values[values.length - 1];
  const range = drawing?.walletsRange ?? null;
  const days = drawing ? Math.max(1, Math.round((drawing.times.length - 1) / 24)) : 30;

  return (
    <Panel
      id="traders-exposure-history"
      title="Have they been adding or cutting?"
      suffix={`top traders, native, ${days}d, hourly`}
      capture={{ filename: "traders-exposure-history" }}
      figures={
        drawing && (
          <Figures>
            <Figure label="Held long" value={usdText(end(drawing.long))} sub={`${pctSignedText(change(drawing.long))} over ${days} days`} />
            <Figure label="Held short" size="sm" value={usdText(end(drawing.short))} sub={`${pctSignedText(change(drawing.short))} over ${days} days`} />
            {series?.summary && <Figure label="Long share" size="sm" value={pctText(series.summary.last)} sub={`${pctText(series.summary.low.value)} to ${pctText(series.summary.high.value)}`} />}
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "Value of the open positions" },
            ...(drawing ? [{ label: `The group is picked again at each reading${drawing.joined !== null ? ` (${countText(drawing.joined)} entries in ${days} days)` : ""}: a step can be a wallet that came or went` }] : []),
            ...(range ? [{ label: range.least === range.most ? `${countText(range.most)} wallets read each hour` : `${countText(range.least)} to ${countText(range.most)} wallets read an hour: fewer can look like a cut` }] : []),
            ...((series?.coverage.missingHours ?? 0) > 0 ? [{ label: `${countText(series?.coverage.missingHours)} hours missing, not joined` }] : []),
          ]}
        >
          <DotKey tone="up">Long</DotKey>
          <DotKey tone="down">Short</DotKey>
        </Legend>
      }
      door={{ label: "Positioning", href: "/perpetuals/positioning" }}
      emptyLabel="No hour of this group is stored yet"
      skeleton="block"
      reserveHeight={260}
      {...state}
    >
      {drawing && (
        <ChartFill height={260}>
          {(height) => (
            <CurveChart
              curves={drawing.curves}
              x={drawing.x}
              y={drawing.y}
              stops={drawing.times}
              height={height}
              label={`Value held long and short by the top traders, hour by hour over ${days} days`}
              describe={(index) => `${stampText(drawing.times[index])}: ${drawing.long[index] === null ? "no reading" : `long ${usdText(drawing.long[index])}, short ${usdText(drawing.short[index])}`}`}
              tip={(index) => (
                <>
                  <TipTitle>{stampText(drawing.times[index])}</TipTitle>
                  {drawing.long[index] === null ? (
                    <TipLine>Not read in this hour</TipLine>
                  ) : (
                    <TipLine>
                      <TipFigure label="Long" value={usdText(drawing.long[index])} tone="up" />
                      <TipFigure label="Short" value={usdText(drawing.short[index])} tone="down" />
                      {drawing.wallets[index] !== null && <TipFigure label="Wallets read" value={countText(drawing.wallets[index])} />}
                    </TipLine>
                  )}
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
