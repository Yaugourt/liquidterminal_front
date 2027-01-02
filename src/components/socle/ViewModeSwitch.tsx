"use client";

import { cn } from "@/lib/utils";
import { setViewMode, useViewMode } from "./ViewMode";
import type { ViewMode } from "./view-mode";

const SEGMENTS: ReadonlyArray<{ mode: ViewMode; label: string }> = [
  { mode: "screen", label: "Screen" },
  { mode: "report", label: "Report" },
];

interface ViewModeSwitchProps {
  /**
   * Where the switch sits. `top-bar` is the desktop place, in the top bar;
   * `band` is the phone place, under the title of the header band. Each is
   * hidden where the other one shows, so a page has one visible switch.
   */
  placement: "top-bar" | "band";
  className?: string;
}

/**
 * The Screen / Report switch: two buttons in a group named "View", the active
 * one pressed. It writes `?view=report` to the address bar (see `ViewMode`).
 * Render it only on a page that has a Report.
 */
export function ViewModeSwitch({ placement, className }: ViewModeSwitchProps) {
  const mode = useViewMode();
  return (
    <div
      role="group"
      aria-label="View"
      className={cn(
        "inline-flex rounded-panel bg-surface-2 p-0.5",
        placement === "top-bar" ? "max-[760px]:hidden" : "min-[761px]:hidden",
        className
      )}
    >
      {SEGMENTS.map(({ mode: segment, label }) => (
        <button
          key={segment}
          type="button"
          aria-pressed={mode === segment}
          onClick={() => setViewMode(segment)}
          className={cn(
            "focus-ring rounded-[2px] px-3.5 text-sm font-medium transition-colors",
            placement === "top-bar" ? "h-8" : "h-9",
            mode === segment ? "bg-surface-3 font-semibold text-text-primary" : "text-text-secondary hover:text-text-primary"
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
