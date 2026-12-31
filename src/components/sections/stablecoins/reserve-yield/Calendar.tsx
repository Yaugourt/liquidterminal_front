"use client";

import type { ReactNode } from "react";
import type { YieldFigures } from "@/services/stable";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { placeMarks, timeMarks } from "../shared/chart-frame";
import { clockText, DAY_MS, dayMs, dayText, dayYearText } from "../shared/format";
import { nextStateText } from "../shared/yield-bits";

interface CalendarRow {
  id: string;
  from: number;
  /** End of the last date of the interval. */
  to: number;
  due: number;
  paidAt: number | null;
  text: ReactNode;
}

const ROW = 44;
const FOOT = 24;
/** The most rows drawn: the newest ones. */
const MOST = 8;

/** The height the calendar takes by itself: a row an interval, the newest ones and the next, over the axis. */
export const calendarHeight = (figures: YieldFigures) => (Math.min(MOST - 1, figures.payments.filter((payment) => payment.interval).length) + 1) * ROW + FOOT;

/**
 * The intervals and what followed each: a bar for its dates, a dotted line to the payment, an open ring while it is
 * awaited. Given a taller `height`, its rows share it.
 */
export function Calendar({ figures, now, height: asked }: { figures: YieldFigures; now: number; height?: number }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const { next } = figures;
  const paid: CalendarRow[] = figures.payments.flatMap((payment) =>
    payment.interval
      ? [{
          id: `#${payment.interval.index}`,
          from: dayMs(payment.interval.from),
          to: dayMs(payment.interval.to) + DAY_MS,
          due: dayMs(payment.interval.dueDay),
          paidAt: payment.paidAt,
          text: (
            <>
              <b className="mono block font-medium">{dayYearText(payment.paidAt)}</b>
              <span className="text-text-secondary">{`${clockText(payment.paidAt)} UTC`}<span className="max-[760px]:hidden">{`, ${payment.day === payment.interval.dueDay ? "on the expected day" : `expected ${dayText(dayMs(payment.interval.dueDay))}`}`}</span></span>
            </>
          ),
        }]
      : []
  );
  const rows = [
    ...paid.slice(-(MOST - 1)),
    {
      id: `#${next.interval.index}`,
      from: dayMs(next.interval.from),
      to: dayMs(next.interval.to) + DAY_MS,
      due: dayMs(next.expectedDay),
      paidAt: null,
      text: (
        <>
          <b className="mono block font-medium">{dayYearText(dayMs(next.expectedDay))}</b>
          <span className="text-text-secondary">{next.state === "late" ? "not received yet" : <><span className="max-[760px]:hidden">expected, </span>{nextStateText(next, now)}</>}</span>
        </>
      ),
    },
  ];
  const start = rows[0].from;
  const end = Math.max(rows[rows.length - 1].due + DAY_MS, now) + 3 * DAY_MS;
  const x = (at: number) => ((at - start) / (end - start)) * width;
  const rowHeight = asked === undefined ? ROW : Math.max(ROW, Math.floor((asked - FOOT) / rows.length));
  const height = rows.length * rowHeight + FOOT;
  const label = `The intervals of the reserve yield from ${dayYearText(start)}, and the payment that followed each`;
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 text-[12px] leading-4 max-[760px]:gap-x-2">
      <div>
        {rows.map((row) => (
          <span key={row.id} style={{ height: rowHeight }} className="mono flex items-center border-t border-border-subtle text-text-secondary">{row.id}</span>
        ))}
      </div>
      <div ref={ref} style={{ height }} className="relative">
        {width > 0 && (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block">
            {rows.map((row, index) => {
              const y = index * rowHeight + rowHeight / 2;
              const mark = row.paidAt ?? row.due;
              const drawnTo = Math.min(row.to, Math.max(row.from, now));
              return (
                <g key={row.id}>
                  <line x1={0} x2={width} y1={index * rowHeight + 0.5} y2={index * rowHeight + 0.5} strokeWidth={1} className="stroke-border-subtle" />
                  {/* The dates to come of the running interval are an outline. */}
                  {drawnTo < row.to && <rect x={x(drawnTo)} y={y - 5} width={Math.max(1, x(row.to) - x(drawnTo))} height={10} strokeWidth={1} fill="none" className="stroke-series-1" />}
                  <rect x={x(row.from)} y={y - 5} width={Math.max(1, x(drawnTo) - x(row.from))} height={10} className="fill-series-1" />
                  <line x1={x(row.to)} x2={x(mark)} y1={y} y2={y} strokeWidth={1.5} strokeDasharray="2 3" className="stroke-text-secondary" />
                  <circle cx={x(mark)} cy={y} r={5} strokeWidth={1.5} className={row.paidAt === null ? "fill-surface stroke-text-primary" : "fill-text-primary stroke-text-primary"} />
                </g>
              );
            })}
            <line x1={x(now)} x2={x(now)} y1={0} y2={rows.length * rowHeight} strokeWidth={1} strokeDasharray="4 3" className="stroke-text-primary" />
            <line x1={0} x2={width} y1={rows.length * rowHeight + 0.5} y2={rows.length * rowHeight + 0.5} strokeWidth={1} className="stroke-border-strong" />
            {placeMarks(timeMarks(start, end, width, 84).map((mark) => ({ x: x(mark.at), text: mark.text })), 0, width).map((mark) => (
              <text key={mark.x} x={mark.x} y={height - 6} textAnchor="middle" className="mono fill-text-secondary text-[12px]">{mark.text}</text>
            ))}
          </svg>
        )}
      </div>
      <div className="max-w-[230px] text-right">
        {rows.map((row) => (
          <span key={row.id} style={{ height: rowHeight }} className="flex flex-col justify-center border-t border-border-subtle">{row.text}</span>
        ))}
      </div>
    </div>
  );
}
