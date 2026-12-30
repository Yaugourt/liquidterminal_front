"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { Fig, Figs } from "../hype/shared/bits";
import { DotChart, type DotRule } from "../hype/shared/DotChart";
import { Key, type InkId } from "../hype/shared/ink";
import { LinesChart } from "../hype/shared/LinesChart";
import { EvenFill } from "../priority-fees/shared/Twin";
import { INKS } from "./CostPanel";
import { amountText, axisHype, dayText, digitsText, daySpanText, isAbout, signedUsdText, usdText } from "./format";
import { delays, heldHistory, valueHistory, type Delays, type HeldHistory, type HeldLine, type ValueHistory } from "./history";
import type { DatPanelProps } from "./panels";

const DAY_MS = 86_400_000;
type ChartPanelProps = DatPanelProps & { height: number };

/** The date every chart of statements carries. */
export const checkedText = (checkedOn: string) => `Entered by hand from public documents, last checked ${dayText(checkedOn)}`;

/* ---- what each company states over time ---- */

const HEAD = 24;
const GAP = 16;

/** The statement a day falls under. */
const underWay = (line: HeldLine, day: string) => line.stated.findLast((row) => row.asOf <= day);

/** One small chart a company, on the same days and each on its own scale from zero: one is over a hundred times another. */
export function HeldCharts({ held, height }: { held: HeldHistory; height: number }) {
  const { days, lines } = held;
  const each = Math.max(84, Math.floor((height - lines.length * HEAD - (lines.length - 1) * GAP) / lines.length));
  return (
    <div className="grid gap-4">
      {lines.map((line, i) => {
        const latest = line.stated[line.stated.length - 1];
        return (
          <div key={line.company.id} className="min-w-0">
            <h3 className="mb-1 flex h-5 items-center gap-2 text-[13px] font-medium leading-5">
              <Key ink={INKS[i % INKS.length]}>{line.company.ticker}</Key>
              <span className="mono ml-auto font-normal text-text-secondary">{`${amountText(latest)}, ${dayText(latest.asOf)}`}</span>
            </h3>
            <LinesChart
              days={days}
              series={[
                { id: "since", ink: "grey", values: line.since, step: true },
                { id: "stated", ink: INKS[i % INKS.length], values: line.values, dots: line.dots, step: true },
              ]}
              scale="zero"
              axisText={axisHype}
              label={`HYPE stated by ${line.company.name}, ${daySpanText(line.stated[0].asOf, latest.asOf)}`}
              height={each}
              describe={(index) => {
                const row = underWay(line, days[index]);
                return row ? `${dayText(days[index])}: ${amountText(row)} HYPE, as of ${dayText(row.asOf)}` : `${dayText(days[index])}: no figure yet`;
              }}
              tip={(index) => {
                const row = underWay(line, days[index]);
                return (
                  <>
                    <TipTitle>{`${line.company.ticker}, ${dayText(days[index])}`}</TipTitle>
                    {row ? <TipLine><TipFigure label={`Stated as of ${dayText(row.asOf)}`} value={amountText(row)} /></TipLine> : <TipLine>No figure listed yet</TipLine>}
                  </>
                );
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

/** Is each company adding HYPE? Its dated figures, one small chart each. */
export function HeldPanel({ data, state, height }: ChartPanelProps) {
  const held = useMemo(() => (data ? heldHistory(data) : null), [data]);
  return (
    <Panel
      id="dat-held"
      title="Is each company adding HYPE?"
      suffix="HYPE stated"
      source="liquidterminal"
      capture={{ filename: "dat-held-over-time" }}
      legend={
        data && held && (
          <>
            <Key>Dot: the day a figure is stated for. It is held until the next one, and not known in between</Key>
            <Key ink="grey">No figure since</Key>
            <Key>Each scale is its own, from zero</Key>
            <Key>{checkedText(data.checkedOn)}</Key>
          </>
        )
      }
      skeleton="block"
      reserveHeight={height}
      {...state}
    >
      {held && <EvenFill height={height}>{(tall) => <HeldCharts held={held} height={tall} />}</EvenFill>}
    </Panel>
  );
}

/* ---- what it is worth ---- */

export function ValueLine({ value, height }: { value: ValueHistory; height: number }) {
  const { days, closes, held, values, counted, dots } = value;
  const stated = new Set(dots);
  return (
    <LinesChart
      days={days}
      series={[{ id: "value", ink: "white", values, dots }]}
      scale="zero"
      axisText={(tick) => (tick === 0 ? "$0" : `$${Number((tick / 1e9).toFixed(2))}B`)}
      label={`Declared HYPE at the daily close, ${daySpanText(days[0], days[days.length - 1])}`}
      height={height}
      describe={(i) => `${dayText(days[i])}: ${usdText(values[i])}, ${axisHype(held[i])} HYPE at $${closes[i].toFixed(2)}${stated.has(i) ? ", a figure is stated for this day" : ""}`}
      tip={(i) => (
        <>
          <TipTitle>{dayText(days[i])}</TipTitle>
          <TipLine><TipFigure label="Value, est." value={usdText(values[i])} /></TipLine>
          <TipLine>{`About ${axisHype(held[i])} HYPE of ${counted[i]} ${counted[i] === 1 ? "company" : "companies"} at $${closes[i].toFixed(2)}`}</TipLine>
          {stated.has(i) && <TipLine>A figure is stated for this day</TipLine>}
        </>
      )}
    />
  );
}

/** Which companies the line counts from a later day than its first. */
export const joinedText = ({ joined }: ValueHistory) => joined.slice(1).map(({ ticker, from }) => `${ticker} is counted from ${dayText(from)}`).join(", ");

/** What is the declared HYPE worth? The last figures stated by each day, at the close of HYPE that day. */
export function ValuePanel({ data, state, height }: ChartPanelProps) {
  const value = useMemo(() => (data ? valueHistory(data) : null), [data]);
  const closes = data?.closes;
  const last = value ? value.values.length - 1 : 0;
  return (
    <Panel
      id="dat-value"
      title="What is the declared HYPE worth?"
      suffix="est., daily close"
      source={["liquidterminal", "hyperliquid"]}
      capture={{ filename: "dat-value-by-day" }}
      figures={
        value && (
          <Figs>
            <Fig lead label={`At the close of ${dayText(value.days[last])}`} value={usdText(value.values[last])} sub={`about ${axisHype(value.held[last])} HYPE`} />
            <Fig label={`New figures since ${formatUtcDay(value.days[0])}`} value={signedUsdText(value.fromStatements)} sub="at the close of their day" />
            <Fig label={`The price since ${formatUtcDay(value.days[0])}`} value={signedUsdText(value.fromPrice)} sub="on what was declared" />
          </Figs>
        )
      }
      legend={
        data && value && (
          <>
            <Key ink="white">The last figures stated by that day, added, at the close of HYPE</Key>
            <Key>{`Highest: ${usdText(value.highest.usd)}, ${dayText(value.highest.day)}`}</Key>
            <Key>Dot: a figure is stated for that day. A jump there is a document, not the market</Key>
            {value.joined.length > 1 && <Key>{joinedText(value)}</Key>}
            <Key>{checkedText(data.checkedOn)}</Key>
          </>
        )
      }
      skeleton="block"
      reserveHeight={height}
      {...state}
      status={state.status === "ready" && closes?.status === "stale" ? "partial" : state.status}
      readAt={closes?.readAt ?? null}
    >
      {value && <EvenFill height={height}>{(tall) => <ValueLine value={value} height={tall} />}</EvenFill>}
    </Panel>
  );
}

/* ---- how late it is known ---- */

/** A mark on the first day of each month of a span. */
function monthTicks(from: number, to: number) {
  const first = new Date(from);
  const ticks: { at: number; text: string }[] = [];
  for (let month = first.getUTCMonth() + 1; ; month++) {
    const at = Date.UTC(first.getUTCFullYear(), month, 1);
    if (at > to) return ticks;
    ticks.push({ at, text: new Date(at).toLocaleString("en-US", { month: "short", timeZone: "UTC" }) });
  }
}

/** One line a statement: from the day its figure is for (grey) to the day its document is published (the colour of the company). */
export function DelayChart({ all, height }: { all: Delays; height: number }) {
  const { rows } = all;
  const drawn = useMemo(() => {
    const [from, to] = [Date.parse(all.from), Date.parse(all.to)];
    const pad = 4 * DAY_MS;
    const level = (index: number) => rows.length - index;
    const order = [...new Set(rows.map(({ row }) => row.companyId))];
    const inkOf = (companyId: string): InkId => INKS[order.indexOf(companyId) % INKS.length];
    // The ticker once, on the first line of its company.
    const ticks = rows.flatMap(({ row }, index) => (index === 0 || rows[index - 1].row.companyId !== row.companyId ? [{ at: level(index), text: row.company.ticker }] : []));
    const rules = rows.flatMap(({ row, days }, index): DotRule[] => (days === 0 ? [] : [{ id: row.id, from: [Date.parse(row.asOf), level(index)], to: [Date.parse(row.publishedOn), level(index)], look: "zero" }]));
    const dots = rows.flatMap(({ row, days }, index) => [
      ...(days === 0 ? [] : [{ id: `${row.id}-of`, x: Date.parse(row.asOf), y: level(index), ink: "grey" as const }]),
      { id: `${row.id}-out`, x: Date.parse(row.publishedOn), y: level(index), ink: inkOf(row.companyId) },
    ]);
    return { x: { from: from - pad, to: to + pad, ticks: monthTicks(from, to) }, y: { from: 0.3, to: rows.length + 0.7, ticks }, rules, dots };
  }, [all, rows]);
  const of = (index: number) => rows[rows.length - drawn.dots[index].y];
  const waited = (days: number) => (days === 0 ? "the same day" : `${days} ${days === 1 ? "day" : "days"} later`);
  return (
    <DotChart
      {...drawn}
      height={height}
      radius={4}
      label="Each statement: the day its figure is for and the day its document is published. Left and right move through the days."
      describe={(index) => `${of(index).row.company.ticker}, figure of ${dayText(of(index).row.asOf)}, published ${dayText(of(index).row.publishedOn)}, ${waited(of(index).days)}`}
      tip={(index) => (
        <>
          <TipTitle>{`${of(index).row.company.ticker}, ${amountText(of(index).row)} HYPE`}</TipTitle>
          <TipLine>{`Figure of ${dayText(of(index).row.asOf)}`}</TipLine>
          <TipLine>{`Published ${dayText(of(index).row.publishedOn)}, ${waited(of(index).days)}`}</TipLine>
        </>
      )}
    />
  );
}

/** How late is a figure known? The two dates of every statement. */
export function DelayPanel({ data, state, height }: ChartPanelProps) {
  const all = useMemo(() => (data ? delays(data) : null), [data]);
  return (
    <Panel
      id="dat-delay"
      title="How late is a figure known?"
      suffix={all ? `${all.rows.length} statements` : undefined}
      source="liquidterminal"
      capture={{ filename: "dat-publication-delay" }}
      figures={
        all && (
          <Figs>
            <Fig lead label="Median wait" value={`${all.median} d`} sub="from the day of the figure to its document" />
            <Fig label="Longest" value={`${all.longest.days} d`} sub={`${all.longest.row.company.ticker}, ${isAbout(all.longest.row) ? "about " : ""}${digitsText(all.longest.row)} of ${dayText(all.longest.row.asOf)}`} />
          </Figs>
        )
      }
      legend={
        data && all && (
          <>
            <Key ink="grey">The day the figure is for</Key>
            <Key>Coloured dot: the day its document is published</Key>
            <Key>One dot alone: both on the same day</Key>
            <Key>A document can also repeat the figure of an earlier day</Key>
            <Key>{checkedText(data.checkedOn)}</Key>
          </>
        )
      }
      skeleton="block"
      reserveHeight={height}
      {...state}
    >
      {all && <EvenFill height={height}>{(tall) => <DelayChart all={all} height={tall} />}</EvenFill>}
    </Panel>
  );
}
