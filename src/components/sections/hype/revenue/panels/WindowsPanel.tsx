"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, RevenueWindows } from "@/services/hype";
import { PartsStrip, ReadNotes, sectionDoor, Tile, Tiles } from "../../shared/bits";
import { dayText, dayYearText, shareText, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";

export function WindowsPanel({ block, state }: { block: HypeBlock<RevenueWindows> | null; state: HypePanelProps }) {
  const d = block?.data;
  const label = (key: string, from: string, to: string) => (key === "lastFullDay" ? `Last full day, ${dayText(to)}` : key === "7d" ? "Last 7 days" : key === "30d" ? "Last 30 days" : key === "52w" ? "Last 52 weeks" : `Since ${dayYearText(from)}`);
  return (
    <Panel id="revenue-glance" title="Protocol income at a glance" suffix={d ? `to ${dayText(d.lastDay)}` : undefined} flush {...state} capture={{ filename: "hype-protocol-income" }} legend={<><Key ink="blue">Measured</Key><Key ink="blue" fill="estimated">Estimated</Key><Key>What the protocol takes in, not what holders receive</Key><ReadNotes block={block} income /></>} door={sectionDoor("perpetuals")} skeleton="kpis" skeletonSize={5} reserveHeight={180}>
      {d && (
        <Tiles columns={5}>
          {d.windows.map((w) => (
            <Tile
              key={w.key}
              label={label(w.key, w.from, w.to)}
              value={usdText(w.totalUsd)}
              bar={<PartsStrip parts={[{ value: w.measuredUsd, ink: "blue" }, { value: w.estimatedUsd, ink: "blue", estimated: true }]} />}
              lines={[
                { label: "Measured", value: usdText(w.measuredUsd), share: w.totalUsd > 0 ? shareText(w.measuredUsd / w.totalUsd) : "" },
                { label: "Estimated", value: usdText(w.estimatedUsd), share: w.totalUsd > 0 ? shareText(w.estimatedUsd / w.totalUsd) : "" },
              ]}
            />
          ))}
        </Tiles>
      )}
    </Panel>
  );
}
