"use client";

import { cn } from "@/lib/utils";
import { PanelSelect } from "./PanelSelect";
import { setPanelView, useHasPanelViews, usePanelView } from "./PanelView";
import { parsePanelView, type PanelView } from "./panel-view";
import { useViewMode } from "./ViewMode";

const CHOICES: ReadonlyArray<{ value: PanelView; label: string; long: string }> = [
  { value: "both", label: "All", long: "All panels" },
  { value: "charts", label: "Charts", long: "Charts" },
  { value: "tables", label: "Tables", long: "Tables" },
];

/**
 * The choice between every panel, the charts only and the tables only, under the title of the section: three buttons, or
 * one drop-down on a phone, beside Screen / Report. Not drawn in Report, nor on a page that does not have the three views.
 */
export function PanelViewSwitch() {
  const view = usePanelView();
  const available = useHasPanelViews();
  const mode = useViewMode();
  if (!available || mode === "report") return null;

  return (
    <>
      <PanelSelect
        label="Panels to show"
        value={view}
        onChange={(value) => setPanelView(parsePanelView(value))}
        options={CHOICES.map(({ value, long }) => ({ value, label: long }))}
        className="text-[14px] font-medium min-[761px]:hidden"
      />
      <div role="group" aria-label="Panels to show" className="inline-flex shrink-0 rounded-panel bg-surface-2 p-0.5 max-[760px]:hidden">
        {CHOICES.map(({ value, label, long }) => (
          <button
            key={value}
            type="button"
            aria-label={long}
            aria-pressed={view === value}
            onClick={() => setPanelView(value)}
            className={cn(
              "focus-ring h-7 rounded-[2px] px-3 text-[13px] transition-colors",
              view === value ? "bg-surface-3 font-semibold text-text-primary" : "font-medium text-text-secondary hover:text-text-primary"
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
