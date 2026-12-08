"use client";

import { useMemo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatCount, formatPct, formatRatio, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { OiRibbon, PerpsOi } from "@/services/perps";
import { changeCell } from "../../shared/cells";
import { marketText } from "../../shared/labels";
import { capCounts, concentrationFigures, ribbonFigures } from "../model";
import { useOiPanel, type OiRead } from "../useOiPanel";

const pick = (answer: PerpsOi) => answer.ribbon;
const isEmpty = (data: OiRibbon) => data.all.oiUsd === null;

const share = (value: number | null) => formatShare(value, 1);

/**
 * The headline of the tab: the open interest of every market (native and HIP-3), how far it moved, how it is
 * spread over the largest markets, how many times it trades in a day and how many markets sit at their cap.
 * The change is over the markets the hourly table has history for and says how many that is, never "the
 * market's change". A cell whose block was not read is left out and the panel says it is partial.
 */
export function RibbonPanel({ read }: { read: OiRead }) {
  const state = useOiPanel(read, pick, { isEmpty });
  const answer = read.data;
  const block = answer?.ribbon.data ?? null;
  const figures = useMemo(() => (block ? ribbonFigures(block) : null), [block]);
  const concentration = useMemo(() => (answer?.concentration.data ? concentrationFigures(answer.concentration.data) : null), [answer]);
  const caps = useMemo(() => (answer?.atCap.data ? capCounts(answer.atCap.data) : null), [answer]);
  const missing = answer !== null && (answer.concentration.data === null || answer.atCap.data === null);
  const status = state.status === "ready" && missing ? "partial" : state.status;

  const all = figures?.all ?? null;
  const change = figures?.change ?? null;
  const largest = concentration?.largest ?? null;
  const next = concentration?.next ?? null;
  const ten = concentration?.ten ?? null;
  // A cell is drawn only with its figures: the ribbon counts the ones that are.
  const cells = [all, change, largest, ten, all, caps].filter((cell) => cell !== null).length;

  return (
    <Panel
      id="perps-oi-ribbon"
      title="Open interest"
      suffix="at the mark price"
      flush
      skeleton="kpis"
      emptyLabel="No market has an open interest"
      capture={{ filename: "open-interest" }}
      legend={
        <>
          <Legend items={[{ label: "Native and HIP-3" }]} />
          {figures && figures.skipped > 0 && <Legend items={[{ label: `${formatCount(figures.skipped)} ${figures.skipped === 1 ? "market" : "markets"} without an open interest left out` }]} />}
          {change && change.of !== null && <Legend items={[{ label: `Change: ${formatCount(change.markets)} of ${formatCount(change.of)} markets that have a history` }]} />}
        </>
      }
      {...state}
      status={status}
    >
      {all && (
        <Ribbon count={cells}>
          <RibbonCell
            label="Open interest"
            value={formatUsdFigure(all.oiUsd)}
            split={figures?.native?.oiUsd != null && figures.hip3?.oiUsd != null ? [{ value: figures.native.oiUsd, tone: "native" }, { value: figures.hip3.oiUsd, tone: "hip3" }] : undefined}
            lines={[
              ...(figures?.native ? [{ label: "Native", value: formatUsdFigure(figures.native.oiUsd), share: share(figures.native.share) }] : []),
              ...(figures?.hip3 ? [{ label: "HIP-3", value: formatUsdFigure(figures.hip3.oiUsd), share: share(figures.hip3.share) }] : []),
            ]}
          />
          {change && (
            <RibbonCell
              label="Change 24h"
              value={changeCell(change.day)}
              lines={[
                { label: "7 days", value: change.week === null ? "" : formatPct(change.week, { signed: true, decimals: 2 }) },
                // Short enough for a half-width cell on a phone; the legend under the ribbon says "40 of 365 markets that have a history" in full.
                { label: "Markets", value: change.of === null ? formatCount(change.markets) : `${formatCount(change.markets)} of ${formatCount(change.of)}` },
              ]}
            />
          )}
          {largest && (
            <RibbonCell
              label="Largest market"
              value={share(largest.share)}
              lines={[
                { label: marketText(largest.id), value: formatUsdFigure(largest.oiUsd) },
                ...(next ? [{ label: `Next, ${marketText(next.id)}`, value: formatUsdFigure(next.oiUsd) }] : []),
              ]}
            />
          )}
          {ten && (
            <RibbonCell
              label="Ten largest"
              value={share(ten.share)}
              split={[{ value: ten.native, tone: "native" }, { value: ten.hip3, tone: "hip3" }]}
              lines={[
                { label: "Native", value: `${formatCount(ten.native)} markets` },
                { label: "HIP-3", value: `${formatCount(ten.hip3)} markets` },
              ]}
            />
          )}
          <RibbonCell
            label="Volume / open interest"
            value={formatRatio(all.volumeOverOi)}
            lines={[
              ...(figures?.native ? [{ label: "Native", value: formatRatio(figures.native.volumeOverOi) }] : []),
              ...(figures?.hip3 ? [{ label: "HIP-3", value: formatRatio(figures.hip3.volumeOverOi) }] : []),
            ]}
          />
          {caps && (
            <RibbonCell
              label="At open interest cap"
              value={`${caps.complete ? "" : "≥ "}${formatCount(caps.total)}`}
              lines={[
                { label: "Native", value: formatCount(caps.native) },
                { label: "HIP-3 above half", value: formatCount(caps.aboveHalf) },
              ]}
            />
          )}
        </Ribbon>
      )}
    </Panel>
  );
}
