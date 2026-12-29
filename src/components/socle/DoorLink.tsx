"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { withPanelView } from "./panel-view";
import { ArrowIcon } from "./panel-icons";
import { useAddressPanelView } from "./PanelView";

/** Where a door leads: the exact name of the detail tab, and its address. */
export interface DoorTarget {
  /** The exact name of the target tab ("Markets", "Order flow"), or of another section ("HIP-3"). Never "See more". */
  label: string;
  href: string;
  /**
   * The target tab is decided but not built: the door is drawn as quiet disabled text (no link,
   * no arrow), like an unbuilt tab of the tab bar.
   */
  off?: boolean;
}

/**
 * The door of a panel: its way to the detail tab. It sits last in the legend
 * row, right aligned, named after the tab it opens, with an arrow that moves
 * 2 px on hover. It is not drawn in a Capture. Inside its section it keeps the
 * choice of Charts or Tables, as the tabs do.
 */
export function DoorLink({ label, href, off, className }: DoorTarget & { className?: string }) {
  const section = usePathname().split("/")[1];
  const show = useAddressPanelView();
  if (off) {
    return (
      <span data-capture-hide aria-disabled="true" className={cn("inline-flex items-center whitespace-nowrap text-[12px] font-medium leading-4 text-[color:var(--text-disabled)]", className)}>
        {label}
      </span>
    );
  }
  return (
    <Link
      href={href.split(/[/?#]/)[1] === section ? withPanelView(href, show) : href}
      data-capture-hide
      className={cn(
        "focus-ring group inline-flex items-center gap-1 whitespace-nowrap rounded-[2px] text-[12px] font-medium leading-4 text-text-primary transition-colors hover:text-brand",
        className
      )}
    >
      {label}
      <ArrowIcon className="text-text-secondary transition-transform duration-[120ms] group-hover:translate-x-0.5 group-hover:text-brand" />
    </Link>
  );
}
