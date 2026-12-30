"use client";

import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { useIsPhone } from "@/components/socle/PhoneFold";
import type { UserCohorts } from "@/services/vaults";
import { Fig, Figs, ReadNotes, Val } from "../shared/bits";
import { countText, shareText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";
import { CohortBars } from "./CohortBars";
import { cohortTotals, FEW_VAULTS, quarterText, shareOf } from "./cohorts";

const NO_BASE = "No vault to count";
/** "$1K": the floor is round, so its decimal says nothing. */
export const floorText = (usd: number) => usdText(usd).replace(/\.0+(?=[KM])/, "");

/** The quarter of the reading has not ended: its vaults are the ones opened so far. */
export const isRunning = (d: UserCohorts, readAt: number | null) => {
  const last = d.quarters[d.quarters.length - 1];
  if (!last || readAt === null) return false;
  const from = new Date(last.from);
  return readAt < Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 3, 1);
};

/**
 * What became of the user vaults opened each quarter: closed, open with next to nothing in them, or open with
 * something. The only panel of the page that counts closed vaults. The list has no closing date, so it never says how long
 * a vault lived, and a recent quarter had less time to close: both are said on the panel.
 */
export function CohortsPanel({ block, state }: PanelOf<UserCohorts>) {
  const d = block?.data ?? null;
  const at = block?.readAt ?? null;
  const all = d ? cohortTotals(d.quarters) : null;
  const floor = d ? floorText(d.floorUsd) : "";
  const first = d?.quarters[0];
  const phone = useIsPhone();
  const bars = (height: number) => d && <CohortBars rows={d.quarters} floor={floor} running={isRunning(d, at)} height={height} />;
  return (
    <Panel
      id="user-vaults-cohorts"
      title="What became of the vaults"
      suffix="by opening quarter"
      {...state}
      status={state.status === "ready" && d && d.quarters.length === 0 ? "empty" : state.status}
      emptyLabel="No vault in the list"
      skeleton="block"
      reserveHeight={300}
      capture={{ filename: "user-vaults-by-opening-quarter", claim: all && all.opened > 0 ? `Of the ${countText(all.opened)} user vaults ever opened, ${countText(all.closed)} are closed and ${countText(all.openLarge)} are open with ${floor} or more.` : undefined }}
      figures={
        all && (
          <Figs>
            <Fig lead label="Vaults opened" value={countText(all.opened)} sub={first ? `since ${quarterText(first.from)}` : undefined} />
            <Fig label="Closed" value={<Val text={shareText(shareOf(all.closed, all.opened))} reason={NO_BASE} />} sub={countText(all.closed)} />
            <Fig label={`Open, under ${floor}`} value={<Val text={shareText(shareOf(all.openSmall, all.opened))} reason={NO_BASE} />} sub={countText(all.openSmall)} />
            <Fig label={`Open, ${floor} or more`} value={<Val text={shareText(shareOf(all.openLarge, all.opened))} reason={NO_BASE} />} sub={countText(all.openLarge)} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key ink="dim">Closed</Key>
            <Key ink="indigo">{`Open, under ${floor}`}</Key>
            <Key ink="blue">{`Open, ${floor} or more`}</Key>
            <Key>State and value at the reading. Recent quarters had less time to close; the list gives no closing date</Key>
            <Key>{`Lighter: fewer than ${FEW_VAULTS} vaults opened${isRunning(d, at) ? `. ${quarterText(d.quarters[d.quarters.length - 1].from)} is still running` : ""}`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {/* On a phone the quarters are rows, at their own height. */}
      {d && d.quarters.length > 0 && (phone ? bars(300) : <ChartFill height={300}>{bars}</ChartFill>)}
    </Panel>
  );
}
