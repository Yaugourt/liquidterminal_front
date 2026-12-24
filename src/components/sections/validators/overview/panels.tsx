"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { WINDOWS, type Concentration, type GroupChanges, type Known, type LargestRow, type OutsideRow, type OverviewGlance, type QueueShort, type StakeHistory } from "@/services/validators";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { Fig, Figs, FLOWS_DOOR, HYPE_DOOR, nameText, PartsStrip, ReadNotes, Remark, SET_DOOR, STAKERS_DOOR, SubHead, Tile, Tiles, Val } from "../shared/bits";
import { GroupLines, OffsetBar, SplitLine, ThresholdFigs } from "../shared/chart-bits";
import { outsideColumns, statusChangeColumns } from "../shared/columns";
import { byDay, ENOUGH_DAYS } from "../shared/days";
import { FoldTable } from "../shared/FoldTable";
import { countText, DAY_MS, dayText, hypeText, INACTIVE_NOTE, JAILED_NOTE, newcomerText, pctText, plural, scopeText, stampText, WINDOW_LABEL } from "../shared/format";
import { Key } from "../shared/ink";
import { HISTORY_NOT_STARTED } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { SeriesChart } from "../shared/SeriesChart";
import { largestColumns } from "./columns";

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

export function LargestPanel({ block, state }: PanelOf<{ rows: LargestRow[] }>) {
  const rows = block?.data?.rows ?? [];
  return (
    <Panel
      id="validators-largest"
      title="Stake by validator"
      suffix={rows.length > 0 ? `${countText(rows.length)} largest active` : undefined}
      {...state}
      status={block?.data && rows.length === 0 ? "empty" : state.status}
      emptyLabel="No active validator"
      skeletonSize={10}
      door={SET_DOOR}
      legend={
        rows.length > 0 && (
          <>
            <Key ink="blue">Each bar starts where the one above ends: its right end is the cumulative share</Key>
            <Key>The marks are one third and two thirds of the active stake</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {rows.length > 0 && <FoldTable caption="The largest active validators" columns={largestColumns} rows={rows} rowId={(row) => row.validator.address} under={(row) => <OffsetBar share={row.share} cumulative={row.cumulative} />} />}
    </Panel>
  );
}

export function ConcentrationPanel({ block, state }: PanelOf<Concentration>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="validators-concentration"
      title="Concentration"
      suffix="of active stake"
      {...state}
      reserveHeight={260}
      figures={d && <ThresholdFigs of={d} />}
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
        <>
          <SplitLine label="10 largest validators" value={pctText(d.topTen.share)} part={d.topTen.hype} rest={d.others.hype} left={hypeText(d.topTen.hype)} right={`${plural(d.others.validators, "other")}, ${hypeText(d.others.hype)}`} />
          <GroupLines of={d} />
        </>
      )}
    </Panel>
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
          <Remark>{`The ${countText(d.scope.addresses)} addresses that staked the most on ${dayText(d.scope.listedAt)}, read again one by one.`}</Remark>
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

/** Staked HYPE day by day. Until there are enough days, the readings kept are said in a line and nothing is drawn. */
export function HistoryPanel({ block, state }: PanelOf<StakeHistory>) {
  const d = block?.data ?? null;
  if (d && d.points.length < ENOUGH_DAYS) {
    const said = d.points.map((point) => `${hypeText(point.hype)} on ${dayText(point.at)}`).join(", ");
    return <StatusLine title="Staked HYPE by day">{`${plural(d.points.length, "daily reading")} kept since ${dayText(d.since)}: ${said}. The curve is drawn from ${ENOUGH_DAYS} readings on.`}</StatusLine>;
  }
  const days = d ? byDay(d.points, (point) => point.hype) : null;
  return (
    <Panel id="validators-history" title="Staked HYPE by day" suffix={d ? `since ${dayText(d.since)}` : undefined} {...state} reserveHeight={260} legend={d && (<><Key ink="white">Stake of every validator, rewards included. The scale does not start at zero</Key><ReadNotes block={block} /></>)}>
      {days && (
        <SeriesChart
          from={days.from}
          step={DAY_MS}
          values={days.values}
          kind="line"
          label="Staked HYPE, one reading a day"
          tip={(index) => {
            const point = days.at[index];
            return (
              <>
                <TipTitle>{point ? stampText(point.at) : dayText(days.from + index * DAY_MS)}</TipTitle>
                <TipLine>{point ? (<><TipFigure label="Staked" value={hypeText(point.hype)} /><TipFigure label="Active validators" value={countText(point.active)} /></>) : <TipFigure label="Staked" value="not read" />}</TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
