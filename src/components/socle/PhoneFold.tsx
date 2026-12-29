"use client";

import { useId, useState, type ReactNode } from "react";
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

/**
 * A panel on a phone: collapsed on its header (the title, one line that sums it up, a chevron), open on a tap. The
 * panel inside is mounted at the first opening, so a panel that owns a read asks for nothing until then. Closed again, it
 * is put away, not unmounted (`KeptMounted`): it asks for nothing, and its sort, search and period are there when it reopens.
 * Above 760 px the panel is shown as it is. The panel's own title is hidden while it sits in its fold (the fold's
 * header is the title); its tools stay at the right of its head.
 * In Charts and in Tables it starts open: a reader who asked for the charts wants to see them.
 */
export function PhoneFold({ title, summary, children }: { title: string; summary: ReactNode; children: ReactNode }) {
  const phone = useIsPhone();
  const asked = usePanelView() !== "both";
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? asked;
  const bodyId = useId();
  if (!phone) return <>{children}</>;
  return (
    <div className="rounded-panel bg-surface">
      <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={() => setChoice(!open)} className="focus-ring flex min-h-[56px] w-full items-center gap-3 rounded-panel px-4 py-2.5 text-left">
        <span className="min-w-0 flex-1">
          <b className="block text-[15px] font-semibold leading-5">{title}</b>
          <span className="block truncate text-[12px] leading-4 text-text-secondary">{summary}</span>
        </span>
        <ChevronDown aria-hidden size={18} className={cn("shrink-0 text-text-secondary transition-transform", open && "rotate-180")} />
      </button>
      <div id={bodyId} hidden={!open} className="[&>section]:bg-transparent [&>section>header>h2]:sr-only [&>section>header]:justify-end [&>section>header]:pt-0">
        <KeptMounted shown={open}>{children}</KeptMounted>
      </div>
    </div>
  );
}
