"use client";

import { PanelSegment } from "@/components/socle/PanelSegment";
import { PERIODS, SCOPES } from "./model";
import type { LiquidationsParams } from "./useLiquidationsParams";

/** The window and the perimeter of the whole page: one read each, kept in the address. */
export function LiquidationsControls({ params, onChange }: { params: LiquidationsParams; onChange: (change: Partial<LiquidationsParams>) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 max-[760px]:justify-start">
      <PanelSegment label="Period" options={PERIODS} value={params.period} onChange={(period) => onChange({ period })} />
      <PanelSegment label="Perimeter" options={SCOPES} value={params.scope} onChange={(scope) => onChange({ scope })} />
    </div>
  );
}
