import type { FlowBucket, FlowWindow, FlowWindows, KnownQueue, Queue, QueueRow, StakeChangeRow, WindowId } from "@/services/validators";
import { cn } from "@/lib/utils";
import { Address, Name, RowBar, Val } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import { countText, dayText, hypeText, momentText, signedHypeText, stampText, weekdayText } from "../shared/format";
import type { QueueDay } from "./charts-model";
import type { MovedStake } from "../shared/charts-model";

const LEFT = "It is not in this register";

/** Fell to the left of the middle, rose to the right. No bar for no change. */
export function ChangeBar({ value, max }: { value: number; max: number }) {
  const part = max > 0 ? (Math.abs(value) / max) * 50 : 0;
  return (
    <span aria-hidden className="relative block h-2 w-full min-w-[120px]">
      <i className="absolute inset-y-[-4px] left-1/2 w-px bg-border-strong" />
      {part >= 0.4 && <i style={{ width: `${part}%`, ...(value < 0 ? { right: "50%" } : { left: "50%" }) }} className={cn("absolute inset-y-0", value < 0 ? "bg-series-3" : "bg-series-1")} />}
    </span>
  );
}

export function changeColumns(from: number, to: number, max: number | null): FoldColumn<StakeChangeRow>[] {
  return [
    { id: "name", header: "Validator", width: max === null ? "minmax(0,1fr)" : "auto", cell: (row) => <Name of={row.validator} wrap /> },
    ...(max === null ? [] : [{ id: "bar", header: "Fell, rose", width: "minmax(0,1fr)", desktopOnly: true, cell: (row: StakeChangeRow) => <ChangeBar value={row.changeHype} max={max} /> }]),
    { id: "change", header: "Change, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => signedHypeText(row.changeHype) },
    { id: "before", header: `Stake, ${dayText(from)}`, width: "auto", numeric: true, cell: (row) => <Val text={hypeText(row.beforeHype)} reason={LEFT} /> },
    { id: "after", header: `Stake, ${dayText(to)}`, width: "auto", numeric: true, cell: (row) => <Val text={hypeText(row.afterHype)} reason={LEFT} /> },
  ];
}

export const pendingColumns: readonly FoldColumn<QueueRow>[] = [
  { id: "address", header: "Address", width: "minmax(0,1fr)", cell: (row) => <Address address={row.address} /> },
  { id: "hype", header: "HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
  { id: "started", header: "Started, UTC", width: "auto", numeric: true, cell: (row) => momentText(row.startedAt) },
  { id: "release", header: "Released, UTC", width: "auto", numeric: true, cell: (row) => momentText(row.releaseAt) },
];
/** The same columns with a bar of the amount, for the full width of the Screen. */
export const pendingBarColumns = (max: number): FoldColumn<QueueRow>[] => {
  const [address, ...figures] = pendingColumns;
  return [{ ...address, width: "auto" }, { id: "bar", header: "", width: "minmax(0,1fr)", desktopOnly: true, cell: (row) => <RowBar value={row.hype} max={max} ink="violet" className="min-w-[80px]" /> }, ...figures];
};
export const pendingId = (row: QueueRow) => `${row.address}-${row.startedAt}-${row.hype}`;

export interface WindowRow {
  id: string;
  label: string;
  text: Record<WindowId, string>;
}
export function windowRows({ windows: w }: FlowWindows): WindowRow[] {
  const row = (id: string, label: string, of: (one: FlowWindows["windows"]["day"]) => string): WindowRow => ({ id, label, text: { day: of(w.day), week: of(w.week), month: of(w.month) } });
  return [
    row("in", "Delegated, moves left out", (one) => hypeText(one.delegated.hype)),
    row("out", "Undelegated, moves left out", (one) => hypeText(one.undelegated.hype)),
    row("net", "Delegated less undelegated", (one) => signedHypeText(one.netHype)),
    row("moved", "Moved between validators", (one) => hypeText(one.moved.hype)),
    row("inAll", "Delegated, moves included", (one) => hypeText(one.delegated.inAllHype)),
    row("outAll", "Undelegated, moves included", (one) => hypeText(one.undelegated.inAllHype)),
  ];
}
export const windowColumns: readonly FoldColumn<WindowRow>[] = [
  { id: "label", header: "HYPE", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "day", header: "24h", width: "auto", numeric: true, cell: (row) => row.text.day },
  { id: "week", header: "7d", width: "auto", numeric: true, cell: (row) => row.text.week },
  { id: "month", header: "30d", width: "auto", numeric: true, phone: true, cell: (row) => row.text.month },
];

export const bucketColumns: readonly FoldColumn<FlowBucket>[] = [
  { id: "day", header: "Day, UTC", width: "minmax(0,1fr)", cell: (row) => `${dayText(row.at)}${row.partial ? "*" : ""}` },
  { id: "in", header: "Delegated", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.delegatedHype) },
  { id: "out", header: "Undelegated", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.undelegatedHype) },
  { id: "moved", header: "Moved", width: "auto", numeric: true, cell: (row) => hypeText(row.movedHype) },
];
/** The same slots, an hour or a day each, for the table of the window on screen. */
export function slotColumns(step: FlowWindow["step"]): readonly FoldColumn<FlowBucket>[] {
  if (step === "day") return bucketColumns;
  const [, ...figures] = bucketColumns;
  return [{ id: "hour", header: "Hour, UTC", width: "minmax(0,1fr)", cell: (row) => `${momentText(row.at)}${row.partial ? "*" : ""}` }, ...figures];
}

export type ReleaseDay = Queue["days"][number];
export const releaseColumns: readonly FoldColumn<ReleaseDay>[] = [
  { id: "day", header: "Release day, UTC", width: "minmax(0,1fr)", cell: (row) => `${weekdayText(row.at)}${row.partial ? "*" : ""}` },
  { id: "hype", header: "HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
  { id: "withdrawals", header: "Withdrawals", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.withdrawals) },
];

/** The days of our own record of the queue. */
export const queueDayColumns: readonly FoldColumn<QueueDay>[] = [
  { id: "day", header: "Read, UTC", width: "minmax(0,1fr)", cell: (row) => stampText(row.readAt) },
  { id: "hype", header: "Waiting, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.queuedHype) },
  { id: "withdrawals", header: "Withdrawals", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.withdrawals) },
  { id: "addresses", header: "Addresses", width: "auto", numeric: true, cell: (row) => countText(row.addresses) },
  { id: "next", header: "Released within 24h, HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.next24hHype) },
];

export const movesColumns: readonly FoldColumn<MovedStake>[] = [
  { id: "name", header: "Validator", width: "minmax(0,1fr)", cell: (row) => <Name of={row.ref ?? { address: row.address, name: null, withheld: false }} wrap /> },
  { id: "out", header: "Moved out, HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.outHype) },
  { id: "in", header: "Moved in, HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.inHype) },
  { id: "net", header: "Net, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => signedHypeText(row.netHype) },
];

/** The day most HYPE is released, among the days read. */
export const busiestDay = (days: KnownQueue["days"]) => (days.length === 0 ? null : days.reduce((top, day) => (day.hype > top.hype ? day : top)));
