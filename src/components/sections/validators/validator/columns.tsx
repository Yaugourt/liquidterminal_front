import type { DelegatorRow } from "@/services/validators";
import { Address, RowBar, Val } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import { hypeText, pctText } from "../shared/format";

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
