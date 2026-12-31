import type { DelegatorRow, ValidatorHistory, ValidatorStatus } from "@/services/validators";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { Address, RankedName, RowBar, Tag, Val } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import { hypeText, pctText, signedHypeText, stampText, STATUS_LABEL } from "../shared/format";
import { MEASURE_LABEL } from "./charts";
import type { Measure, Neighbour } from "./charts-model";

/** The answer rounds a share to six decimals: what is left of a real amount is under the last one written, not zero. */
export const shareText = (hype: number, value: number | null) => (value === 0 && hype > 0 ? "<0.01%" : pctText(value));

export function delegatorColumns(withBar: boolean): FoldColumn<DelegatorRow>[] {
  return [
    { id: "address", header: "Address, rank among them", width: withBar ? "auto" : "minmax(0,1fr)", cell: (row) => <span className="flex items-center gap-2 max-[760px]:gap-1"><span className="mono w-6 shrink-0 text-right text-[12px] text-text-secondary">{row.rank}</span><Address address={row.address} /></span> },
    { id: "hype", header: "HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
    ...(withBar ? [{ id: "bar", header: "", width: "minmax(0,1fr)", desktopOnly: true, cell: (row: DelegatorRow) => <RowBar value={row.shareOfItsStake ?? 0} max={1} className="min-w-[80px]" /> }] : []),
    { id: "its", header: "Of stake", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={shareText(row.hype, row.shareOfItsStake)} reason="The validator has no stake" /> },
    { id: "theirs", header: "Of theirs", width: "auto", numeric: true, cell: (row) => <Val text={shareText(row.hype, row.shareOfTheirs)} reason="Not read" /> },
  ];
}

export function neighbourColumns(): FoldColumn<Neighbour>[] {
  return [
    {
      id: "name",
      header: "Validator, by rank",
      width: "minmax(0,1fr)",
      cell: (one) => (
        <span className="flex min-w-0 flex-wrap items-center gap-x-2">
          <RankedName rank={one.row.rank} of={one.row.validator} />
          {one.self && <Tag>this one</Tag>}
          {one.lastActive && <Tag>last active</Tag>}
        </span>
      ),
    },
    { id: "status", header: "Status", width: "auto", cell: (one) => STATUS_LABEL[one.row.status] },
    { id: "hype", header: "Stake, HYPE", width: "auto", numeric: true, phone: true, cell: (one) => hypeText(one.row.hype) },
    { id: "gap", header: "Gap", width: "auto", numeric: true, phone: true, cell: (one) => (one.self ? "" : signedHypeText(one.gap)) },
  ];
}

export function measureColumns(): FoldColumn<Measure>[] {
  return [
    { id: "label", header: "Measure", width: "minmax(0,1fr)", cell: (row) => MEASURE_LABEL[row.id] },
    { id: "own", header: "This one", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={pctText(row.own)} reason="Outside the active group: it has none" /> },
    { id: "median", header: "Median of the active", width: "auto", numeric: true, phone: true, cell: (row) => pctText(row.median) },
    { id: "lowest", header: "Lowest", width: "auto", numeric: true, cell: (row) => pctText(row.lowest) },
    { id: "highest", header: "Highest", width: "auto", numeric: true, cell: (row) => pctText(row.highest) },
  ];
}

export interface ReadingRow {
  at: number;
  hype: number;
  /** Against the reading before it; null for the first. */
  change: number | null;
  status: ValidatorStatus | null;
  commission: number | null;
}
/** The daily readings, the newest first. */
export const readingRows = (points: ValidatorHistory["points"]): ReadingRow[] => {
  const sorted = [...points].sort((a, b) => a.at - b.at);
  return sorted.map((point, index) => ({ at: point.at, hype: point.hype, change: index === 0 ? null : point.hype - sorted[index - 1].hype, status: point.status, commission: point.commission })).reverse();
};
const PAST = "A day from the data source, which does not give it";
export const readingColumns: readonly FoldColumn<ReadingRow>[] = [
  { id: "day", header: "Read, UTC", width: "minmax(0,1fr)", cell: (row) => stampText(row.at).replace(" UTC", "") },
  { id: "hype", header: "Stake, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
  { id: "change", header: "Since the one before", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={signedHypeText(row.change)} reason="The first reading kept" /> },
  { id: "status", header: "Status", width: "auto", cell: (row) => (row.status ? STATUS_LABEL[row.status] : <NoData reason={PAST} />) },
  { id: "commission", header: "Commission", width: "auto", numeric: true, cell: (row) => <Val text={pctText(row.commission)} reason={PAST} /> },
];
