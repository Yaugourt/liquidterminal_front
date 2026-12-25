"use client";

import { useState } from "react";
import { PageSection } from "@/components/common";
import type { PanelStatus } from "../panel-state";
import { DemoGroup } from "./DemoGroup";
import { OverviewPanels } from "./OverviewPanels";
import { PieceGallery } from "./PieceGallery";
import { StateGallery } from "./StateGallery";

type DemoState = PanelStatus | "mixed";

const STATE_OPTIONS: ReadonlyArray<{ value: DemoState; label: string }> = [
  { value: "ready", label: "Ready" },
  { value: "loading", label: "Loading" },
  { value: "empty", label: "Empty" },
  { value: "error", label: "Error" },
  { value: "stale", label: "Stale" },
  { value: "partial", label: "Partial" },
  { value: "mixed", label: "One of each" },
];

/** What "One of each" gives to the panels of the overview, in turn. */
const MIXED_CYCLE: readonly PanelStatus[] = ["loading", "empty", "error", "stale", "partial", "ready", "ready"];

/**
 * Block 5 of the demo page: the data panel. The overview rows of the mockup
 * built with the socle pieces (their state can be switched), every state side
 * by side, and every piece on its own. The figures are demo data and say so in
 * each foot.
 */
export function PanelBlock() {
  const [state, setState] = useState<DemoState>("ready");
  const [retrying, setRetrying] = useState(false);

  // Retry shows the loading state for a moment, then the panels as they were.
  const statusOf = (index: number): PanelStatus => (retrying ? "loading" : state === "mixed" ? MIXED_CYCLE[index % MIXED_CYCLE.length] : state);
  const onRetry = () => {
    setRetrying(true);
    window.setTimeout(() => setRetrying(false), 900);
  };

  return (
    <PageSection title="Panel" className="space-y-8">
      <DemoGroup title="The Perpetuals overview rows, drawn with the pieces (demo data, nothing is read)">
        <label className="mb-3 flex items-center gap-3 text-[13px] text-text-secondary">
          State of the panels below
          <select
            value={state}
            onChange={(event) => setState(event.target.value as DemoState)}
            aria-label="State of the demo panels"
            className="focus-ring h-8 rounded-control border border-border-subtle bg-surface-2 px-2 text-[13px] text-text-primary"
          >
            {STATE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <OverviewPanels statusOf={statusOf} onRetry={onRetry} />
      </DemoGroup>
      <DemoGroup title="The six states, same content: a loading panel is as tall as a ready one">
        <StateGallery />
      </DemoGroup>
      <PieceGallery />
    </PageSection>
  );
}
