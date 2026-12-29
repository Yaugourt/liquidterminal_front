"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import type { VaultResult, VaultResults } from "@/services/vaults";
import { Fig, Figs, ReadNotes, USER_VAULTS_DOOR, Val } from "../shared/bits";
import { DotField, DotMark } from "../shared/DotField";
import { DotStack } from "../shared/DotStack";
import { countText, plural, returnText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";
import { sidesOf, spreadOf, type Side, type Spread } from "../shared/spread";
import { VaultTip } from "./dots";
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

/** Do bigger vaults do better: the value of each vault read against its return of 30 days. */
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
      emptyLabel="Too few vaults read one by one"
      skeleton="block"
      reserveHeight={HEIGHT}
      figures={
        sides &&
        spread && (
          <Figs>
            <SideFig lead label={`Median return, ${roundUsd(BIG_USD)} or more`} side={sides.first} />
            <SideFig label={`Median return, ${floor} to ${roundUsd(BIG_USD)}`} side={sides.other} />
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

/** How the vaults did over 30 days, one dot each: the spread an average hides. */
export function MonthPanel({ block, state }: PanelOf<VaultResults>) {
  const d = block?.data ?? null;
  const { spread, byId } = useResults(d);
  const dots = useMemo(() => (spread?.rows ?? []).map((row) => ({ id: row.address, value: row.return, ink: inkOf(row.return) })), [spread]);
  const axis = useMemo(() => (spread ? returnAxis(spread.reach) : null), [spread]);
  return (
    <Panel
      id="vaults-month"
      title="How did the vaults do?"
      suffix="30 days"
      {...state}
      status={d && !spread ? "empty" : state.status}
      emptyLabel="Too few vaults read one by one"
      skeleton="block"
      reserveHeight={HEIGHT}
      figures={
        spread && (
          <Figs>
            <Fig lead label="Median vault" value={returnText(spread.median)} sub="half did better, half worse" />
            <Fig label="Ended higher" value={plural(spread.up, "vault")} sub={`of ${countText(spread.rows.length)}`} />
            <Fig label="Ended lower" value={plural(spread.down, "vault")} />
          </Figs>
        )
      }
      legend={
        spread && (
          <>
            <SpreadKeys spread={spread} />
            <Key>{`One dot per vault worth ${roundUsd(d?.set.floorUsd ?? 0)} or more now, whatever its size. Return time weighted, deposits left out`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={USER_VAULTS_DOOR}
    >
      {spread && axis && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <DotStack
              dots={dots}
              reach={spread.reach}
              ticks={axis.ticks}
              format={axis.format}
              name={axis.name}
              mark={{ value: spread.median, text: `Median ${returnText(spread.median, true)}` }}
              height={height}
              label={`Return of each vault over 30 days, ${plural(spread.rows.length, "vault")}. Left and right arrows read them one by one`}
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
