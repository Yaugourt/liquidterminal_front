"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { SectionTab } from "@/lib/sidebar-config";
import { cn } from "@/lib/utils";
import { withPanelView } from "./panel-view";
import { useAddressPanelView } from "./PanelView";

interface SectionTabsProps {
  /** Accessible name of the navigation, e.g. "Perpetuals pages". */
  label: string;
  tabs: readonly SectionTab[];
  /** The tab that is the current page; exactly one carries `aria-current`. */
  activeHref?: string;
  /** Live count after a tab's label, by tab href. */
  counts?: Readonly<Record<string, string>>;
  /** Padding of the strip on a phone, where it scrolls edge to edge. */
  className?: string;
}

const TAB_CLASS = "relative flex h-full shrink-0 items-center gap-1.5 whitespace-nowrap text-[14px] font-medium";

/**
 * The tab bar of a section: one link per page (they are pages, not an ARIA
 * tablist), the current one in 600 weight with a 2 px brand underline, the
 * ones not built yet as disabled text. On a phone the strip scrolls sideways
 * inside itself, without a scrollbar, and opens on the current tab.
 */
export function SectionTabs({ label, tabs, activeHref, counts, className }: SectionTabsProps) {
  // Charts or Tables holds from one page of the section to the next.
  const show = useAddressPanelView();
  const stripRef = useRef<HTMLElement>(null);
  const activeRef = useRef<HTMLAnchorElement>(null);

  // Centre the current tab by moving the strip itself: scrollIntoView can
  // scroll the whole page sideways.
  useEffect(() => {
    const strip = stripRef.current;
    const active = activeRef.current;
    if (!strip || !active) return;
    strip.scrollLeft = active.offsetLeft - strip.clientWidth / 2 + active.clientWidth / 2;
  }, [activeHref]);

  return (
    <nav
      ref={stripRef}
      aria-label={label}
      // Focused tabs stop short of the fade at the right edge.
      className={cn("scrollbar-hide relative flex h-11 min-w-0 gap-6 overflow-x-auto scroll-px-10", className)}
    >
      {tabs.map((tab) => {
        if (tab.off) {
          return (
            <span key={tab.href} aria-disabled="true" className={cn(TAB_CLASS, "cursor-default text-[color:var(--text-disabled)]")}>
              {tab.label}
            </span>
          );
        }
        const active = tab.href === activeHref;
        const count = counts?.[tab.href];
        return (
          <Link
            key={tab.href}
            href={withPanelView(tab.href, show)}
            ref={active ? activeRef : undefined}
            aria-current={active ? "page" : undefined}
            // The outline sits inside the strip: the strip clips anything drawn outside it.
            className={cn(
              TAB_CLASS,
              "focus-ring focus-visible:[outline-offset:-2px]",
              active ? "font-semibold text-text-primary" : "text-text-secondary hover:text-text-primary"
            )}
          >
            {tab.label}
            {count ? <span className={cn("mono text-[12px]", active ? "text-brand" : "text-text-tertiary")}>{count}</span> : null}
            {active && <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-brand" />}
          </Link>
        );
      })}
    </nav>
  );
}
