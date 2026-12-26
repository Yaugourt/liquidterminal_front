import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { TrackButton } from "@/components/socle/TrackButton";
import type { CommissionClass, SetRow, WindowId } from "@/services/validators";
import { Name, RankedName, Tag, Val } from "../shared/bits";
import { crossedAt } from "../shared/chart-bits";
import type { FoldColumn } from "../shared/FoldTable";
import { countText, hypeText, pctText, rangeText, STATUS_LABEL, THRESHOLD_LABEL, WINDOW_LABEL } from "../shared/format";
import { reasonText } from "../shared/labels";
import { CLASS_LABEL } from "./labels";

export type SortKey = "name" | "status" | "hype" | "share" | "cumulative" | "commission" | "rate" | "uptime" | "own";
export interface Sort {
  key: SortKey;
  down: boolean;
}
const STATUS_ORDER = { active: 0, inactive: 1, jailed: 2 } as const;
const VALUE: Record<SortKey, (row: SetRow, window: WindowId) => number | string | null> = {
  name: (row) => (row.validator.name ?? "~").toLowerCase(),
  status: (row) => STATUS_ORDER[row.status],
  hype: (row) => row.hype,
  share: (row) => row.share,
  cumulative: (row) => row.cumulative,
  commission: (row) => row.commission,
  rate: (row, window) => row.rates?.[window] ?? null,
  uptime: (row, window) => row.uptime?.[window] ?? null,
  own: (row) => row.ownHype,
};
/** A figure that does not exist sinks to the foot whatever the direction; equal rows keep the order of the register. */
export function sortRows(rows: readonly SetRow[], { key, down }: Sort, window: WindowId): SetRow[] {
  return [...rows].sort((a, b) => {
    const [x, y] = [VALUE[key](a, window), VALUE[key](b, window)];
    if (x === null || y === null) return x === y ? a.rank - b.rank : x === null ? 1 : -1;
    if (x === y) return a.rank - b.rank;
    return (x < y ? -1 : 1) * (down ? -1 : 1);
  });
}
export const FIRST_DOWN: Record<SortKey, boolean> = { name: false, status: false, hype: true, share: true, cumulative: false, commission: false, rate: true, uptime: true, own: true };
export const SORT_LABEL: Record<SortKey, string> = { name: "Validator", status: "Status", hype: "Stake", share: "Share", cumulative: "Cumulative", commission: "Commission", rate: "Rate", uptime: "Uptime", own: "Own stake" };

const why = (row: SetRow) => reasonText(row.noRateReason, "Outside the active group");
export const ownText = (row: SetRow) => hypeText(row.ownHype);
function Own({ row }: { row: SetRow }) {
  return row.ownHype === 0 ? <span className="whitespace-nowrap">0 <span className="font-sans text-[12px] text-text-secondary">none held</span></span> : <Val text={ownText(row)} reason="The own stake is not read yet" />;
}

export interface SetColumn extends FoldColumn<SetRow> {
  sort: SortKey;
}
/** @param narrow The own stake goes under the name: eight columns do not fit. */
export function setColumns(window: WindowId, narrow: boolean): SetColumn[] {
  const suffix = WINDOW_LABEL[window];
  return [
    {
      id: "name",
      sort: "name",
      header: "Validator",
      width: "minmax(0,1fr)",
      cell: (row) => (
        <span className="flex min-w-0 items-start gap-2 py-1.5">
          <span className="mono w-5 shrink-0 text-right text-[12px] leading-[18px] text-text-secondary">{row.rank}</span>
          <span className="min-w-0">
            <span className="block"><Name of={row.validator} wrap bare /></span>
            <span className="flex flex-wrap items-center gap-x-1.5 text-[12px] leading-4 text-text-secondary">
              {(row.validator.name !== null || row.validator.withheld) && <span className="mono" title={row.validator.address}>{truncateAddress(row.validator.address)}</span>}
              <TrackButton address={row.validator.address} variant="icon" />
              {narrow && <span className="whitespace-nowrap">Own <span className="mono"><Own row={row} /></span></span>}
            </span>
          </span>
        </span>
      ),
    },
    { id: "status", sort: "status", header: "Status", width: "auto", phone: true, cell: (row) => STATUS_LABEL[row.status] },
    { id: "hype", sort: "hype", header: "Stake", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
    { id: "share", sort: "share", header: "Share", width: "auto", numeric: true, cell: (row) => <Val text={pctText(row.share)} reason={why(row)} /> },
    {
      id: "cumulative",
      sort: "cumulative",
      header: "Cumulative",
      width: "auto",
      numeric: true,
      cell: (row) => {
        const passed = row.share === null || row.cumulative === null ? null : crossedAt(row.cumulative, row.cumulative - row.share);
        return <span className="inline-flex items-center gap-2 whitespace-nowrap">{passed && <Tag>{THRESHOLD_LABEL[passed]}</Tag>}<Val text={pctText(row.cumulative)} reason={why(row)} /></span>;
      },
    },
    { id: "commission", sort: "commission", header: "Commission", width: "auto", numeric: true, cell: (row) => <span className="whitespace-nowrap">{pctText(row.commission)}{row.status !== "active" && <span aria-hidden className="text-text-secondary">*</span>}</span> },
    { id: "rate", sort: "rate", header: `Rate, ${suffix}`, width: "auto", numeric: true, cell: (row) => <Val text={pctText(row.rates?.[window])} reason={why(row)} /> },
    { id: "uptime", sort: "uptime", header: `Uptime, ${suffix}`, width: "auto", numeric: true, cell: (row) => <Val text={pctText(row.uptime?.[window])} reason={why(row)} /> },
    ...(narrow ? [] : [{ id: "own", sort: "own" as const, header: "Own stake", width: "auto", numeric: true, cell: (row: SetRow) => <Own row={row} /> }]),
  ];
}
export const COMMISSION_NOTE = "* Outside the active group: the commission is the one registered, it is not applied";

export const setReportColumns: readonly FoldColumn<SetRow>[] = [
  { id: "name", header: "Validator", width: "minmax(0,1fr)", cell: (row) => <RankedName rank={row.rank} of={row.validator} status={row.status} /> },
  ...setColumns("month", false).filter((column) => !["name", "status", "cumulative"].includes(column.id)),
];

export const classRange = (row: CommissionClass, window: WindowId) => (row.rates ? rangeText(row.rates[window].lowest, row.rates[window].highest) : "");
export const classColumns = (window: WindowId): FoldColumn<CommissionClass>[] => [
  { id: "label", header: "Commission", width: "minmax(0,1fr)", cell: (row) => CLASS_LABEL[row.key] },
  { id: "validators", header: "Validators", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.validators) },
  { id: "hype", header: "Stake, HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.hype) },
  { id: "rate", header: `Rate, ${WINDOW_LABEL[window]}`, width: "auto", numeric: true, phone: true, cell: (row) => <Val text={classRange(row, window)} reason="No active validator in this class" /> },
];
