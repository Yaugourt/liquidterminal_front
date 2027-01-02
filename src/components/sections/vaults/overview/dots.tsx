"use client";

import { useMemo } from "react";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { VaultResult } from "@/services/vaults";
import { LeaderText } from "../shared/bits";
import { DotField, DotMark } from "../shared/DotField";
import { countText, plural, returnText, shareText, signedUsdText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import { fallAxis, flowAxis, paidOff, returnAxis, sideOf, type Fallen, type FlowRead, type Returned, type RiskRead } from "./results";

/** The figures of one vault, for the tip of both drawings. */
export function VaultTip({ row }: { row: VaultResult }) {
  return (
    <>
      <TipTitle>
        <LeaderText>{row.name}</LeaderText>
      </TipTitle>
      <TipLine>
        <TipFigure label="Return" value={returnText(row.return)} />
        {row.deepestFall !== null && <TipFigure label="Deepest fall" value={returnText(row.deepestFall)} />}
      </TipLine>
      <TipLine>
        <TipFigure label="Gain" value={signedUsdText(row.gainUsd)} />
        <TipFigure label="Net flow" value={signedUsdText(row.netFlowUsd)} />
        <TipFigure label="Value" value={usdText(row.valueUsd)} />
      </TipLine>
    </>
  );
}

const inkOf = (row: Fallen) => (row.return < 0 ? "loss" : paidOff(row) ? "blue" : "grey");

/** Return against the deepest fall. On the dashed line a vault gained as much as it had fallen on the way. */
export function RiskDots({ risk, height }: { risk: RiskRead; height: number }) {
  const byId = useMemo(() => new Map(risk.rows.map((row) => [row.address, row])), [risk]);
  const dots = useMemo(() => risk.rows.map((row) => ({ id: row.address, x: row.deepestFall, y: row.return, ink: inkOf(row) }) as const), [risk]);
  const [x, y] = useMemo(() => [fallAxis(risk.fallReach), returnAxis(risk.returnReach)], [risk]);
  const end = Math.min(risk.fallReach, risk.returnReach);
  return (
    <DotField
      dots={dots}
      x={x}
      y={y}
      guide={{ from: [0, 0], to: [-end, end], name: "Gain = fall" }}
      height={height}
      label={`Return over 30 days against the deepest fall on the way, ${plural(risk.rows.length, "vault")}. Left and right arrows read them one by one`}
      tip={(id) => {
        const row = byId.get(id);
        return row ? <VaultTip row={row} /> : null;
      }}
      describe={(id) => {
        const row = byId.get(id);
        return row ? `${row.name}: return ${returnText(row.return)}, deepest fall ${returnText(row.deepestFall)}` : "";
      }}
    />
  );
}

export function RiskKeys({ risk, hours }: { risk: RiskRead; hours: number | null }) {
  return (
    <>
      <DotMark ink="blue">Gained more than it fell</DotMark>
      <DotMark ink="grey">Gained, but less than it fell</DotMark>
      <DotMark ink="loss">Lost money</DotMark>
      {risk.outside > 0 && <DotMark open>{`${plural(risk.outside, "vault")} past the scale, held at the edge`}</DotMark>}
      {hours !== null && <Key>{`One point about every ${countText(Math.round(hours))} hours: a fall between two points is not seen`}</Key>}
      <Key>Only vaults worth $100K or more now: one that fell under it is not here</Key>
      {risk.noReturn > 0 && <Key>{`${plural(risk.noReturn, "vault")} without a return, not drawn`}</Key>}
      {risk.noFall > 0 && <Key>{`${plural(risk.noFall, "vault")} whose fall is not read yet, not drawn`}</Key>}
    </>
  );
}

const CORNERS = { topLeft: "Lost money,|deposits came in", topRight: "Gained,|deposits came in", bottomLeft: "Lost money,|money left", bottomRight: "Gained,|money left" };
const flowInk = (row: Returned) => ({ with: "blue", against: "amber", none: "grey" } as const)[sideOf(row)];

/** Net flow against the return: if deposits followed results, the dots would climb from the bottom left to the top right. */
export function FlowDots({ flow, height }: { flow: FlowRead; height: number }) {
  const byId = useMemo(() => new Map(flow.rows.map((row) => [row.address, row])), [flow]);
  const dots = useMemo(() => flow.rows.map((row) => ({ id: row.address, x: row.return, y: row.netFlowUsd, ink: flowInk(row) }) as const), [flow]);
  const [x, y] = useMemo(() => [returnAxis(flow.returnReach), flowAxis(flow.rows)], [flow]);
  return (
    <DotField
      dots={dots}
      x={x}
      y={y}
      corners={CORNERS}
      height={height}
      label={`Net flow against the return over 30 days, ${plural(flow.rows.length, "vault")}. Left and right arrows read them one by one`}
      tip={(id) => {
        const row = byId.get(id);
        return row ? <VaultTip row={row} /> : null;
      }}
      describe={(id) => {
        const row = byId.get(id);
        return row ? `${row.name}: return ${returnText(row.return)}, net flow ${signedUsdText(row.netFlowUsd)}` : "";
      }}
    />
  );
}

export function FlowKeys({ flow }: { flow: FlowRead }) {
  return (
    <>
      <DotMark ink="blue">Money moved with the result</DotMark>
      <DotMark ink="amber">Against it</DotMark>
      {flow.rows.some((row) => sideOf(row) === "none") && <DotMark ink="grey">No deposit or withdrawal, or no gain</DotMark>}
      {flow.outside > 0 && <DotMark open>{`${plural(flow.outside, "vault")} past the scale, held at the edge`}</DotMark>}
      <Key>Net flow: deposits minus withdrawals, those of the leader too</Key>
      <Key>Only vaults worth $100K or more now</Key>
      {flow.noReturn > 0 && <Key>{`${plural(flow.noReturn, "vault")} without a return, counted but not drawn`}</Key>}
    </>
  );
}

export const flowTitle = (flow: FlowRead) => `Over 30 days money moved with the result in ${countText(flow.withResult)} of the ${plural(flow.moved, "vault")} where it moved: ${countText(flow.gainedOut)} vaults that gained saw money leave, and ${countText(flow.lostIn)} that lost took deposits in.`;
export const riskTitle = (risk: RiskRead) => `Over 30 days ${countText(risk.paid)} of the ${plural(risk.rows.length, "vault")} drawn gained more than their deepest fall on the way.`;
export const paidShare = (risk: RiskRead) => shareText(risk.paid / risk.rows.length);
