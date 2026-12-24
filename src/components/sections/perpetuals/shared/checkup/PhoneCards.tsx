"use client";

import { Fragment, useRef, useState, type ReactNode } from "react";
import { SocleDialog } from "@/components/socle/SocleDialog";
import { formatCount } from "@/lib/formatters/numberFormatting";

/** Cards a phone shows before "See all". */
export const PHONE_CARD_LIMIT = 10;

/** One value of a card: a small label over a mono figure (or, with `words`, a sentence that wraps). */
export function CardValue({ label, value, words = false }: { label: string; value: ReactNode; words?: boolean }) {
  return (
    <div className="min-w-0">
      <span className="block text-[12px] leading-4 text-text-secondary">{label}</span>
      <b className={words ? "block text-[14px] font-normal leading-5" : "mono block whitespace-nowrap text-[15px] font-medium leading-6"}>{value}</b>
    </div>
  );
}

/** A row as a card on a phone: a head line (the market, a time, a side) and up to three values side by side. */
export function PhoneCard({ head, values }: { head: ReactNode; values: readonly [ReactNode] | readonly [ReactNode, ReactNode] | readonly [ReactNode, ReactNode, ReactNode] }) {
  return (
    <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
      <div className="flex min-w-0 items-center gap-2 text-[14px] leading-5">{head}</div>
      <div style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }} className="mt-1.5 grid gap-x-3">
        {values}
      </div>
    </li>
  );
}

/**
 * The phone's version of a table: at most ten cards of three values, then "See all N", which opens the whole list in a
 * sheet. The panel stays short instead of printing every row of a 50 row table. To move into the kit.
 */
export function PhoneCards<T>({ rows, rowId, card, title, description }: { rows: readonly T[]; rowId: (row: T) => string; card: (row: T) => ReactNode; title: string; description: string }) {
  const [all, setAll] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = (shown: readonly T[]) => (
    <ul>
      {shown.map((row) => (
        <Fragment key={rowId(row)}>{card(row)}</Fragment>
      ))}
    </ul>
  );
  return (
    <div className="-mx-4">
      {list(rows.slice(0, PHONE_CARD_LIMIT))}
      {rows.length > PHONE_CARD_LIMIT && (
        <div className="flex items-center gap-3 border-t border-border-subtle px-4 pt-3 text-[12px] leading-4 text-text-secondary">
          <span aria-live="polite">{`Showing ${formatCount(PHONE_CARD_LIMIT)} of ${formatCount(rows.length)}`}</span>
          <button ref={button} type="button" aria-haspopup="dialog" onClick={() => setAll(true)} className="focus-ring ml-auto inline-flex h-11 items-center rounded-control border border-border-strong px-3 text-[13px] font-medium text-text-primary">
            {`See all ${formatCount(rows.length)}`}
          </button>
        </div>
      )}
      <SocleDialog open={all} onOpenChange={setAll} title={title} description={description} returnFocusTo={button}>
        <div className="pb-4">{list(rows)}</div>
      </SocleDialog>
    </div>
  );
}
