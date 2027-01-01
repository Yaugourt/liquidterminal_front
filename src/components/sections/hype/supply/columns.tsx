"use client";

import type { SupplyCohorts, SupplyGenesis, SupplyTopHolders, SupplyValues } from "@/services/hype";
import { cn } from "@/lib/utils";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { Address } from "../shared/bits";
import { RowName, type FoldColumn } from "../shared/FoldTable";
import { countText, hypeText, plural, shareText, usdText } from "../shared/format";
import { INK, Swatch } from "../shared/ink";
import { COHORT, cohortRange, LAUNCH_STATE, ROLE, STEP, VALUE, type LaunchRow, type WalkStep } from "./model";

/* The columns of the tables of the page, used by the Screen and by the Report. */

export function WalkBar({ row }: { row: WalkStep }) {
  const wide = row.to - row.from;
  return (
    <span aria-hidden className="relative block h-2 w-full bg-surface-2">
      {wide >= 0.001 && <i style={{ left: `${row.from * 100}%`, width: `${wide * 100}%` }} className={cn("absolute inset-y-0 block", INK[STEP[row.key].ink].bg)} />}
    </span>
  );
}
const stepName: FoldColumn<WalkStep> = {
  id: "step",
  header: "Step",
  width: "minmax(230px,1fr)",
  cell: (row) => (
    <RowName mark={<Swatch ink={STEP[row.key].ink} />} sub={row.address && <span className="[[data-capture-frame]_&]:hidden"><Address address={row.address} /></span>}>
      <span className={row.sign === "minus" ? undefined : "font-semibold"}>{STEP[row.key].label}</span>
    </RowName>
  ),
};
const stepHype: FoldColumn<WalkStep> = { id: "hype", header: "HYPE", width: "auto", numeric: true, phone: true, cell: (row) => <span className={row.sign === "minus" ? undefined : "font-semibold"}>{row.sign === "minus" ? "-" : ""}{hypeText(row.hype)}</span> };
const stepShare: FoldColumn<WalkStep> = { id: "share", header: "Of max", width: "auto", numeric: true, cell: (row) => shareText(row.shareOfMax) };
export const WALK_COLUMNS: readonly FoldColumn<WalkStep>[] = [
  stepName,
  { id: "bar", header: "Position in the maximum supply", width: "minmax(0,1.6fr)", desktopOnly: true, cell: (row) => <WalkBar row={row} /> },
  stepHype,
  { id: "left", header: "Left", width: "auto", numeric: true, cell: (row) => hypeText(row.left) },
  stepShare,
];
export const WALK_REPORT_COLUMNS: readonly FoldColumn<WalkStep>[] = [{ ...stepName, width: "minmax(0,1fr)" }, stepHype, stepShare];

export const VALUE_COLUMNS: readonly FoldColumn<SupplyValues["rows"][number]>[] = [
  { id: "figure", header: "Supply", width: "minmax(0,1fr)", cell: (row) => <RowName mark={<Swatch ink={VALUE[row.key].ink} />} sub={VALUE[row.key].sub}>{VALUE[row.key].label}</RowName> },
  { id: "usd", header: "Value", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
];

export type CohortRow = SupplyCohorts["cohorts"][number] & { range: string };
export const cohortRows = (data: SupplyCohorts): CohortRow[] => data.cohorts.map((row, i) => ({ ...row, range: cohortRange(data.cohorts, i) }));
export const COHORT_COLUMNS: readonly FoldColumn<CohortRow>[] = [
  { id: "cohort", header: "HYPE held", width: "minmax(0,1fr)", cell: (row) => <RowName sub={row.systemAddresses > 0 ? `with ${plural(row.systemAddresses, "system address", "system addresses")}` : undefined}>{COHORT[row.key]} <span className="text-[12px] text-text-secondary">{row.range}</span></RowName> },
  { id: "holders", header: "Addresses", width: "auto", numeric: true, cell: (row) => countText(row.holders) },
  { id: "hype", header: "HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.hype) },
  { id: "share", header: "Share", width: "auto", numeric: true, phone: true, cell: (row) => shareText(row.shareOfHeld) },
  { id: "mean", header: "Average", width: "auto", numeric: true, cell: (row) => (row.holders > 0 ? hypeText(row.hype / row.holders) : <NoData reason="No address" />) },
];

export interface GenesisRow {
  id: string;
  address: string | null;
  label: string;
  hype: number;
  share: number;
}
export const genesisRows = (data: SupplyGenesis): GenesisRow[] => [
  ...data.largest.map((row) => ({ id: row.address, address: row.address, label: "", hype: row.hype, share: row.shareOfMax })),
  { id: "others", address: null, label: `${countText(data.others.recipients)} other addresses`, hype: data.others.hype, share: data.others.shareOfMax },
];
export const GENESIS_COLUMNS: readonly FoldColumn<GenesisRow>[] = [
  { id: "address", header: "Address", width: "minmax(0,1fr)", cell: (row) => (row.address ? <Address address={row.address} /> : row.label) },
  { id: "hype", header: "At launch, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
  { id: "share", header: "Of max", width: "auto", numeric: true, cell: (row) => shareText(row.share) },
];

/** The launch wallets by launch balance: what they had, what they hold, and what is left of it. */
export const LAUNCH_COLUMNS: readonly FoldColumn<LaunchRow>[] = [
  { id: "range", header: "HYPE at launch", width: "minmax(0,1fr)", cell: (row) => row.range },
  { id: "wallets", header: "Wallets", width: "auto", numeric: true, cell: (row) => countText(row.wallets) },
  { id: "then", header: "At launch", width: "auto", numeric: true, cell: (row) => hypeText(row.launchHype) },
  { id: "now", header: "Now", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
  { id: "staked", header: "Of which staked", width: "auto", numeric: true, cell: (row) => hypeText(row.stakedHype) },
  ...LAUNCH_STATE.map((state): FoldColumn<LaunchRow> => ({ id: state.id, header: state.short, width: "auto", numeric: true, phone: state.id === "none", cell: (row) => shareText(row.states[state.id].wallets / row.wallets) })),
];

type Holder = SupplyTopHolders["rows"][number];
export const HOLDER_COLUMNS: readonly FoldColumn<Holder>[] = [
  { id: "address", header: "Address", width: "minmax(0,1fr)", cell: (row) => <RowName sub={row.role && <span className="pl-7 [[data-capture-frame]_&]:pl-0">{ROLE[row.role]}</span>}><span className="flex h-[18px] items-center gap-2"><span className="mono w-5 text-right text-[12px] text-text-secondary">{row.rank}</span><Address address={row.address} /></span></RowName> },
  { id: "hype", header: "HYPE", width: "minmax(100px,auto)", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
  { id: "staked", header: "Of which staked", width: "minmax(120px,auto)", numeric: true, cell: (row) => hypeText(row.stakedHype) },
  { id: "share", header: "Of max supply", width: "minmax(110px,auto)", numeric: true, cell: (row) => shareText(row.shareOfMax) || <NoData reason="Maximum supply not read" /> },
];

/** The same columns with a bar of the balance, for the full width of the Screen. */
export const holderBarColumns = (max: number): FoldColumn<Holder>[] => {
  const [address, ...figures] = HOLDER_COLUMNS;
  const bar: FoldColumn<Holder> = {
    id: "bar",
    header: "",
    width: "minmax(0,1fr)",
    desktopOnly: true,
    cell: (row) => <span aria-hidden className="block h-1.5 w-full min-w-[80px] [[data-capture-frame]_&]:min-w-0">{row.hype / max >= 0.015 && <i style={{ width: `${((row.hype / max) * 100).toFixed(1)}%` }} className={cn("block h-full rounded-[1px]", INK.blue.bg)} />}</span>,
  };
  return [{ ...address, width: "auto" }, bar, ...figures];
};

/** The supply against what the listed addresses hold: the gap is shown and not explained. */
export interface GapRow {
  label: string;
  hype: number;
  strong?: boolean;
}
export const gapRows = (r: NonNullable<SupplyCohorts["reconciliation"]>): GapRow[] => [
  { label: "Total supply", hype: r.totalHype },
  { label: "Emissions reserve", hype: -r.emissionsReserveHype },
  { label: "Held by the listed addresses", hype: -r.heldByAddressesHype },
  { label: "Gap, cause not established", hype: r.gapHype, strong: true },
];
export const GAP_COLUMNS: readonly FoldColumn<GapRow>[] = [
  { id: "label", header: "Supply against holders", width: "minmax(0,1fr)", cell: (row) => <span className={row.strong ? "font-semibold" : undefined}>{row.label}</span> },
  { id: "hype", header: "HYPE", width: "auto", numeric: true, phone: true, cell: (row) => <span className={row.strong ? "font-semibold" : undefined}>{hypeText(row.hype)}</span> },
];
