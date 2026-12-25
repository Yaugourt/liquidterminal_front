"use client";

import type { ReactNode } from "react";
import type { RealSupply, Reserve } from "@/services/stable";
import { Address, Tag, Val } from "./bits";
import { cn } from "@/lib/utils";
import { shareText, unitsText } from "./format";
import { INK, Swatch, type InkId } from "./ink";
import { reasonText } from "./labels";

/** A step of a supply: what it is, and where its bar starts and ends on the scale of its group (fractions). */
export interface WalkStep {
  id: string;
  label: string;
  sub?: ReactNode;
  ink: InkId;
  amount: ReactNode;
  share?: ReactNode;
  bar?: readonly [number, number];
  /** The figure the group ends on. */
  strong?: boolean;
}
export interface WalkGroup {
  id: string;
  title: string;
  note: string;
  steps: readonly WalkStep[];
}

export const PROOF_TEXT = (proof: RealSupply["proof"]): string => (proof.result === "matches" ? "matches" : proof.result === "matchesWithin" ? `within ${proof.withinUnits} ${proof.withinUnits === 1 ? "unit" : "units"}` : "differs");

/** The real supply of USDT0 or USDE: what is taken off the maximum, what is left, and the reading that confirms it. */
export function realSupplyWalk(supply: RealSupply, ink: InkId): WalkGroup[] {
  const { erc20 } = supply;
  const atSystem = erc20.supplyUnits > 0 ? (erc20.supplyUnits - erc20.freeUnits) / erc20.supplyUnits : 0;
  return [
    {
      id: "core",
      title: "On HyperCore",
      note: "maximum supply less what never circulated",
      steps: [
        { id: "max", label: "Declared maximum", ink: "dim", amount: <Val text={unitsText(supply.declaredMaximum)} reason={reasonText(supply.declaredMaximumReason)} />, sub: supply.declaredMaximum === null ? "no limit declared" : undefined },
        ...supply.takenOff.map((account) => ({
          id: account.address,
          label: account.role === "systemAddress" ? "Taken off: the system address" : "Taken off: a genesis holder",
          sub: <Address address={account.address} />,
          ink: "dim" as const,
          amount: <Val text="" reason={reasonText("STABLE_PLACEHOLDER_BALANCE")} />,
        })),
        { id: "real", label: "Real supply", ink, amount: unitsText(supply.units), strong: true },
        { id: "proof", label: "Balance of the system address on HyperEVM", sub: "the other reading of the same supply", ink, amount: unitsText(supply.proof.onHyperEvmUnits), share: <Tag>{PROOF_TEXT(supply.proof)}</Tag> },
      ],
    },
    {
      id: "evm",
      title: "On HyperEVM",
      note: "scale: ERC-20 total supply",
      steps: [
        { id: "erc20", label: "ERC-20 total supply", sub: <Address address={erc20.contract} />, ink: "grey", amount: unitsText(erc20.supplyUnits), bar: [0, 1], strong: true },
        { id: "system", label: "At the system address", sub: "the real supply on HyperCore", ink, amount: unitsText(supply.proof.onHyperEvmUnits), share: shareText(erc20.systemShareOfErc20), bar: [0, atSystem] },
        { id: "free", label: "Free on HyperEVM", sub: "not in the dollars counted", ink: "grey", amount: unitsText(erc20.freeUnits), share: shareText(erc20.freeShareOfErc20), bar: [atSystem, 1] },
      ],
    },
  ];
}

/** USDC: no supply to read on HyperCore, its reserve on HyperEVM instead. */
export function reserveWalk(reserve: Reserve, usdcReason: string): WalkGroup[] {
  const { erc20 } = reserve;
  const held = erc20.supplyUsd > 0 ? reserve.usd / erc20.supplyUsd : 0;
  return [
    { id: "core", title: "On HyperCore", note: "counted by its reserve", steps: [{ id: "real", label: "Real supply", sub: "not readable", ink: "blue", amount: <Val text="" reason={reasonText(usdcReason)} /> }] },
    {
      id: "evm",
      title: "On HyperEVM",
      note: "scale: ERC-20 total supply",
      steps: [
        { id: "erc20", label: "ERC-20 total supply", sub: <Address address={erc20.contract} />, ink: "grey", amount: unitsText(erc20.supplyUsd), bar: [0, 1], strong: true },
        { id: "reserve", label: "Reserve", sub: "treasury and linked contract", ink: "blue", amount: unitsText(reserve.usd), share: shareText(erc20.reserveShareOfErc20), bar: [0, held] },
        { id: "outside", label: "Outside the reserve", sub: "not in the dollars counted", ink: "grey", amount: unitsText(erc20.outsideReserveUsd), share: shareText(erc20.outsideReserveShareOfErc20), bar: [held, 1] },
      ],
    },
  ];
}

/** The steps of a supply, group by group. A step whose amount is a placeholder has no bar and no figure. */
export function SupplyWalk({ groups, unit }: { groups: readonly WalkGroup[]; unit: string }) {
  return (
    <div role="table" aria-label={`The supply of ${unit}, step by step`} className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto_auto] gap-x-5 text-[14px] leading-[18px] max-[760px]:grid-cols-[minmax(0,1fr)_auto] max-[760px]:gap-x-3">
      <div role="row" className="contents text-[12px] leading-4 text-text-secondary">
        <span role="columnheader" className="pb-2">Step</span>
        <span role="columnheader" className="pb-2 max-[760px]:hidden">Part of the ERC-20 supply</span>
        <span role="columnheader" className="pb-2 text-right">{unit}</span>
        <span role="columnheader" className="pb-2 text-right max-[760px]:hidden">Share</span>
      </div>
      {groups.map((group) => (
        <div key={group.id} role="rowgroup" className="contents">
          <div role="row" className="contents">
            <span role="cell" style={{ gridColumn: "1 / -1" }} className="-mx-[var(--pin)] flex flex-wrap items-center justify-between gap-x-4 border-t border-border-subtle bg-surface-2 px-[var(--pin)] py-1.5 text-[12px] leading-4 max-[760px]:-mx-4 max-[760px]:px-4">
              <b className="font-semibold text-text-primary">{group.title}</b>
              <span className="text-text-secondary">{group.note}</span>
            </span>
          </div>
          {group.steps.map((step) => {
            const cell = "flex min-h-[42px] min-w-0 items-center border-t border-border-subtle py-1.5";
            const drawn = step.bar && step.bar[1] - step.bar[0] >= 0.001;
            return (
              <div key={step.id} role="row" className="contents">
                <span role="cell" className={cell}>
                  <span className="flex min-w-0 items-start gap-2">
                    <span className="flex h-[18px] items-center"><Swatch ink={step.ink} /></span>
                    <span className="min-w-0">
                      <span className={cn("block", step.strong && "font-semibold")}>{step.label}</span>
                      {step.sub && <span className="flex min-h-4 flex-wrap items-center text-[12px] leading-4 text-text-secondary">{step.sub}</span>}
                    </span>
                  </span>
                </span>
                <span role="cell" className={cn(cell, "max-[760px]:hidden")}>
                  {drawn && step.bar && (
                    <span aria-hidden className="block h-1.5 w-full">
                      <i style={{ marginLeft: `${(step.bar[0] * 100).toFixed(2)}%`, width: `${((step.bar[1] - step.bar[0]) * 100).toFixed(2)}%` }} className={cn("block h-full min-w-px rounded-[1px]", INK[step.ink].bg)} />
                    </span>
                  )}
                </span>
                <span role="cell" className={cn(cell, "mono flex-col items-end justify-center whitespace-nowrap", step.strong && "font-semibold")}>
                  {step.amount}
                  {step.share && <span className="hidden text-[12px] font-normal leading-4 text-text-secondary max-[760px]:block">{step.share}</span>}
                </span>
                <span role="cell" className={cn(cell, "mono justify-end whitespace-nowrap max-[760px]:hidden")}>{step.share}</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
