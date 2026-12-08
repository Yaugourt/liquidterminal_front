"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { RowTipCard, type TipAnchor } from "../RowTip";
import { useMeasuredWidth } from "./useMeasuredWidth";

/** The two hues of a heat grid, by the token they are read from: `ink` is `--text-primary`, `series` is `--series-2`. */
export type HeatTone = "ink" | "series";

/** How one cell is drawn: its hue and its strength, 0 (barely there) to 1 (full). `null` for a cell that has no value. */
export interface HeatPaint {
  tone: HeatTone;
  strength: number;
}

const TONE_TOKEN: Record<HeatTone, string> = { ink: "--text-primary", series: "--series-2" };
/** The faintest a cell with a value is drawn, so that a value of nothing is still told apart from no value. */
const MIN_ALPHA = 0.14;
/** The narrowest a column may be: a grid with more columns than the box holds at this width scrolls inside its box. */
const MIN_COLUMN = 3;
/** A label this far along the axis would run past the right edge of the grid, so it is left out (a Capture would widen to hold it). */
const AXIS_LAST_SHARE = 0.92;
/** Height of the row of day marks above the cells. */
const AXIS_HEIGHT = 20;

export interface HeatGridProps {
  rowCount: number;
  columnCount: number;
  /** The label of a row, at the left: it can hold a button. It sits in a box `rowHeight` px high. */
  rowLabel: (row: number) => ReactNode;
  /**
   * The paint of a cell. Pass a stable function (`useCallback`): the grid is drawn again only when it changes,
   * not when the pointer moves.
   */
  paint: (row: number, column: number) => HeatPaint | null;
  /** True for a row that has no value at all: it is told "No data" in place of its cells. */
  isEmptyRow?: (row: number) => boolean;
  /** The marks of the time axis: the column each starts at and its text. */
  axis: ReadonlyArray<{ index: number; label: string }>;
  /** What the tip says about the cell under the pointer or the keyboard cursor. */
  tip: (row: number, column: number) => ReactNode;
  /** What a screen reader hears when the keyboard cursor reaches a cell. */
  describe: (row: number, column: number) => string;
  /** Accessible name of the whole grid. */
  label: string;
  /** Height of a row in px (16 holds the 12 px text of a label). */
  rowHeight?: number;
  /** Rows the Capture image keeps from the top (whole rows only). */
  captureRows?: number;
  className?: string;
}

const DEFAULT_ROW = 16;

/** `120 133 248`, the value of a colour token, as three numbers. */
function readToken(element: HTMLElement, token: string): [number, number, number] {
  const parts = getComputedStyle(element).getPropertyValue(token).trim().split(/\s+/).map(Number);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

/**
 * The heat grid: one coloured cell per (row, column), for a quantity that changes by hour across many markets
 * (60 rows by 336 hours is 20,160 cells). The cells are drawn on ONE canvas, so the page holds a single
 * element and one pointer listener however many cells there are; the row labels are real elements (they can
 * be buttons) in a column that stays in view while the cells scroll sideways inside their own box under a
 * phone's width. The tip follows the pointer cell by cell, and the box takes the keyboard: the arrows move a
 * cursor from cell to cell, Home and End go to the ends of the row, Page Up and Down move a day.
 *
 * The hue says the side and the strength the size; the colours are read from the tokens when the grid is
 * drawn, never written here. A cell with no value is not drawn (no cell, never a faint one).
 */
export function HeatGrid({ rowCount, columnCount, rowLabel, paint, isEmptyRow, axis, tip, describe, label, rowHeight = DEFAULT_ROW, captureRows, className }: HeatGridProps) {
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const plot = useRef<HTMLDivElement | null>(null);
  const scroller = useRef<HTMLDivElement | null>(null);
  const cursorBox = useRef<HTMLDivElement | null>(null);
  const [cursor, setCursor] = useState<{ row: number; column: number } | null>(null);
  const [anchor, setAnchor] = useState<TipAnchor | null>(null);
  const [spoken, setSpoken] = useState("");
  const byKeyboard = useRef(false);

  const pitch = columnCount > 0 ? width / columnCount : 0;
  const height = rowCount * rowHeight;

  // Draw the cells: once per size or paint, whatever the pointer does.
  useEffect(() => {
    const element = canvas.current;
    if (!element || width === 0 || rowCount === 0 || columnCount === 0) return;
    const ratio = window.devicePixelRatio || 1;
    element.width = Math.round(width * ratio);
    element.height = Math.round(height * ratio);
    const context = element.getContext("2d");
    if (!context) return;
    context.scale(ratio, ratio);
    context.clearRect(0, 0, width, height);
    const colours: Record<HeatTone, [number, number, number]> = { ink: readToken(element, TONE_TOKEN.ink), series: readToken(element, TONE_TOKEN.series) };
    const gap = pitch >= 5 ? 1 : 0;
    for (let row = 0; row < rowCount; row += 1) {
      const top = row * rowHeight;
      for (let column = 0; column < columnCount; column += 1) {
        const cell = paint(row, column);
        if (!cell) continue;
        const [r, g, b] = colours[cell.tone];
        context.fillStyle = `rgba(${r},${g},${b},${(MIN_ALPHA + (1 - MIN_ALPHA) * Math.min(1, Math.max(0, cell.strength))).toFixed(3)})`;
        // Edges are rounded to whole pixels so neighbouring cells never leave a seam.
        const left = Math.floor(column * pitch);
        context.fillRect(left, top, Math.max(1, Math.floor((column + 1) * pitch) - left - gap), rowHeight - 1);
      }
    }
  }, [paint, width, height, rowCount, columnCount, rowHeight, pitch]);

  const cellAt = useCallback(
    (clientX: number, clientY: number): { row: number; column: number } | null => {
      const rect = plot.current?.getBoundingClientRect();
      if (!rect || pitch === 0) return null;
      const column = Math.floor((clientX - rect.left) / pitch);
      const row = Math.floor((clientY - rect.top) / rowHeight);
      return row >= 0 && row < rowCount && column >= 0 && column < columnCount ? { row, column } : null;
    },
    [pitch, rowHeight, rowCount, columnCount]
  );

  const point = (cell: { row: number; column: number }) => {
    const rect = plot.current?.getBoundingClientRect();
    return rect ? { x: rect.left + (cell.column + 0.5) * pitch, y: rect.top + cell.row * rowHeight } : null;
  };

  const showAt = (cell: { row: number; column: number } | null, x?: number, y?: number) => {
    setCursor(cell);
    if (!cell) return setAnchor(null);
    const at = x === undefined || y === undefined ? point(cell) : { x, y };
    if (at) setAnchor({ key: `${cell.row}:${cell.column}`, x: at.x, y: at.y });
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    byKeyboard.current = false;
    const cell = cellAt(event.clientX, event.clientY);
    if (cell && cursor && cell.row === cursor.row && cell.column === cursor.column) return;
    const at = cell ? point(cell) : null;
    showAt(cell, at?.x, at?.y);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = cursor ?? { row: 0, column: columnCount - 1 };
    const step: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0], PageUp: [0, -24], PageDown: [0, 24] };
    let next: { row: number; column: number } | null = null;
    if (event.key in step) {
      const [dr, dc] = step[event.key];
      next = { row: Math.min(rowCount - 1, Math.max(0, from.row + dr)), column: Math.min(columnCount - 1, Math.max(0, from.column + dc)) };
    } else if (event.key === "Home") next = { row: from.row, column: 0 };
    else if (event.key === "End") next = { row: from.row, column: columnCount - 1 };
    else if (event.key === "Escape" && cursor) {
      showAt(null);
      return;
    }
    if (!next) return;
    event.preventDefault();
    byKeyboard.current = true;
    setCursor(next);
  };

  // A keyboard move brings the cursor into view, tells the cell aloud and anchors the tip on it. The event reads
  // the latest size and `describe` without the effect running again for them: only the cursor moves it.
  const arrive = useEffectEvent((cell: { row: number; column: number }) => {
    cursorBox.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    setSpoken(describe(cell.row, cell.column));
    const at = point(cell);
    if (at) setAnchor({ key: `${cell.row}:${cell.column}`, x: at.x, y: at.y });
  });
  useEffect(() => {
    if (cursor && byKeyboard.current) arrive(cursor);
  }, [cursor]);

  return (
    <div data-chart="heat-grid" className={cn("flex w-full min-w-0", className)}>
      <div className="w-[132px] shrink-0 max-[760px]:w-[104px]">
        <div style={{ height: AXIS_HEIGHT }} aria-hidden />
        <div data-heat-rows style={{ ["--capture-rows" as string]: captureRows, ["--rh" as string]: `${rowHeight}px` }}>
          {Array.from({ length: rowCount }, (_, row) => (
            <div key={row} style={{ height: rowHeight }} className="flex min-w-0 items-center text-[12px] leading-4">
              {rowLabel(row)}
            </div>
          ))}
        </div>
      </div>
      <div ref={scroller} data-capture-stretch className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden">
        <div ref={boxRef} style={{ minWidth: columnCount * MIN_COLUMN }} className="relative">
          <div style={{ height: AXIS_HEIGHT }} aria-hidden className="relative text-[12px] leading-4 text-text-secondary">
            {axis.filter((mark) => mark.index / columnCount <= AXIS_LAST_SHARE).map((mark) => (
              <span key={mark.index} style={{ left: `${(mark.index / columnCount) * 100}%` }} className="mono absolute top-0 whitespace-nowrap">
                {mark.label}
              </span>
            ))}
          </div>
          <div
            ref={plot}
            data-heat-rows
            style={{ height, ["--capture-rows" as string]: captureRows, ["--rows" as string]: rowCount, ["--rh" as string]: `${rowHeight}px` }}
            role="group"
            aria-label={label}
            tabIndex={0}
            className="focus-ring relative touch-pan-x rounded-[2px]"
            onPointerMove={onPointerMove}
            onPointerDown={onPointerMove}
            onPointerLeave={(event) => event.pointerType === "mouse" && showAt(null)}
            onKeyDown={onKeyDown}
            onBlur={() => showAt(null)}
          >
            <canvas ref={canvas} aria-hidden style={{ width, height }} className="block" />
            {Array.from({ length: rowCount }, (_, row) =>
              isEmptyRow?.(row) ? (
                <span key={row} aria-hidden style={{ top: row * rowHeight, height: rowHeight }} className="pointer-events-none absolute inset-x-0 flex items-center pl-2 text-[12px] leading-4 text-text-tertiary">
                  No data
                </span>
              ) : null
            )}
            {cursor && (
              <div
                ref={cursorBox}
                aria-hidden
                style={{ left: Math.max(0, Math.round(cursor.column * pitch) - 1), top: cursor.row * rowHeight, width: Math.max(5, Math.ceil(pitch) + 2), height: rowHeight }}
                className="pointer-events-none absolute rounded-[1px] ring-1 ring-text-primary"
                data-capture-hide
              />
            )}
          </div>
          <span aria-live="polite" className="sr-only">
            {spoken}
          </span>
        </div>
      </div>
      <RowTipCard anchor={anchor}>{cursor && anchor ? tip(cursor.row, cursor.column) : null}</RowTipCard>
    </div>
  );
}
