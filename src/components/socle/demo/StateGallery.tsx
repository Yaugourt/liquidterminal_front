"use client";

import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { AlertBell } from "../AlertBell";
import { Figure, Figures } from "../Figure";
import { Legend } from "../Legend";
import { Panel } from "../Panel";
import { PanelRow } from "../PanelRow";
import type { PanelStatus } from "../panel-state";
import { RankBar } from "../RankBar";
import { DEMO_CATEGORIES, DEMO_READ_AT, DEMO_SOURCE } from "./panel-demo-data";

const STATES: ReadonlyArray<{ status: PanelStatus; label: string }> = [
  { status: "ready", label: "Ready" },
  { status: "loading", label: "Loading" },
  { status: "empty", label: "Empty" },
  { status: "error", label: "Error" },
  { status: "stale", label: "Stale" },
  { status: "partial", label: "Partial" },
];

/** The body every state of the gallery shares, so their heights can be compared. */
function GalleryBody() {
  return (
    <RankBar
      caption="Volume by category"
      head={["Category", "", "Volume"]}
      rowHeight={28}
      rows={DEMO_CATEGORIES.slice(0, 5).map((c) => ({
        id: c.name,
        label: c.name,
        segments: [{ value: c.volume, tone: c.tone }],
        value: formatUsdFigure(c.volume),
      }))}
    />
  );
}

/**
 * Every state of a panel with the same content. The panels sit top aligned
 * (not stretched), so that their heights are their own: a loading panel and a
 * ready one are the same height, which is the no-layout-shift rule.
 */
export function StateGallery() {
  return (
    <div className="flex flex-col gap-[var(--page-gut)]">
      <PanelRow variant="thirds" className="items-start">
        {STATES.map(({ status, label }) => (
          <Panel
            key={status}
            id={`demo-state-${status}`}
            title={label}
            suffix="24h"
            source={DEMO_SOURCE}
            readAt={DEMO_READ_AT}
            status={status}
            onRetry={() => undefined}
            bell={<AlertBell preset={{ type: "funding", label: "Alert on extreme funding on any market" }} />}
            figures={
              <Figures>
                <Figure label="Outside crypto" value="$6.30B" sub="33% of volume" />
                <Figure label="Largest" value="Stocks" sub="$4.01B" size="sm" word />
              </Figures>
            }
            legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }]} />}
            door={{ label: "Markets", href: "/socle" }}
            emptyLabel="Nothing in this period"
          >
            <GalleryBody />
          </Panel>
        ))}
      </PanelRow>
    </div>
  );
}
