"use client";

import { createContext, useContext, useId, useLayoutEffect, useMemo, useState, type ReactNode, type RefObject } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { KeptMounted } from "./KeptMounted";
import { usePanelView } from "./PanelView";
import { useMinWidth } from "./useMinWidth";

/** Phones are 760 px and under, as everywhere in the kit. */
export const PHONE_MAX = 760;

/** True on a phone. The server and the first client render say desktop, then the real width takes over. */
export function useIsPhone(): boolean {
  return !useMinWidth(PHONE_MAX + 1);
}

/** Where a fold takes the tools of its panel: `body` holds the panel, `slot` sits in the fold's header. */
const FoldContext = createContext<{ body: HTMLElement | null; slot: HTMLElement | null } | null>(null);

// The server has no layout to wait for.
const useBrowserLayoutEffect = typeof window === "undefined" ? () => {} : useLayoutEffect;

/**
 * The place, in the header of the fold, for the tools (bell, Capture) of the panel `ref` points to; null outside a fold.
 * Only the first panel put straight in the fold has it: a panel further down keeps its own head, title and tools.
 */
export function useFoldSlot(ref: RefObject<HTMLElement | null>): HTMLElement | null {
  const fold = useContext(FoldContext);
  const [mine, setMine] = useState(false);
  useBrowserLayoutEffect(() => {
    setMine(fold?.body != null && fold.body.querySelector(":scope > section") === ref.current);
  }, [fold, ref]);
  return mine ? (fold?.slot ?? null) : null;
}

/**
 * A panel on a phone: collapsed on its header (the title, one line that sums it up, a chevron), open on a tap. The
 * panel inside is mounted at the first opening, so a panel that owns a read asks for nothing until then. Closed again, it
 * is put away, not unmounted (`KeptMounted`): it asks for nothing, and its sort, search and period are there when it reopens.
 * Above 760 px the panel is shown as it is. The panel's own title is hidden while it sits in its fold (the fold's
 * header is the title) and its tools sit in that header, before the chevron, so the head of the panel takes room only
 * for a control.
 * In Charts and in Tables it starts open: a reader who asked for the charts wants to see them.
 */
export function PhoneFold({ title, summary, children }: { title: string; summary: ReactNode; children: ReactNode }) {
  const phone = useIsPhone();
  const asked = usePanelView() !== "both";
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? asked;
  const bodyId = useId();
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const fold = useMemo(() => ({ body, slot }), [body, slot]);
  if (!phone) return <>{children}</>;
  return (
    <div className="rounded-panel bg-surface">
      {/* The button covers the whole header (its `after`); the chevron lets a tap through to it, the tools are laid over it. */}
      <div className="relative flex min-h-[56px] items-center rounded-panel">
        <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={() => setChoice(!open)} className="focus-ring min-w-0 flex-1 rounded-panel py-2.5 pl-4 pr-3 text-left after:absolute after:inset-0">
          <b className="block text-[15px] font-semibold leading-5">{title}</b>
          <span className="block truncate text-[12px] leading-4 text-text-secondary">{summary}</span>
        </button>
        <span ref={setSlot} data-fold-tools hidden={!open} className="relative z-[1] flex shrink-0 items-center [&[hidden]]:hidden" />
        <ChevronDown aria-hidden size={18} className={cn("pointer-events-none mr-4 shrink-0 text-text-secondary transition-transform", open && "rotate-180")} />
      </div>
      <div ref={setBody} id={bodyId} hidden={!open} className="[&>section]:bg-transparent [&>section>header>h2]:sr-only [&>section>header]:justify-end [&>section>header]:pt-0">
        <FoldContext.Provider value={fold}>
          <KeptMounted shown={open}>{children}</KeptMounted>
        </FoldContext.Provider>
      </div>
    </div>
  );
}
