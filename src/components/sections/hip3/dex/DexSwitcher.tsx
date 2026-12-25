"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { SocleDialog, dialogStyle } from "@/components/socle/SocleDialog";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { useHip3Dexs, type Hip3DexRow } from "@/services/hip3";
import { dexTitle } from "../dexs/model";
import { dexPath } from "./model";

/** The DEXs of the registry that match what was typed (a code or a name): the trading ones by volume first, then the halted ones, as the back lists them. */
function matches(rows: readonly Hip3DexRow[], query: string, current: string): Hip3DexRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => row.dex.toLowerCase() !== current.toLowerCase()).filter((row) => needle === "" || row.dex.toLowerCase().includes(needle) || (row.fullName ?? "").toLowerCase().includes(needle));
}

/**
 * Moves to another DEX of the registry. The list (one read, the DEXs tab's own) is asked only when the window opens, so a
 * visit that never switches never reads it. Each result is a real link to its page.
 */
export function DexSwitcher({ current }: { current: string }) {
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
        Switch DEX
      </button>
      <SocleDialog open={open} onOpenChange={setOpen} title="Switch DEX" description="Search the HIP-3 DEXs and open the page of one" returnFocusTo={button}>
        {open && <SwitcherList current={current} onPick={() => setOpen(false)} />}
      </SocleDialog>
    </>
  );
}

function SwitcherList({ current, onPick }: { current: string; onPick: () => void }) {
  const [query, setQuery] = useState("");
  const { data, isLoading, error, refetch } = useHip3Dexs();
  const rows = data?.registry.data?.rows ?? null;
  const found = useMemo(() => (rows ? matches(rows, query, current) : []), [rows, query, current]);
  return (
    <div className={`${dialogStyle.side} pb-5`}>
      {/* The dialog focuses this wrapper when it opens; the search field inside takes the focus on from it. */}
      <div data-autofocus tabIndex={-1} onFocus={(event) => event.target === event.currentTarget && event.currentTarget.querySelector("input")?.focus()} className="outline-none">
        <PanelSearch value={query} onChange={setQuery} placeholder="Search DEX" className="w-full [&>input]:w-full" />
      </div>
      {!rows && isLoading && <p className="py-4 text-[13px] text-text-secondary">Reading the DEXs</p>}
      {!rows && !isLoading && (error || data) && (
        <p className="flex items-center gap-3 py-4 text-[13px] text-text-secondary">
          The DEX list could not be read.
          <button type="button" onClick={refetch} className="focus-ring h-7 rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary max-[760px]:h-11">
            Retry
          </button>
        </p>
      )}
      {rows && found.length === 0 && <p className="py-4 text-[13px] text-text-secondary">No DEX matches.</p>}
      {found.length > 0 && (
        <ul className="mt-2" aria-label="DEXs">
          {found.map((row) => (
            <li key={row.dex}>
              <Link href={dexPath(row.dex)} onClick={onPick} className="focus-ring flex h-11 items-center gap-3 rounded-control px-2 text-[14px] hover:bg-surface-2">
                <span className="min-w-0 truncate" title={dexTitle(row)}>
                  <span className="mono">{row.dex}</span>
                  {row.fullName !== null && row.fullName !== row.dex && <span className="ml-2 text-[13px] text-text-secondary">{row.fullName}</span>}
                </span>
                <span className="mono ml-auto shrink-0 text-[13px] text-text-secondary">{row.status === "halted" ? "Halted" : formatUsdFigure(row.volumeUsd)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
