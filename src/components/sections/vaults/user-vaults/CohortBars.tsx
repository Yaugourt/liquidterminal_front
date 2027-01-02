"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { RowTipCard, TipFigure, TipLine, TipTitle, type TipAnchor } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { cn } from "@/lib/utils";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { countText, plural, shareText } from "../shared/format";
import { INK } from "../shared/ink";
import { COHORT_PARTS, FEW_VAULTS, openedIn, quarterText, shareOf, type CohortRow } from "./cohorts";

interface CohortBarsProps {
  rows: readonly CohortRow[];
  /** "$1K": the value that splits the open vaults. */
  floor: string;
  /** The last quarter is still running at the reading. */
  running: boolean;
  /** Of the columns; the rows of a phone take what they need. */
  height: number;
}

const TOP = 22;
const BOTTOM = 40;
const LEFT = 44;
const TICKS = [0, 0.25, 0.5, 0.75, 1];

/** What a screen reader hears, and the figures of the tip, for one quarter. */
function useWords(floor: string, running: boolean, last: CohortRow | undefined) {
  const name = (row: CohortRow) => `${quarterText(row.from)}${running && row === last ? ", to date" : ""}`;
  const labels = { closed: "Closed", openSmall: `Open, under ${floor}`, openLarge: `Open, ${floor} or more` };
  const none = (row: CohortRow) => (running && row === last ? "no vault opened yet" : "no vault opened");
  const part = (row: CohortRow, key: keyof typeof labels) => `${countText(row[key])} (${shareText(shareOf(row[key], openedIn(row))) || "no vault"})`;
  const describe = (row: CohortRow) => (openedIn(row) === 0 ? `${name(row)}: ${none(row)}` : `${name(row)}: ${plural(openedIn(row), "vault")} opened. ${COHORT_PARTS.map(({ key }) => `${labels[key]}: ${part(row, key)}`).join(", ")}`);
  return { name, labels, none, part, describe };
}

/**
 * What the vaults of each opening quarter are today, each quarter a bar of the same length: its parts compare whatever
 * the number of vaults, and that number is written beside it. The open ones start from the base of the bar, where two
 * bars compare best. On a phone the bars lie down, one quarter a row. A quarter with few vaults is lighter.
 */
export function CohortBars(props: CohortBarsProps) {
  return useIsPhone() ? <CohortRows {...props} /> : <CohortColumns {...props} />;
}

function CohortColumns({ rows, floor, running, height }: CohortBarsProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const [cursor, setCursor] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const [spoken, setSpoken] = useState("");
  const { name, labels, none, part, describe } = useWords(floor, running, rows[rows.length - 1]);

  const slot = rows.length > 0 ? Math.max(0, width - LEFT) / rows.length : 0;
  // Two counts side by side need the width: under it, every other one goes up a line.
  const twoLines = slot > 0 && slot < 32;
  const top = twoLines ? TOP + 14 : TOP;
  const plot = height - top - BOTTOM;
  const bar = Math.min(56, slot * 0.72);
  const center = (index: number) => LEFT + (index + 0.5) * slot;
  const y = (share: number) => top + plot * (1 - share);

  const place = (index: number | null, rect: DOMRect, clientY?: number) => {
    setCursor(index);
    setAnchor(index === null ? null : { key: String(index), x: rect.left + center(index), y: clientY ?? rect.top + top });
  };
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (slot === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const index = Math.min(rows.length - 1, Math.max(0, Math.floor((event.clientX - rect.left - LEFT) / slot)));
    if (index !== cursor) place(index, rect, Math.max(rect.top + 4, event.clientY - 24));
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = cursor ?? rows.length;
    const next = event.key === "ArrowLeft" ? from - 1 : event.key === "ArrowRight" ? from + 1 : event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 : event.key === "Escape" ? null : undefined;
    if (next === undefined || rows.length === 0) return;
    event.preventDefault();
    const index = next === null ? null : Math.min(rows.length - 1, Math.max(0, next));
    place(index, event.currentTarget.getBoundingClientRect());
    if (index !== null) setSpoken(describe(rows[index]));
  };

  return (
    <div
      ref={boxRef}
      data-chart="cohorts"
      style={{ height }}
      role="group"
      aria-label={`Vaults by the quarter they were opened in: closed, open under ${floor}, open with ${floor} or more`}
      tabIndex={0}
      className="focus-ring relative w-full touch-pan-y rounded-[2px]"
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={(event) => event.pointerType === "mouse" && place(null, event.currentTarget.getBoundingClientRect())}
      onKeyDown={onKey}
      onBlur={(event) => place(null, event.currentTarget.getBoundingClientRect())}
    >
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block overflow-visible text-[12px]">
          {TICKS.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-border-subtle" strokeWidth={1} />
              <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end" className="mono fill-text-secondary">
                {`${tick * 100}%`}
              </text>
            </g>
          ))}
          {cursor !== null && <rect x={LEFT + cursor * slot} y={top} width={slot} height={plot} className="fill-surface-2" />}
          {rows.map((row, index) => {
            const opened = openedIn(row);
            const date = new Date(row.from);
            const year = index === 0 || date.getUTCMonth() === 0;
            let base = 0;
            return (
              <g key={row.from}>
                <g fillOpacity={opened < FEW_VAULTS ? 0.45 : 1}>
                  {COHORT_PARTS.map(({ key, ink }) => {
                    if (row[key] === 0) return null;
                    const from = base;
                    base += row[key] / opened;
                    return <rect key={key} x={center(index) - bar / 2} y={y(base)} width={bar} height={Math.max(1, y(from) - y(base) - (from > 0 ? 1 : 0))} className={INK[ink].fill} />;
                  })}
                </g>
                <text x={center(index)} y={top - 8 - (twoLines && index % 2 === 1 ? 14 : 0)} textAnchor="middle" className="mono fill-text-primary">
                  {opened >= 1_000 && slot < 42 ? `${(opened / 1_000).toFixed(1)}K` : countText(opened)}
                </text>
                <text x={center(index)} y={height - BOTTOM + 16} textAnchor="middle" className="fill-text-secondary">
                  {`Q${Math.floor(date.getUTCMonth() / 3) + 1}`}
                </text>
                {year && (
                  <text x={center(index)} y={height - BOTTOM + 32} textAnchor="middle" className="mono fill-text-primary">
                    {date.getUTCFullYear()}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
      <RowTipCard anchor={anchor}>
        {cursor !== null && anchor && rows[cursor] && (
          <>
            <TipTitle>{`${name(rows[cursor])}: ${openedIn(rows[cursor]) === 0 ? none(rows[cursor]) : `${plural(openedIn(rows[cursor]), "vault")} opened`}`}</TipTitle>
            {openedIn(rows[cursor]) > 0 && [...COHORT_PARTS].reverse().map(({ key }) => (
              <TipLine key={key}>
                <TipFigure label={labels[key]} value={part(rows[cursor], key)} />
              </TipLine>
            ))}
          </>
        )}
      </RowTipCard>
    </div>
  );
}

function CohortRows({ rows, floor, running }: CohortBarsProps) {
  const { name, describe } = useWords(floor, running, rows[rows.length - 1]);
  return (
    <div data-chart="cohorts">
      <p aria-hidden className="flex justify-between border-b border-border-subtle pb-1 text-[12px] leading-4 text-text-secondary">
        <span>Opened in</span>
        <span>Vaults</span>
      </p>
      {/* The latest quarter first: on a phone it is the one in view. */}
      <ul>
        {[...rows].reverse().map((row) => (
          <li key={row.from} className="flex h-8 items-center gap-x-3 border-b border-border-subtle text-[12px] leading-4">
            <span className="sr-only">{describe(row)}</span>
            <span aria-hidden className="mono w-[58px] shrink-0 whitespace-nowrap text-text-primary" title={name(row)}>
              {quarterText(row.from)}
            </span>
            <span aria-hidden className={cn("flex h-3 min-w-0 flex-1 gap-px", openedIn(row) < FEW_VAULTS && "opacity-45")}>
              {COHORT_PARTS.map(({ key, ink }) => (row[key] > 0 ? <i key={key} style={{ flexGrow: row[key] }} className={cn("block min-w-px basis-0 rounded-[1px]", INK[ink].bg)} /> : null))}
            </span>
            <span aria-hidden className="mono w-10 shrink-0 text-right text-text-primary">
              {countText(openedIn(row))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
