"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import type { ClassKey, CommissionClass, Concentration, SetGlance, SetRow, ValidatorStatus, WindowId } from "@/services/validators";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { FLOWS_DOOR, HYPE_DOOR, PartsStrip, QuietButton, ReadNotes, RowBar, Tile, Tiles, Val } from "../shared/bits";
import { GroupLines, ThresholdFigs } from "../shared/chart-bits";
import { countText, hypeText, INACTIVE_NOTE, JAILED_NOTE, pctText, STATUS_LABEL, WINDOW_LABEL, WINDOW_OPTIONS } from "../shared/format";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";
import { classRange, COMMISSION_NOTE, FIRST_DOWN, SORT_LABEL, sortRows, type Sort, type SortKey } from "./columns";
import { CLASS_LABEL, classOf } from "./labels";
import { SetTable } from "./SetTable";
import { isRanked, StepChart } from "./StepChart";

const NONE = "No active validator read";

export function GlancePanel({ block, state }: PanelOf<SetGlance>) {
  const d = block?.data ?? null;
  const same = d !== null && new Set((["day", "week", "month"] as const).map((id) => pctText(d.rates[id].net))).size === 1;
  const line = (label: string, text: string) => ({ label, value: <Val text={text} reason={NONE} /> });
  return (
    <Panel
      id="set-glance"
      title="Validator set"
      {...state}
      flush
      skeleton="kpis"
      skeletonSize={5}
      reserveHeight={180}
      door={HYPE_DOOR}
      legend={
        d && (
          <>
            <Key>{`Stake, commission, rate and uptime are those of the active validators; the rate is weighted by stake${same ? ", and reads the same over 7d and 30d at two decimals" : ""}`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <Tiles columns={5}>
          <Tile label="Active validators" value={countText(d.counts.active)} bar={<PartsStrip parts={[{ value: d.counts.active, ink: "blue" }, { value: d.counts.jailed, ink: "indigo" }, { value: d.counts.inactive, ink: "violet" }]} />} lines={[line("Jailed", countText(d.counts.jailed)), line("Inactive", countText(d.counts.inactive)), line("Registered", countText(d.counts.registered))]} />
          <Tile label="Active stake, HYPE" value={hypeText(d.activeHype)} lines={[line("Largest", hypeText(d.largestHype)), line("Median", hypeText(d.medianHype)), line("Smallest", hypeText(d.smallestHype))]} />
          <Tile label="Commission, median" value={<Val text={pctText(d.commission.median)} reason={NONE} />} lines={[line("By stake", pctText(d.commission.weighted)), line("Lowest", pctText(d.commission.lowest)), line("Highest", pctText(d.commission.highest))]} />
          <Tile label="Reward rate, net, 24h" value={<Val text={pctText(d.rates.day.net)} reason={NONE} />} lines={[line("Before commission", pctText(d.rates.day.beforeCommission)), line("Lowest", pctText(d.rates.day.lowest)), line("Highest", pctText(d.rates.day.highest))]} />
          <Tile label="Uptime < 100%, 30d" value={countText(d.uptime.month.under100)} lines={[line("7d", countText(d.uptime.week.under100)), line("24h", countText(d.uptime.day.under100)), line("Lowest, 30d", pctText(d.uptime.month.lowest))]} />
        </Tiles>
      )}
    </Panel>
  );
}

/** The cumulative share is drawn from the rows of the table, so the two always agree. */
export function CumulativePanel({ block, state, table }: PanelOf<Concentration> & { table: readonly SetRow[] | null }) {
  const d = block?.data ?? null;
  const ranked = (table ?? []).filter(isRanked);
  return (
    <Panel
      id="set-cumulative"
      title="Cumulative share"
      suffix="of active stake, largest first"
      {...state}
      reserveHeight={240}
      figures={d && <ThresholdFigs of={d} />}
      legend={
        d && (
          <>
            {ranked.length > 0 && <Key ink="blue">One active validator, by rank</Key>}
            {ranked.length > 0 && <Key ink="indigo">The ones that pass one third and two thirds</Key>}
            <Key>Over one third can block a quorum; over two thirds is a quorum</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && ranked.length > 0 && <StepChart rows={ranked} />}
    </Panel>
  );
}

export interface Filters {
  text: string;
  status: ValidatorStatus | "all";
  commission: ClassKey | "";
  group: string;
}
export const NO_FILTER: Filters = { text: "", status: "all", commission: "", group: "" };
const isFiltered = (f: Filters) => f.text.trim() !== "" || f.status !== "all" || f.commission !== "" || f.group !== "";

function matches(row: SetRow, f: Filters): boolean {
  const text = f.text.trim().toLowerCase();
  if (f.status !== "all" && row.status !== f.status) return false;
  // The classes hold active validators only, as their table does.
  if (f.commission !== "" && (row.status !== "active" || classOf(row.commission) !== f.commission)) return false;
  if (f.group !== "" && row.group !== f.group) return false;
  return text === "" || (row.validator.name ?? "").toLowerCase().includes(text) || row.validator.address.includes(text) || row.signer.includes(text);
}

export const TABLE_ID = "set-table";
interface TablePanelProps extends PanelOf<{ rows: SetRow[] }> {
  filters: Filters;
  onFilters: (filters: Filters) => void;
  groups: Concentration["groups"];
  classes: readonly CommissionClass[];
}
export function TablePanel({ block, state, filters, onFilters, groups, classes }: TablePanelProps) {
  const phone = useIsPhone();
  const [open, setOpen] = useState(false);
  const [window, setWindow] = useState<WindowId>("month");
  const [sort, setSort] = useState<Sort>({ key: "hype", down: true });
  const all = block?.data?.rows ?? null;
  const set = (change: Partial<Filters>) => onFilters({ ...filters, ...change });
  const sortBy = (key: SortKey) => setSort((now) => (now.key === key ? { key, down: !now.down } : { key, down: FIRST_DOWN[key] }));
  const rows = all ? sortRows(all.filter((row) => matches(row, filters)), sort, window) : [];
  const count = (status: ValidatorStatus) => (all ?? []).filter((row) => row.status === status).length;
  const outside = rows.some((row) => row.status !== "active");

  const selects = (
    <>
      <PanelSelect label="Commission" options={[{ value: "", label: "Any commission" }, ...classes.filter((one) => one.validators > 0).map((one) => ({ value: one.key, label: `${CLASS_LABEL[one.key]} (${countText(one.validators)} active)` }))]} value={filters.commission} onChange={(value) => set({ commission: value as ClassKey | "" })} />
      {groups.length > 0 && <PanelSelect label="Name group" options={[{ value: "", label: "Any name" }, ...groups.map((group) => ({ value: group.key, label: `${group.label} (${countText(group.validators)})` }))]} value={filters.group} onChange={(group) => set({ group })} />}
    </>
  );
  const status = (
    <PanelSegment
      label="Status"
      options={[{ value: "all" as const, label: "All" }, ...(["active", "jailed", "inactive"] as const).filter((one) => count(one) > 0).map((one) => ({ value: one, label: phone ? STATUS_LABEL[one] : `${STATUS_LABEL[one]} ${countText(count(one))}` }))]}
      value={filters.status}
      onChange={(value) => set({ status: value })}
    />
  );
  return (
    <Panel
      id={TABLE_ID}
      title="All validators"
      suffix={all ? (isFiltered(filters) ? `${countText(rows.length)} of ${countText(all.length)}` : countText(all.length)) : undefined}
      {...state}
      skeletonSize={20}
      door={FLOWS_DOOR}
      legend={
        all && (
          <>
            <Key>Share and cumulative are of the active stake; the rate is net of commission</Key>
            {outside && <Key>{COMMISSION_NOTE}</Key>}
            {rows.some((row) => row.status === "jailed") && <Key>{JAILED_NOTE}</Key>}
            {rows.some((row) => row.status === "inactive") && <Key>{INACTIVE_NOTE}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {all && (
        <>
          <div data-capture-hide className="mb-3 flex flex-wrap items-center gap-2">
            <PanelSearch value={filters.text} onChange={(text) => set({ text })} placeholder="Name or address" className="max-[760px]:w-full" />
            {phone ? (
              <>
                <PanelSegment label="Window of the rate and the uptime" options={WINDOW_OPTIONS} value={window} onChange={setWindow} />
                <QuietButton pressed={open} onClick={() => setOpen((value) => !value)}>Filters and sort</QuietButton>
                {open && (
                  <div className="flex w-full flex-wrap gap-2">
                    {status}
                    {selects}
                    <PanelSelect label="Sort by" options={(Object.keys(SORT_LABEL) as SortKey[]).map((key) => ({ value: key, label: `Sort: ${SORT_LABEL[key]}` }))} value={sort.key} onChange={(key) => setSort({ key: key as SortKey, down: FIRST_DOWN[key as SortKey] })} />
                    <QuietButton onClick={() => setSort((now) => ({ ...now, down: !now.down }))}>{sort.down ? "High to low" : "Low to high"}</QuietButton>
                  </div>
                )}
              </>
            ) : (
              <>
                {status}
                <PanelSegment label="Window of the rate and the uptime" options={WINDOW_OPTIONS} value={window} onChange={setWindow} />
                {selects}
              </>
            )}
            {isFiltered(filters) && <QuietButton onClick={() => onFilters(NO_FILTER)}>Clear</QuietButton>}
          </div>
          {rows.length > 0 ? <SetTable rows={rows} window={window} sort={sort} onSort={sortBy} /> : <p className="py-6 text-[13px] leading-5 text-text-secondary">No validator matches.</p>}
        </>
      )}
    </Panel>
  );
}

export function GroupsPanel({ block, state, picked, onPick }: PanelOf<Concentration> & { picked: string; onPick: (group: string) => void }) {
  const d = block?.data ?? null;
  return (
    <Panel id="set-groups" title="Validators with a common name" suffix="active" {...state} status={d && d.groups.length === 0 ? "empty" : state.status} emptyLabel="No two active validators share the start of their name" reserveHeight={90} legend={d && d.groups.length > 0 && (<><Key>Grouped by the start of the name: the chain records no operator</Key><ReadNotes block={block} /></>)}>
      {d && d.groups.length > 0 && (
        <>
          <GroupLines of={d} />
          <div data-capture-hide className="mt-4 flex flex-wrap gap-2">
            {d.groups.map((group) => (
              <QuietButton key={group.key} pressed={picked === group.key} onClick={() => onPick(picked === group.key ? "" : group.key)}>{`${picked === group.key ? "Shown" : "Show"} in the table: ${group.label}`}</QuietButton>
            ))}
          </div>
        </>
      )}
    </Panel>
  );
}

export function ClassesPanel({ block, state, picked, onPick }: PanelOf<{ classes: CommissionClass[] }> & { picked: ClassKey | ""; onPick: (key: ClassKey | "") => void }) {
  const classes = (block?.data?.classes ?? []).filter((one) => one.rates !== null);
  const max = Math.max(0, ...classes.map((one) => one.hype));
  return (
    <Panel id="set-classes" title="Commission and reward rate" suffix={`${WINDOW_LABEL.month}, active`} {...state} status={block?.data && classes.length === 0 ? "empty" : state.status} emptyLabel="No active validator" skeletonSize={4} legend={classes.length > 0 && (<><Key ink="blue">Stake of the class</Key><Key>The rate is net of commission, lowest to highest of the class</Key><ReadNotes block={block} /></>)}>
      {classes.length > 0 && (
        <ul className="grid gap-x-3 text-[13px] leading-[18px]" style={{ gridTemplateColumns: "max-content minmax(max-content,1fr) max-content max-content" }}>
          <li className="col-span-full grid grid-cols-subgrid pb-2 text-[12px] leading-4 text-text-secondary">
            <span>Commission</span>
            <span><span className="max-[760px]:hidden">Validators</span><span className="min-[761px]:hidden">Count</span></span>
            <span className="text-right">Stake<span className="max-[760px]:hidden">, HYPE</span></span>
            <span className="text-right">Rate</span>
          </li>
          {classes.map((one) => (
            <li key={one.key} className="col-span-full grid grid-cols-subgrid items-center border-t border-border-subtle">
              <button type="button" aria-pressed={picked === one.key} title={picked === one.key ? "Show every validator in the table" : "Show these in the table"} onClick={() => onPick(picked === one.key ? "" : one.key)} className={`focus-ring col-span-full grid grid-cols-subgrid items-center rounded-[2px] py-2 text-left hover:bg-surface-2 max-[760px]:min-h-11 ${picked === one.key ? "bg-surface-2" : ""}`}>
                <span>{CLASS_LABEL[one.key]}</span>
                <span className="flex items-center gap-3"><span className="mono w-5 text-right">{countText(one.validators)}</span><RowBar value={one.hype} max={max} className="max-[760px]:hidden" /></span>
                <span className="mono text-right">{hypeText(one.hype)}</span>
                <span className="mono text-right">{classRange(one, "month")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
