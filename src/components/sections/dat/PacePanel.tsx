"use client";

import { useMemo } from "react";
import { niceTicks, useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { useSlotCursor } from "@/components/socle/charts/useSlotCursor";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { Fig, Figs } from "../hype/shared/bits";
import { Key } from "../hype/shared/ink";
import { EvenFill, Twin, useTwinPart } from "../priority-fees/shared/Twin";
import { Company } from "./bits";
import { FoldTable, type FoldColumn } from "./FoldTable";
import { axisHype, daySpanText, isAbout, paceText, signedDigits } from "./format";
import { checkedText } from "./HistoryPanels";
import { longestPace, paces, type Pace } from "./history";
import type { DatPanelProps } from "./panels";

const LEFT = 50;
/** Half the width of a day under the last bar. */
const RIGHT = 24;
const TOP = 24;
const FOOT = 22;
const about = (pace: Pace) => (isAbout(pace) ? "about " : "");

/** One bar between two statements, as wide as the time between them, up when the company states more HYPE and down when less. The pointer, a tap and the arrow keys move one tip. */
export function PaceBars({ rows, height }: { rows: readonly Pace[]; height: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [from, to] = [Date.parse(rows[0].from), Date.parse(rows[rows.length - 1].to)];
  const values = rows.map((row) => row.perDay);
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  const base = height - FOOT;
  const x = (ms: number) => LEFT + ((ms - from) / (to - from)) * (width - LEFT - RIGHT);
  // Room for the figure of a bar that goes down, under it.
  const bottom = low < 0 ? base - 18 : base;
  const y = (value: number) => TOP + (bottom - TOP) * (1 - (value - low) / (high - low || 1));
  // The day of each statement, under it; one that would touch another is left out, the last one never.
  const marks = [rows[0].from, ...rows.map((row) => row.to)].reduce<{ day: string; at: number }[]>((kept, day, index, all) => {
    const at = x(Date.parse(day));
    const isLast = index === all.length - 1;
    if (isLast) return [...kept.filter((mark) => at - mark.at >= 50), { day, at }];
    return kept.length > 0 && at - kept[kept.length - 1].at < 50 ? kept : [...kept, { day, at }];
  }, []);
  const span = (row: Pace) => [x(Date.parse(row.from)) + 1, x(Date.parse(row.to)) - 1] as const;
  const { index: active, box, tip } = useSlotCursor({
    count: rows.length,
    label: `Change of the HYPE ${rows[0].company.name} states, a day, between two statements, ${daySpanText(rows[0].from, rows[rows.length - 1].to)}`,
    slotAt: (px) => {
      const after = rows.findIndex((row) => span(row)[1] >= px);
      return after === -1 ? rows.length - 1 : after;
    },
    placeOf: (i) => ({ x: (span(rows[i])[0] + span(rows[i])[1]) / 2, y: y(Math.max(0, rows[i].perDay)) - 16 }),
    tip: (i) => (
      <>
        <TipTitle>{daySpanText(rows[i].from, rows[i].to)}</TipTitle>
        <TipLine><TipFigure label="HYPE a day" value={`${about(rows[i])}${paceText(rows[i])}`} /></TipLine>
        <TipLine><TipFigure label={`In ${rows[i].days} ${rows[i].days === 1 ? "day" : "days"}`} value={rows[i].hype === 0 ? "same figure" : `${about(rows[i])}${signedDigits(rows[i])} HYPE`} /></TipLine>
      </>
    ),
  });
  return (
    <div ref={ref} data-chart="dat-pace" {...box} style={{ height }} className="focus-ring relative w-full touch-pan-y rounded-[2px]">
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block text-[12px]">
          {niceTicks(low, high, 4).map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} strokeWidth={1} className={tick === 0 ? "stroke-border-strong" : "stroke-border-subtle"} />
              <text x={LEFT - 6} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary">{axisHype(tick)}</text>
            </g>
          ))}
          {active !== null && <rect x={span(rows[active])[0]} y={TOP} width={Math.max(1, span(rows[active])[1] - span(rows[active])[0])} height={base - TOP} fillOpacity={0.1} className="fill-text-primary" />}
          {rows.map((row) => {
            const [left, right] = span(row);
            const [top, foot] = [y(Math.max(0, row.perDay)), y(Math.min(0, row.perDay))];
            return (
              <g key={row.id}>
                <rect x={left} y={top} width={Math.max(1, right - left)} height={Math.max(1, foot - top)} className={row.perDay < 0 ? "fill-series-3" : "fill-series-1"} />
                <text x={(left + right) / 2} y={row.perDay < 0 ? foot + 14 : top - 6} textAnchor="middle" className="mono fill-text-primary">{paceText(row)}</text>
              </g>
            );
          })}
          {marks.map(({ day, at }) => (
            <text key={day} x={at} y={height - 5} textAnchor="middle" className="mono fill-text-secondary">{formatUtcDay(day)}</text>
          ))}
        </svg>
      )}
      {tip}
    </div>
  );
}

const PACE_COLUMNS: readonly FoldColumn<Pace>[] = [
  { id: "company", header: "Company", width: "minmax(0,1fr)", cell: ({ company, from, to }) => <Company company={company} sub={<><span className="max-[760px]:hidden">{company.name}</span><span className="min-[761px]:hidden">{daySpanText(from, to)}</span></>} /> },
  { id: "between", header: "Between", width: "auto", cell: ({ from, to }) => <span className="whitespace-nowrap">{daySpanText(from, to)}</span> },
  { id: "days", header: "Days", width: "auto", numeric: true, cell: ({ days }) => String(days) },
  { id: "change", header: "Change", width: "auto", numeric: true, cell: (pace) => <Signed pace={pace} text={pace.hype === 0 ? "same" : signedDigits(pace)} /> },
  { id: "pace", header: "HYPE a day", width: "auto", numeric: true, phone: true, cell: (pace) => <Signed pace={pace} text={paceText(pace)} /> },
];
/** "about +216K": the word in the quiet ink, as in the other tables. */
function Signed({ pace, text }: { pace: Pace; text: string }) {
  return (
    <span className="whitespace-nowrap">
      {isAbout(pace) && pace.hype !== 0 && <span className="font-sans text-[12px] text-text-secondary">about </span>}
      {text}
    </span>
  );
}
export function PaceTable({ rows }: { rows: readonly Pace[] }) {
  return <FoldTable caption="Change between two statements" columns={PACE_COLUMNS} rows={rows} rowId={(row) => row.id} rowHeight={38} />;
}

/** How fast do the holdings change? The company with the most figures as bars; in Tables, every pair of statements. */
export function PacePanel({ data, state, height }: DatPanelProps & { height: number }) {
  const { rows, chart } = useMemo(() => ({ rows: data ? paces(data) : [], chart: data ? longestPace(data) : null }), [data]);
  const wanted = useTwinPart();
  const part = chart ? wanted : "table";
  const fastest = chart?.reduce((best, row) => (Math.abs(row.perDay) > Math.abs(best.perDay) ? row : best));
  const latest = chart?.[chart.length - 1];
  return (
    <Panel
      id="dat-pace"
      title={part === "chart" && chart ? `How fast do the holdings of ${chart[0].company.ticker} change?` : "How fast do the holdings change?"}
      suffix={part === "chart" ? "HYPE a day" : "between two statements"}
      source="liquidterminal"
      capture={{ filename: part === "chart" ? "dat-pace" : "dat-pace-table" }}
      figures={
        part === "chart" && latest && fastest && (
          <Figs>
            <Fig lead label={daySpanText(latest.from, latest.to)} value={`${about(latest)}${paceText(latest)}`} sub="HYPE a day, the latest" />
            <Fig label={daySpanText(fastest.from, fastest.to)} value={`${about(fastest)}${paceText(fastest)}`} sub="HYPE a day, the fastest" />
          </Figs>
        )
      }
      legend={
        data && (
          <>
            <Key>{part === "chart" ? "Bar: the change a day between two statements, as wide as that time" : "HYPE a day: the change over the days between the two"}</Key>
            <Key>An average: no document says how it moved in between</Key>
            {rows.some(isAbout) && <Key>about: from figures rounded in their document</Key>}
            {part === "chart" && chart && <Key>The other companies have fewer figures: the Tables view has them</Key>}
            <Key>{checkedText(data.checkedOn)}</Key>
          </>
        )
      }
      emptyLabel="No company has two figures yet"
      skeleton="block"
      reserveHeight={height}
      {...state}
      status={data && rows.length === 0 && state.status === "ready" ? "empty" : state.status}
    >
      {rows.length > 0 && <Twin part={part} chart={chart && <EvenFill height={height}>{(tall) => <PaceBars rows={chart} height={tall} />}</EvenFill>} table={<PaceTable rows={rows} />} />}
    </Panel>
  );
}
