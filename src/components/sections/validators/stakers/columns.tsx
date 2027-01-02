import type { AllStakers, BackingRow, NearTier, StakerRow, Tier, TierKey, TopShare } from "@/services/validators";
import { Address, Name, RowBar, Tag, Val } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import { countText, hypeText, pctText, roundPctText } from "../shared/format";
import type { BarRow } from "../shared/HeadFigures";
import type { SpreadSlot } from "./charts-model";

export const TIER_LABEL: Record<TierKey, string> = { diamond: "Diamond", platinum: "Platinum", gold: "Gold", silver: "Silver", bronze: "Bronze", wood: "Wood" };
const NOTHING = "These addresses delegate nothing";
const NO_ACTIVE = "The active stake is not read";

export function stakerColumns(read: number, withBar: boolean): FoldColumn<StakerRow>[] {
  return [
    { id: "address", header: "Address", width: "auto", cell: (row) => <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5"><span className="flex items-center gap-2"><span className="mono w-6 shrink-0 text-right text-[12px] text-text-secondary">{row.rank}</span><Address address={row.address} /></span>{withBar && (row.tier ? <Tag>{TIER_LABEL[row.tier]}</Tag> : null)}</span> },
    { id: "hype", header: "Delegated, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
    ...(withBar ? [{ id: "bar", header: "", width: "minmax(0,1fr)", desktopOnly: true, cell: (row: StakerRow) => <RowBar value={row.share ?? 0} max={1} className="min-w-[80px]" /> }] : []),
    { id: "share", header: `Of the ${countText(read)}`, width: "auto", numeric: true, cell: (row) => <Val text={pctText(row.share)} reason={NOTHING} /> },
    { id: "cumulative", header: "Cumulative", width: "auto", numeric: true, cell: (row) => <Val text={pctText(row.cumulative)} reason={NOTHING} /> },
    { id: "validators", header: "Validators", width: "auto", numeric: true, cell: (row) => countText(row.validators) },
  ];
}

export function backingColumns(withBar: boolean): FoldColumn<BackingRow>[] {
  return [
    { id: "name", header: "Validator", width: withBar ? "auto" : "minmax(0,1fr)", cell: (row) => <Name of={row.validator} wrap /> },
    { id: "hype", header: "From them, HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.hype) },
    { id: "active", header: "Of active stake", width: "auto", numeric: true, cell: (row) => <Val text={pctText(row.shareOfActive)} reason={NO_ACTIVE} /> },
    ...(withBar ? [{ id: "bar", header: "", width: "minmax(0,1fr)", desktopOnly: true, cell: (row: BackingRow) => <RowBar value={row.shareOfItsStake ?? 0} max={1} className="min-w-[80px]" /> }] : []),
    { id: "its", header: "Of its stake", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={pctText(row.shareOfItsStake)} reason="It has no stake" /> },
    { id: "addresses", header: "Addresses", width: "auto", numeric: true, cell: (row) => countText(row.addresses) },
  ];
}

export const NOT_COUNTED_NOTE = "Not counted: the addresses read are the largest ones, so the lower tiers among them would say nothing of the stakers as a whole";
/** A tier, or the line of the addresses that reach none. */
export type TierLine = Omit<Tier, "key" | "aboveHype" | "discount"> & { key: string; aboveHype: number | null; discount: number | null };
export const tierRows = (tiers: readonly Tier[], under: AllStakers["underLowestTier"] | null): TierLine[] => [...tiers, ...(under && hasAll(tiers) ? [{ key: "none", label: "No tier", aboveHype: null, discount: null, known: null, all: under }] : [])];
export function tierColumns(read: number | null, withAll: boolean): FoldColumn<TierLine>[] {
  return [
    { id: "label", header: "Tier", width: "minmax(0,1fr)", cell: (row) => row.label },
    { id: "above", header: "Above, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => (row.aboveHype === null ? <span className="font-sans text-[12px] text-text-secondary">10 or less</span> : countText(row.aboveHype)) },
    { id: "discount", header: "Fee discount", width: "auto", numeric: true, phone: !withAll, cell: (row) => (row.discount === null ? <span className="font-sans text-[12px] text-text-secondary">none</span> : roundPctText(row.discount)) },
    { id: "known", header: read === null ? "Of the addresses" : `Of the ${countText(read)}`, width: "auto", numeric: true, cell: (row) => (row.known === null ? <span className="font-sans text-[12px] text-text-secondary">not counted</span> : countText(row.known)) },
    ...(withAll
      ? [
          { id: "all", header: "Every staker", width: "auto", numeric: true, phone: true, cell: (row: TierLine) => <Val text={countText(row.all?.addresses)} reason="The list of all stakers is not read" /> },
          { id: "allHype", header: "Their HYPE", width: "auto", numeric: true, cell: (row: TierLine) => <Val text={hypeText(row.all?.hype)} reason="The list of all stakers is not read" /> },
        ]
      : []),
  ];
}
export const hasAll = (rows: readonly Tier[]) => rows.some((row) => row.all !== null);

export const topBars = (top: readonly TopShare[]): BarRow[] =>
  top.filter((row) => row.share !== null).map((row) => ({ id: String(row.top), label: row.top === 1 ? "Largest" : `${countText(row.top)} largest`, parts: [{ value: row.share as number, ink: row.top === 1 ? "indigo" : "blue" }], value: pctText(row.share) }));

/** The addresses read by the number of validators they use; the last of `slots` holds that number and more. */
export function spreadColumns(slots: number): FoldColumn<SpreadSlot>[] {
  return [
    { id: "validators", header: "Validators used", width: "minmax(0,1fr)", cell: (row) => `${countText(row.validators)}${row.validators === slots ? " or more" : ""}` },
    { id: "addresses", header: "Addresses", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.addresses) },
    { id: "hype", header: "Delegated, HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.hype) },
    { id: "share", header: "Of their HYPE", width: "auto", numeric: true, phone: true, cell: (row) => pctText(row.shareOfHype) },
  ];
}

/** The two sides of the amount a tier asks for, on the same width: 10% of it. */
export const nearColumns: readonly FoldColumn<NearTier>[] = [
  { id: "label", header: "Tier", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "above", header: "Above, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.aboveHype) },
  { id: "under", header: "Just under", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.under + row.exact) },
  { id: "over", header: "Just over", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.over) },
];
