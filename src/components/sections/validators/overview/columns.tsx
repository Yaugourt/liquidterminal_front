import type { LargestRow, OverviewGlance } from "@/services/validators";
import { Name, RankedName, Tag, Val } from "../shared/bits";
import { crossedAt, OffsetBar } from "../shared/chart-bits";
import type { FoldColumn } from "../shared/FoldTable";
import { countText, hypeText, pctText, THRESHOLD_LABEL } from "../shared/format";

/** The ten largest on the Screen: the bar of each starts where the one above ends. */
export const largestColumns: readonly FoldColumn<LargestRow>[] = [
    { id: "name", header: "Validator", width: "auto", cell: (row) => <RankedName rank={row.rank} of={row.validator} /> },
    { id: "hype", header: "Stake, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
    { id: "share", header: "Share", width: "auto", numeric: true, phone: true, cell: (row) => pctText(row.share) },
    {
      id: "bar",
      header: "Of active stake, one after the other",
      width: "minmax(0,1fr)",
      desktopOnly: true,
      cell: (row) => {
        const passed = crossedAt(row.cumulative, row.cumulative - row.share);
        return (
          <span className="flex w-full min-w-[160px] items-center gap-3">
            <OffsetBar share={row.share} cumulative={row.cumulative} />
            <span className="w-8 shrink-0">{passed && <Tag>{THRESHOLD_LABEL[passed]}</Tag>}</span>
          </span>
        );
      },
    },
    { id: "cumulative", header: "Cumulative", width: "auto", numeric: true, cell: (row) => pctText(row.cumulative) },
    { id: "commission", header: "Commission", width: "auto", numeric: true, cell: (row) => pctText(row.commission) },
];

export const largestReportColumns: readonly FoldColumn<LargestRow>[] = [
  { id: "name", header: "Validator", width: "minmax(0,1fr)", cell: (row) => <Name of={row.validator} wrap /> },
  { id: "hype", header: "Stake, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
  { id: "cumulative", header: "Cumulative", width: "auto", numeric: true, phone: true, cell: (row) => pctText(row.cumulative) },
  { id: "commission", header: "Commission", width: "auto", numeric: true, cell: (row) => pctText(row.commission) },
];

export interface StatusRow {
  id: string;
  label: string;
  validators: number;
  hype: number | null;
}
export const statusRows = (d: OverviewGlance): StatusRow[] => [
  { id: "active", label: "Active", validators: d.counts.active, hype: d.activeHype },
  { id: "outside", label: "Jailed or inactive", validators: d.counts.jailed + d.counts.inactive, hype: d.notActiveHype },
  { id: "all", label: "Registered", validators: d.counts.registered, hype: d.stakedHype },
];
export const statusColumns: readonly FoldColumn<StatusRow>[] = [
  { id: "label", header: "Status", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "validators", header: "Validators", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.validators) },
  { id: "hype", header: "Stake, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={hypeText(row.hype)} reason="Not read" /> },
];
