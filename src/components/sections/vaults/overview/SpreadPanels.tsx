"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import type { VaultResult, VaultResults } from "@/services/vaults";
import { Fig, Figs, ReadNotes, USER_VAULTS_DOOR, Val } from "../shared/bits";
import { DotField, DotMark } from "../shared/DotField";
import { countText, plural, returnText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";
import { sidesOf, spreadOf, type Side, type Spread } from "../shared/spread";
import { VaultTip } from "./dots";
import { NOTHING } from "./labels";
import { returnAxis, valueAxis } from "./results";

const HEIGHT = 320;
/** Where "bigger" starts, for the two medians. */
export const BIG_USD = 1_000_000;
const roundUsd = (usd: number) => usdText(usd).replace(/\.0+(?=[KMB])/, "");
const inkOf = (value: number) => (value < 0 ? "loss" : value > 0 ? "blue" : "grey") as "loss" | "blue" | "grey";

/** The median of one side, with the number of vaults it stands on. */
export function SideFig({ label, side, lead }: { label: string; side: Side; lead?: boolean }) {
  return <Fig lead={lead} label={label} value={<Val text={returnText(side.median)} reason="Fewer than three vaults" />} sub={plural(side.vaults, "vault")} />;
}

/** What the dots of a return leave out and hold, for every drawing with one. */
export function SpreadKeys({ spread }: { spread: Spread<unknown> }) {
  return (
    <>
      <DotMark ink="blue">Ended higher</DotMark>
      <DotMark ink="loss">Ended lower</DotMark>
      {spread.outside > 0 && <DotMark open>{`${plural(spread.outside, "vault")} past the scale, held at the edge`}</DotMark>}
      {spread.noReturn > 0 && <Key>{`${plural(spread.noReturn, "vault")} without a return, not drawn`}</Key>}
    </>
  );
}

function useResults(results: VaultResults | null) {
  return useMemo(() => {
    const spread = results ? spreadOf<VaultResult>(results.rows) : null;
    return { spread, byId: new Map((spread?.rows ?? []).map((row) => [row.address, row])) };
  }, [results]);
}
const describe = (row: (VaultResult & { return: number }) | undefined) => (row ? `${row.name}: ${usdText(row.valueUsd)}, return ${returnText(row.return)}` : "");

/** Do bigger vaults do better: the value of each vault read against its return of 30 days, with the median of all of them as a line. */
export function SizeReturnPanel({ block, state }: PanelOf<VaultResults>) {
  const d = block?.data ?? null;
  const { spread, byId } = useResults(d);
  const sides = spread && sidesOf(spread.rows, (row) => row.valueUsd >= BIG_USD);
  const dots = useMemo(() => (spread?.rows ?? []).map((row) => ({ id: row.address, x: row.valueUsd, y: row.return, ink: inkOf(row.return) })), [spread]);
  const axes = useMemo(() => (spread ? { x: valueAxis(spread.rows.map((row) => row.valueUsd)), y: returnAxis(spread.reach) } : null), [spread]);
  const floor = d ? roundUsd(d.set.floorUsd) : "";
  return (
    <Panel
      id="vaults-size-return"
      title="Do bigger vaults do better?"
      suffix="30 days"
      {...state}
      status={d && !spread ? "empty" : state.status}
      emptyLabel={NOTHING.few}
      skeleton="block"
      reserveHeight={HEIGHT}
      figures={
        sides &&
        spread && (
          <Figs>
            <SideFig lead label={`Median return, ${roundUsd(BIG_USD)} or more`} side={sides.first} />
            <SideFig label={`Median return, ${floor} to ${roundUsd(BIG_USD)}`} side={sides.other} />
            <Fig label="Median of them all" value={returnText(spread.median)} sub="half did better, half worse" />
            <Fig label="Ended higher" value={`${countText(spread.up)} of ${countText(spread.rows.length)}`} sub={`${countText(spread.down)} ended lower`} />
          </Figs>
        )
      }
      legend={
        spread && (
          <>
            <SpreadKeys spread={spread} />
            <Key>{`Vaults worth ${floor} or more now. Return time weighted, deposits left out`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={USER_VAULTS_DOOR}
    >
      {spread && axes && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <DotField
              dots={dots}
              x={axes.x}
              y={axes.y}
              guide={{ from: [axes.x.from, spread.median], to: [axes.x.to, spread.median], name: `Median ${returnText(spread.median, true)}` }}
              height={height}
              label={`Return over 30 days against the value of the vault, ${plural(spread.rows.length, "vault")}. Left and right arrows read them one by one`}
              tip={(id) => {
                const row = byId.get(id);
                return row ? <VaultTip row={row} /> : null;
              }}
              describe={(id) => describe(byId.get(id))}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
