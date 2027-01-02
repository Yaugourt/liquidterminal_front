"use client";

import { Panel } from "@/components/socle/Panel";
import { ChartPart, TablePart, usePanelView } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { WINDOWS, type Concentration, type ConcentrationByDay, type GroupChanges, type Known, type LargestRow, type OutsideRow, type OverviewGlance, type QueueShort, type StakeHistory } from "@/services/validators";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { Fig, Figs, FLOWS_DOOR, HYPE_DOOR, nameText, PartsStrip, ReadNotes, Remark, SET_DOOR, STAKERS_DOOR, SubHead, Tile, Tiles, Val } from "../shared/bits";
import { OffsetBar, SplitLine, ThresholdFigs } from "../shared/chart-bits";
import { groupRows, outsideColumns, shareColumns, statusChangeColumns, thresholdRows } from "../shared/columns";
import { byDay, ENOUGH_DAYS, pastDays, pastText } from "../shared/days";
import { FoldTable } from "../shared/FoldTable";
import { countText, DAY_MS, dayIn, dayText, hypeText, INACTIVE_NOTE, JAILED_NOTE, newcomerText, pctText, plural, scopeText, stampText, WINDOW_LABEL } from "../shared/format";
import { Key } from "../shared/ink";
import { HISTORY_NOT_STARTED } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { SeriesChart } from "../shared/SeriesChart";
import { largestColumns } from "./columns";
import { GROUP_INK, StakeHolders } from "./StakeHolders";

const NO_SUPPLY = "The total supply of HYPE is not read";
const NO_RATE = "No active validator gives a rate";

/** The three windows of a rate read the same at two decimals: only one is worth a line. */
export const sameRates = (rates: OverviewGlance["rates"]) => new Set(WINDOWS.map((id) => pctText(rates[id].net))).size === 1;

export function GlancePanel({ block, state }: PanelOf<OverviewGlance>) {
  const d = block?.data ?? null;
  const same = d ? sameRates(d.rates) : true;
  return (
    <Panel
      id="validators-glance"
      title="Staking at a glance"
      {...state}
      flush
      skeleton="kpis"
      skeletonSize={3}
      reserveHeight={170}
      door={HYPE_DOOR}
      legend={
        d && (
          <>
            <Key>{`Rates are net of commission, averaged over the active validators by stake${same ? "; 7d and 30d read the same at two decimals" : ""}`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <Tiles columns={3}>
          <Tile
            label="Staked HYPE"
            value={hypeText(d.stakedHype)}
            bar={d.totalSupply !== null && <PartsStrip parts={[{ value: d.stakedHype, ink: "blue" }, { value: Math.max(0, d.totalSupply - d.stakedHype), ink: "grey" }]} />}
            lines={[
              { label: "Of total supply", value: <Val text={pctText(d.shareOfSupply)} reason={NO_SUPPLY} /> },
              { label: "Active stake", value: hypeText(d.activeHype) },
              { label: "Not active", value: hypeText(d.notActiveHype) },
            ]}
          />
          <Tile
            label="Reward rate, net, 24h"
            value={<Val text={pctText(d.rates.day.net)} reason={NO_RATE} />}
            lines={[
              ...(same ? [] : (["week", "month"] as const).map((id) => ({ label: `Net, ${WINDOW_LABEL[id]}`, value: <Val text={pctText(d.rates[id].net)} reason={NO_RATE} /> }))),
              { label: "Before commission", value: <Val text={pctText(d.rates.day.beforeCommission)} reason={NO_RATE} /> },
              { label: "Median commission", value: <Val text={pctText(d.medianCommission)} reason="No active validator read" /> },
            ]}
          />
          <Tile
            label="Active validators"
            value={countText(d.counts.active)}
            bar={<PartsStrip parts={[{ value: d.counts.active, ink: "blue" }, { value: d.counts.jailed, ink: "indigo" }, { value: d.counts.inactive, ink: "violet" }]} />}
            lines={[
              { label: "Jailed", value: countText(d.counts.jailed) },
              { label: "Inactive", value: countText(d.counts.inactive) },
              { label: "Registered", value: countText(d.counts.registered) },
            ]}
          />
        </Tiles>
      )}
    </Panel>
  );
}

/** Who holds the stake: the bars in Charts, the table in Tables, and in All the table under one bar of the whole stake. */
export function LargestPanel({ block, state, concentration }: PanelOf<{ rows: LargestRow[] }> & { concentration: Concentration | null }) {
  const view = usePanelView();
  const rows = block?.data?.rows ?? [];
  const group = concentration?.groups[0];
  return (
    <Panel
      id="validators-largest"
      title={view === "charts" ? "Who holds the stake?" : "Stake by validator"}
      suffix={rows.length > 0 ? `${countText(rows.length)} largest active` : undefined}
      {...state}
      status={block?.data && rows.length === 0 ? "empty" : state.status}
      emptyLabel="No active validator"
      skeletonSize={10}
      door={SET_DOOR}
      legend={
        rows.length > 0 && (
          <>
            {view !== "charts" && <Key ink="blue">Each bar starts where the one above ends: its right end is the cumulative share</Key>}
            {view !== "charts" && <Key>The marks are one third and two thirds of the active stake</Key>}
            <Key>Shares are of the active stake</Key>
            {group && view !== "tables" && <Key>{`${group.label}: the validators whose name starts so. The chain records no operator`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {rows.length > 0 && (
        <>
          <ChartPart>
            <StakeHolders rows={rows} concentration={concentration} />
          </ChartPart>
          <TablePart>
            <FoldTable caption="The largest active validators" columns={largestColumns} rows={rows} rowId={(row) => row.validator.address} under={(row) => <OffsetBar share={row.share} cumulative={row.cumulative} />} />
          </TablePart>
        </>
      )}
    </Panel>
  );
}

/** The bars and the same figures as tables: side by side in All, one of the two in Charts and in Tables. */
export function ConcentrationPanel({ block, state }: PanelOf<Concentration>) {
  const view = usePanelView();
  const d = block?.data ?? null;
  return (
    <Panel
      id="validators-concentration"
      title="Concentration"
      suffix="of active stake"
      {...state}
      reserveHeight={260}
      figures={d && view === "charts" && <ThresholdFigs of={d} />}
      legend={
        d && (
          <>
            <Key>Over one third can block a quorum; over two thirds is a quorum</Key>
            {d.groups.length > 0 && <Key>Grouped by the start of the name, not by operator</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <div className={view === "both" ? "grid grid-cols-2 items-start gap-x-10 gap-y-4 max-[900px]:grid-cols-1" : "flex min-h-0 flex-1 flex-col"}>
          <ChartPart>
            <div data-chart="validators-concentration" className={view === "charts" ? "grid grid-cols-2 items-start gap-x-10 gap-y-4 max-[900px]:grid-cols-1 [&>*]:mt-0" : "min-w-0 [&>*:first-child]:mt-0"}>
              <SplitLine label="10 largest validators" value={pctText(d.topTen.share)} part={d.topTen.hype} rest={d.others.hype} left={hypeText(d.topTen.hype)} right={`${plural(d.others.validators, "other")}, ${hypeText(d.others.hype)}`} />
              <GroupBars of={d} />
            </div>
          </ChartPart>
          <TablePart>
            {view === "both" ? (
              <FoldTable caption="Validators needed to pass a share of the active stake, and the groups of one name" columns={shareColumns("Measure", false)} rows={[...thresholdRows(d), ...(d.groups.length > 0 ? groupRows(d) : [])]} rowId={(row) => row.id} rowHeight={28} />
            ) : (
              <div className="grid min-w-0 gap-5">
                <FoldTable caption="Validators needed to pass a share of the active stake" columns={shareColumns("Validators needed", false)} rows={thresholdRows(d)} rowId={(row) => row.id} />
                {d.groups.length > 0 && <FoldTable caption="The groups of one name" columns={shareColumns("Name group", true)} rows={groupRows(d)} rowId={(row) => row.id} />}
              </div>
            )}
          </TablePart>
        </div>
      )}
    </Panel>
  );
}

/** One bar a name group, against the other active validators: the group in the colour it has in the bars of the validators above. */
function GroupBars({ of }: { of: Concentration }) {
  const active = of.topTen.hype + of.others.hype;
  const count = of.groups.reduce((sum, group) => sum + group.validators, of.outsideGroups.validators);
  return (
    <>
      {of.groups.map((group) => (
        <SplitLine key={group.key} label={`${group.label} group`} value={pctText(group.share)} part={group.hype} rest={Math.max(0, active - group.hype)} ink={GROUP_INK} left={`${plural(group.validators, "validator")}, ${hypeText(group.hype)}`} right={`${plural(count - group.validators, "other")}, ${hypeText(active - group.hype)}`} />
      ))}
    </>
  );
}

export function KnownPanel({ block, state }: PanelOf<Known>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="validators-known"
      title="The largest stakers"
      suffix={d ? scopeText(d.scope) : undefined}
      {...state}
      reserveHeight={110}
      legend={
        d && (
          <>
            <Key>{newcomerText(d.scope)}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={STAKERS_DOOR}
    >
      {d && (
        <>
          <Figs>
            <Fig label="Delegated by them" value={<Val text={pctText(d.shareOfActive)} reason="No active stake read" />} sub={`${hypeText(d.activeHype)} HYPE of the active stake`} />
            <Fig label="Waiting to leave" value={hypeText(d.waitingHype)} sub={`HYPE of ${plural(d.waitingAddresses, "address", "addresses")}`} />
          </Figs>
          <Remark>{`The ${countText(d.scope.addresses)} addresses that staked the most on ${dayText(d.scope.listedAt)}, ${d.scope.read < d.scope.addresses ? `${countText(d.scope.read)} of them read so far` : "read again one by one"}.`}</Remark>
        </>
      )}
    </Panel>
  );
}

export function QueuePanel({ block, state }: PanelOf<QueueShort>) {
  const d = block?.data ?? null;
  return (
    <Panel id="validators-queue" title="Waiting to leave staking" suffix="every address" {...state} reserveHeight={80} door={FLOWS_DOOR} legend={d && (<><Key>A withdrawal is released 7 days after it is started</Key><ReadNotes block={block} /></>)}>
      {d && (
        <Figs>
          <Fig label="HYPE" value={hypeText(d.hype)} sub={`${plural(d.withdrawals, "withdrawal")} of ${plural(d.addresses, "address", "addresses")}`} />
          <Fig label="Released in the next 24 hours" value={hypeText(d.next24h.hype)} sub={plural(d.next24h.withdrawals, "withdrawal")} />
        </Figs>
      )}
    </Panel>
  );
}

const names = (refs: GroupChanges["entered"]) => (refs.length === 0 ? "none" : refs.map(nameText).join(", "));

/** The validators outside the active group, and what changed in it since the last day kept. */
export function OutsidePanel({ block, state, changes, history, notStarted }: PanelOf<{ rows: OutsideRow[] }> & { changes: GroupChanges | null; history: StakeHistory | null; notStarted: boolean }) {
  const rows = block?.data?.rows ?? null;
  const seen = history?.statusChanges ?? [];
  return (
    <Panel
      id="validators-outside"
      title="Outside the active group"
      suffix={rows ? plural(rows.length, "validator") : undefined}
      {...state}
      status={rows && rows.length === 0 && !changes ? "empty" : state.status}
      emptyLabel="Every registered validator is active"
      skeletonSize={8}
      figures={
        changes && (
          <Figs>
            <Fig label="Entered the active group" value={countText(changes.entered.length)} sub={names(changes.entered)} />
            <Fig label="Left it" value={countText(changes.left.length)} sub={names(changes.left)} />
          </Figs>
        )
      }
      legend={
        rows && (
          <>
            {changes && <Key>{`Changes: the register of ${stampText(changes.from)} against the one of ${stampText(changes.to)}`}</Key>}
            {notStarted && <Key>Changes appear once an earlier day of the register is kept</Key>}
            {rows.some((row) => row.status === "jailed") && <Key>{JAILED_NOTE}</Key>}
            {rows.some((row) => row.status === "inactive") && <Key>{INACTIVE_NOTE}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
      door={SET_DOOR}
    >
      {rows && rows.length > 0 && <FoldTable caption="Validators outside the active group" columns={outsideColumns} rows={rows} rowId={(row) => row.validator.address} />}
      {seen.length > 0 && (
        <div className="mt-5">
          <SubHead>Changes of status seen between two daily readings</SubHead>
          <FoldTable caption="Changes of status" columns={statusChangeColumns} rows={seen} rowId={(row) => `${row.validator.address}-${row.seenAt}`} pageSize={10} />
        </div>
      )}
    </Panel>
  );
}
export const isNotStarted = (reasons: readonly string[] | undefined) => reasons?.includes(HISTORY_NOT_STARTED) ?? false;

/** A day from the history of the data source has no count by status. */
const isPastTotal = (point: StakeHistory["points"][number]) => point.active === null;

/** Staked HYPE day by day. Until there are enough days, the readings kept are said in a line and nothing is drawn. */
export function HistoryPanel({ block, state }: PanelOf<StakeHistory>) {
  const d = block?.data ?? null;
  if (d && d.points.length < ENOUGH_DAYS) {
    const said = d.points.map((point) => `${hypeText(point.hype)} on ${dayText(point.at)}`).join(", ");
    return <StatusLine title="Staked HYPE by day">{`${plural(d.points.length, "daily reading")} kept since ${dayText(d.since)}: ${said}. The days before are not collected yet. The curve is drawn from ${ENOUGH_DAYS} readings on.`}</StatusLine>;
  }
  const days = d ? byDay(d.points, (point) => point.hype) : null;
  const last = d?.points[d.points.length - 1];
  return (
    <Panel id="validators-history" title="Staked HYPE by day" suffix={d && last ? `since ${dayIn(d.since, last.at)}` : undefined} {...state} reserveHeight={260} legend={d && (<><Key ink="white">Stake of every validator, rewards included. The scale does not start at zero</Key><Key>{pastText(d.points, isPastTotal)}</Key><ReadNotes block={block} /></>)}>
      {days && d && (
        <SeriesChart
          from={days.from}
          step={DAY_MS}
          values={days.values}
          between={pastDays(d.points, isPastTotal).between}
          kind="line"
          label="Staked HYPE, one reading a day"
          tip={(index) => {
            const point = days.at[index];
            return (
              <>
                <TipTitle>{point ? stampText(point.at) : dayText(days.from + index * DAY_MS)}</TipTitle>
                <TipLine>{point ? (<><TipFigure label="Staked" value={hypeText(point.hype)} />{point.active === null ? "From the data source" : <TipFigure label="Active validators" value={countText(point.active)} />}</>) : <TipFigure label="Staked" value="not read" />}</TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}

const isPastShare = (point: ConcentrationByDay["points"][number]) => point.backfilled;
const wholeShare = (value: number) => `${Number((value * 100).toFixed(1))}%`;

/** Is the stake getting less concentrated? The share of the largest name, and how few validators hold a third, day by day. */
export function ConcentrationDaysPanel({ block, state }: PanelOf<ConcentrationByDay>) {
  const d = block?.data ?? null;
  const first = d?.points[0];
  const last = d?.points[d.points.length - 1];
  if (d && last && d.points.length < ENOUGH_DAYS) {
    return <StatusLine title="Concentration by day">{`${plural(d.points.length, "daily reading")} kept since ${dayText(d.since)}, the days before are not collected yet. On ${dayText(last.at)} ${d.group} holds ${pctText(last.groupShare)} of the stake and ${plural(last.third ?? 0, "validator")} more than a third. The curve is drawn from ${ENOUGH_DAYS} readings on.`}</StatusLine>;
  }
  const drawn = d && first && last ? { d, first, last, share: byDay(d.points, (point) => point.groupShare), third: byDay(d.points, (point) => point.third), between: pastDays(d.points, isPastShare).between } : null;
  const tip = (index: number) => {
    const point = drawn?.share.at[index];
    return (
      <>
        <TipTitle>{point ? stampText(point.at) : dayText((drawn?.share.from ?? 0) + index * DAY_MS)}</TipTitle>
        {point ? (
          <>
            <TipLine>
              <TipFigure label={d?.group ?? ""} value={pctText(point.groupShare)} />
              <TipFigure label="Over a third" value={point.third === null ? "" : plural(point.third, "validator")} />
            </TipLine>
            <TipLine>{`${hypeText(point.hype)} HYPE on ${plural(point.validators, "validator")}${point.backfilled ? ", from the data source" : ""}`}</TipLine>
            {point.left > 0 && <TipLine>{`${countText(point.left)} of them left since: in the total only`}</TipLine>}
          </>
        ) : (
          <TipLine>Not read</TipLine>
        )}
      </>
    );
  };
  return (
    <Panel
      id="validators-concentration-days"
      title="Concentration by day"
      suffix={drawn ? `since ${dayIn(drawn.first.at, drawn.last.at)}` : undefined}
      {...state}
      reserveHeight={420}
      figures={
        drawn && (
          <Figs>
            <Fig label={`${drawn.d.group}, share of the stake`} value={pctText(drawn.last.groupShare)} sub={`${pctText(drawn.first.groupShare)} on ${dayIn(drawn.first.at, drawn.last.at)}`} />
            <Fig label="Validators that hold over a third" value={countText(drawn.last.third)} sub={`${countText(drawn.first.third)} on ${dayIn(drawn.first.at, drawn.last.at)}`} />
          </Figs>
        )
      }
      legend={
        drawn && (
          <>
            <Key>Every registered validator, active or not: not the active stake of the panel above</Key>
            <Key>{`${drawn.d.group}: ${plural(drawn.last.groupValidators, "validator")} of that name today, grouped by name and not by operator`}</Key>
            <Key>{pastText(drawn.d.points, isPastShare)}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {drawn && (
        <div className="grid gap-4">
          <div className="min-w-0">
            <SubHead>{`Share of the stake held by ${drawn.d.group}`}</SubHead>
            <SeriesChart from={drawn.share.from} step={DAY_MS} values={drawn.share.values} between={drawn.between} kind="line" zero axisText={wholeShare} ink="blue" height={200} label={`Share of the stake held by ${drawn.d.group}, one reading a day`} tip={tip} />
          </div>
          <div className="min-w-0">
            <SubHead>Fewest validators that hold more than a third</SubHead>
            <SeriesChart from={drawn.third.from} step={DAY_MS} values={drawn.third.values} between={drawn.between} kind="line" zero axisText={(value) => (Number.isInteger(value) ? String(value) : "")} height={150} label="Fewest validators that hold more than a third of the stake, one reading a day" tip={tip} />
          </div>
        </div>
      )}
    </Panel>
  );
}
