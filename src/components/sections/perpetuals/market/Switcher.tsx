"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { MarketName } from "@/components/socle/DexTag";
import { SocleDialog, dialogStyle } from "@/components/socle/SocleDialog";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { usePerpsMarkets, type MarketsResponse } from "@/services/perps";
import { marketText } from "../shared/labels";
import { marketPath } from "./model";

/** Results listed at once: the list is as long as the visitor's patience, and the search narrows it. */
const RESULTS = 12;

/** The markets of the section that match what was typed, the most traded first (a name, a DEX or `dex:name`). */
function matches(answer: MarketsResponse, query: string, current: string) {
  const needle = query.trim().toLowerCase();
  return answer.rows
    .filter((row) => row.id.toLowerCase() !== current.toLowerCase())
    .filter((row) => needle === "" || row.id.toLowerCase().includes(needle) || marketText(row.id).toLowerCase().includes(needle))
    .sort((a, b) => (b.volume24hUsd ?? -1) - (a.volume24hUsd ?? -1))
    .slice(0, RESULTS);
}

/**
 * Moves to another market of the section. The market list (one read, shared with the Markets tab) is asked only when
 * the window opens, so a visit that never switches never reads it. Each result is a real link to its market page.
 */
export function Switcher({ current }: { current: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="focus-ring inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary hover:bg-surface-2 max-[760px]:h-11 max-[760px]:px-3"
      >
        Switch market
      </button>
      <SocleDialog open={open} onOpenChange={setOpen} title="Switch market" description="Search the perpetual markets and open the page of one" returnFocusTo={button}>
        {open && <SwitcherList current={current} onPick={() => setOpen(false)} />}
      </SocleDialog>
    </>
  );
}

function SwitcherList({ current, onPick }: { current: string; onPick: () => void }) {
  const [query, setQuery] = useState("");
  const { data, isLoading, error, refetch } = usePerpsMarkets();
  const found = useMemo(() => (data ? matches(data, query, current) : []), [data, query, current]);
  return (
    <div className={`${dialogStyle.side} pb-5`}>
      {/* The dialog focuses this wrapper when it opens; the search field inside takes the focus on from it. */}
      <div data-autofocus tabIndex={-1} onFocus={(event) => event.target === event.currentTarget && event.currentTarget.querySelector("input")?.focus()} className="outline-none">
        <PanelSearch value={query} onChange={setQuery} placeholder="Search market" className="w-full [&>input]:w-full" />
      </div>
      {!data && isLoading && <p className="py-4 text-[13px] text-text-secondary">Reading the markets</p>}
      {!data && !isLoading && error && (
        <p className="flex items-center gap-3 py-4 text-[13px] text-text-secondary">
          The market list could not be read.
          <button type="button" onClick={refetch} className="focus-ring h-7 rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary max-[760px]:h-11">
            Retry
          </button>
        </p>
      )}
      {data && found.length === 0 && <p className="py-4 text-[13px] text-text-secondary">No market matches.</p>}
      {found.length > 0 && (
        <ul className="mt-2" aria-label="Markets">
          {found.map((row) => (
            <li key={row.id}>
              <Link href={marketPath(row.id)} onClick={onPick} className="focus-ring flex h-11 items-center gap-3 rounded-control px-2 text-[14px] hover:bg-surface-2">
                <MarketName id={row.id} />
                <span className="mono ml-auto text-[13px] text-text-secondary">{formatUsdFigure(row.volume24hUsd)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
