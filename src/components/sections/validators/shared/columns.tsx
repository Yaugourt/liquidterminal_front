import type { Concentration, EventKind, OutsideRow, StakeEvent, StatusChange, ValidatorRef } from "@/services/validators";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { Address, Name, RankedName, Tag } from "./bits";
import type { FoldColumn } from "./FoldTable";
import { countText, dayText, hypeText, momentText, pctText, STATUS_LABEL, THRESHOLD_WORDS } from "./format";

/* The tables that more than one page of the section draws, on the Screen and in the Report. */

export const EVENT_LABEL: Record<EventKind, string> = { delegated: "Delegated", undelegated: "Undelegated", moved: "Moved" };
export const REST_NOTE = "Rest: what is left of an event that was moved in part";

/** The validators an answer names, by address. */
export function refsOf(validators: readonly ValidatorRef[]): (address: string) => ValidatorRef {
  const byAddress = new Map(validators.map((ref) => [ref.address, ref]));
  return (address) => byAddress.get(address) ?? { address, name: null, withheld: false };
}

/** Where the HYPE of an event went. A move is one row, from a validator to another. */
function Where({ event, refOf }: { event: StakeEvent; refOf: (address: string) => ValidatorRef }) {
  return (
    <span className="min-w-0 whitespace-normal [overflow-wrap:anywhere]">
      {event.from && <><span className="text-text-secondary">from </span><Name of={refOf(event.from)} wrap /></>}
      {event.from && event.to && " "}
      {event.to && <><span className="text-text-secondary">to </span><Name of={refOf(event.to)} wrap /></>}
    </span>
  );
}

export function eventColumns(validators: readonly ValidatorRef[]): FoldColumn<StakeEvent>[] {
  const refOf = refsOf(validators);
  return [
    { id: "kind", header: "Event", width: "auto", cell: (row) => <span className="flex items-center gap-1.5">{EVENT_LABEL[row.kind]}{row.rest && <Tag>rest</Tag>}</span> },
    { id: "hype", header: "HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
    { id: "where", header: "Validator", width: "minmax(0,1fr)", cell: (row) => <Where event={row} refOf={refOf} /> },
    { id: "address", header: "Address", width: "auto", cell: (row) => <Address address={row.address} /> },
    { id: "at", header: "Time, UTC", width: "auto", numeric: true, phone: true, cell: (row) => momentText(row.at) },
  ];
}
export const eventId = (row: StakeEvent) => `${row.kind}-${row.at}-${row.address}-${row.from}-${row.to}-${row.hype}-${row.rest}`;

export const outsideColumns: readonly FoldColumn<OutsideRow>[] = [
  { id: "name", header: "Validator", width: "minmax(0,1fr)", cell: (row) => <RankedName rank={row.rank} of={row.validator} /> },
  { id: "status", header: "Status", width: "auto", phone: true, cell: (row) => STATUS_LABEL[row.status] },
  { id: "stake", header: "Stake, HYPE", width: "auto", numeric: true, phone: true, cell: (row) => hypeText(row.hype) },
  { id: "commission", header: "Commission, as registered", width: "auto", numeric: true, cell: (row) => pctText(row.commission) },
];

export interface ShareRow {
  id: string;
  label: string;
  validators: number;
  hype: number | null;
  share: number | null;
}
/** The thresholds as rows, the ten largest last. */
export const thresholdRows = (of: Concentration): ShareRow[] => [
  ...of.thresholds.map((row) => ({ id: row.over, label: `More than ${THRESHOLD_WORDS[row.over]}`, validators: row.validators, hype: null, share: row.share })),
  { id: "ten", label: "Ten largest", validators: 10, hype: of.topTen.hype, share: of.topTen.share },
];
export const groupRows = (of: Concentration): ShareRow[] => [
  ...of.groups.map((group) => ({ id: group.key, label: `“${group.label}” group`, validators: group.validators, hype: group.hype, share: group.share })),
  { id: "others", label: "The others", ...of.outsideGroups },
];
export const shareColumns = (heading: string, withHype: boolean): FoldColumn<ShareRow>[] => [
  { id: "label", header: heading, width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "validators", header: "Validators", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.validators) },
  ...(withHype ? [{ id: "hype", header: "Stake, HYPE", width: "auto", numeric: true, cell: (row: ShareRow) => hypeText(row.hype) }] : []),
  { id: "share", header: "Of active stake", width: "auto", numeric: true, phone: true, cell: (row) => pctText(row.share) || <NoData reason="No active stake read" /> },
];

const REGISTER = (status: StatusChange["from"]) => (status ? STATUS_LABEL[status].toLowerCase() : "not registered");
export const statusChangeColumns: readonly FoldColumn<StatusChange>[] = [
  { id: "name", header: "Validator", width: "minmax(0,1fr)", cell: (row) => <Name of={row.validator} wrap /> },
  { id: "change", header: "Status", width: "auto", phone: true, cell: (row) => `${REGISTER(row.from)} to ${REGISTER(row.to)}` },
  { id: "seen", header: "Seen", width: "auto", numeric: true, cell: (row) => `between ${dayText(row.after)} and ${dayText(row.seenAt)}` },
];
