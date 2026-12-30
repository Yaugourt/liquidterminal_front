"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { About, Delegators, OwnStake, ValidatorEvents, ValidatorGlance, ValidatorHistory, ValidatorStatus } from "@/services/validators";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { Fig, Figs, FLOWS_DOOR, ReadNotes, underBar, STAKERS_DOOR, Tile, Tiles, Val } from "../shared/bits";
import { eventColumns, eventId, REST_NOTE } from "../shared/columns";
import { byDay, ENOUGH_DAYS, pastDays, pastText } from "../shared/days";
import { FoldTable } from "../shared/FoldTable";
import { againstMedianText, countText, DAY_MS, dayIn, dayText, hypeText, INACTIVE_NOTE, JAILED_NOTE, newcomerText, pctText, plural, scopeLine, scopeText, signedHypeText, stampText, STATUS_LABEL } from "../shared/format";
import { Key } from "../shared/ink";
import { reasonText } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { SeriesChart } from "../shared/SeriesChart";
import { delegatorColumns, shareText } from "./columns";

/** What is under a tile when the figure of the tile does not exist: the reason, in words. */
const outside = (d: ValidatorGlance) => reasonText(d.noRateReason, "Outside the active group");
/** The service gives one code for all it reads of a validator’s own address: here it is about the payments. */
const OWN_NOT_READ = "VALIDATORS_OWN_NO_DATA";
const NOT_PAID_YET = "The payments are not read yet";
export const earnedReason = (d: ValidatorGlance) => (d.commissionEarnedReason === OWN_NOT_READ ? NOT_PAID_YET : reasonText(d.commissionEarnedReason, NOT_PAID_YET));
/** Under, over or level with the last active validator. */
export const againstLast = (d: ValidatorGlance) => (d.againstLastActive ? d.againstLastActive.hype === 0 ? { label: "Last active validator", value: "this one" } : { label: `${d.againstLastActive.hype < 0 ? "Under" : "Over"} rank ${countText(d.againstLastActive.rank)}, the last active`, value: hypeText(Math.abs(d.againstLastActive.hype)) } : null);

export function GlancePanel({ block, state, status }: PanelOf<ValidatorGlance> & { status: ValidatorStatus | null }) {
  const d = block?.data ?? null;
  const reason = d ? outside(d) : "";
  const last = d ? againstLast(d) : null;
  const earned = d?.commissionEarned ?? null;
  return (
    <Panel
      id="validator-glance"
      title="At a glance"
      {...state}
      flush
      skeleton="kpis"
      skeletonSize={6}
      reserveHeight={280}
      legend={
        d && (
          <>
            {d.change && <Key>{`Change since the register of ${stampText(d.change.from)}, rewards included: it is not a net flow`}</Key>}
            {d.rates && <Key>Rates are net of commission, as Hyperliquid gives them for the window</Key>}
            {status === "jailed" && <Key>{JAILED_NOTE}</Key>}
            {status === "inactive" && <Key>{INACTIVE_NOTE}</Key>}
            <ReadNotes block={block && { ...block, reasons: block.reasons.filter((code) => code !== OWN_NOT_READ) }} />
          </>
        )
      }
    >
      {d && (
        <Tiles columns={3}>
          <Tile label="Stake, HYPE" value={hypeText(d.hype)} lines={[{ label: d.change ? `Since ${dayText(d.change.from)}` : "Change", value: d.change ? signedHypeText(d.change.hype) : <NoData reason={reasonText(d.changeReason, "No earlier day is kept yet")} /> }]} />
          <Tile label="Rank by stake" value={<>{countText(d.rank)}<small className="ml-2 font-sans text-[13px] font-normal tracking-normal text-text-secondary">{`of ${countText(d.registered)}`}</small></>} lines={[{ label: "Share of active stake", value: <Val text={pctText(d.share)} reason={reason} /> }, ...(d.cumulative !== null && d.rank > 1 ? [{ label: "With those ranked above", value: pctText(d.cumulative) }] : []), ...(last ? [last] : [])]} />
          <Tile label={status === "active" || status === null ? "Commission" : "Commission, as registered"} value={pctText(d.commission)} lines={d.againstMedian === null ? undefined : [{ label: "Against the median", value: againstMedianText(d.againstMedian) }]} />
          <Tile
            label="Commission earned, 30d, HYPE"
            value={<Val text={hypeText(earned?.hype)} reason={earnedReason(d)} />}
            note={earned ? undefined : earnedReason(d)}
            lines={earned ? [{ label: "Daily lines", value: countText(earned.lines) }, { label: "Paid", value: `${dayText(earned.from)} to ${dayText(earned.to)}` }] : undefined}
          />
          <Tile label="Reward rate, net, 24h" value={<Val text={pctText(d.rates?.day.net)} reason={reason} />} note={d.rates ? undefined : reason} lines={d.rates ? [...rateLines(d), { label: "Before commission", value: <Val text={pctText(d.rates.day.beforeCommission)} reason="Its commission is the whole reward" /> }] : undefined} />
          <Tile label="Uptime, 30d" value={<Val text={pctText(d.uptime?.month)} reason={reason} />} note={d.uptime ? undefined : reason} lines={d.uptime ? [{ label: "7d", value: pctText(d.uptime.week) }, { label: "24h", value: pctText(d.uptime.day) }] : undefined} />
        </Tiles>
      )}
    </Panel>
  );
}
/** The other windows of the rate, only when they do not read the same as the 24 hours. */
function rateLines({ rates }: ValidatorGlance) {
  if (!rates) return [];
  const day = pctText(rates.day.net);
  return (["week", "month"] as const).filter((id) => pctText(rates[id].net) !== day).map((id) => ({ label: id === "week" ? "Net, 7d" : "Net, 30d", value: pctText(rates[id].net) }));
}

export function OwnPanel({ block, state }: PanelOf<OwnStake>) {
  const d = block?.data ?? null;
  const met = d !== null && d.againstMinimum >= 0;
  return (
    <Panel
      id="validator-own"
      title="Own stake"
      suffix="self-delegation"
      {...state}
      reserveHeight={70}
      legend={
        d && (
          <>
            <Key>{`Minimum to be active: ${countText(d.minimumHype)} HYPE of its own, locked ${d.lockDays === 365 ? "one year" : plural(d.lockDays, "day")} (Hyperliquid documentation)`}</Key>
            <Key>What the address of the validator delegates to itself; other wallets of its operator are not counted</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <Figs>
          <Fig label="Own stake" value={hypeText(d.hype)} sub={d.hype === 0 ? "none held" : "HYPE"} />
          <Fig label="Share of its stake" value={<Val text={pctText(d.shareOfItsStake)} reason="It has no stake" />} />
          <Fig label="Against the minimum" value={d.againstMinimum === 0 ? "level" : hypeText(Math.abs(d.againstMinimum))} sub={d.againstMinimum === 0 ? "exactly the minimum" : `HYPE ${met ? "above" : "below"}`} />
        </Figs>
      )}
    </Panel>
  );
}

export function AboutPanel({ block, state }: PanelOf<About>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="validator-about"
      title="About"
      suffix="written by the validator"
      {...state}
      reserveHeight={70}
      legend={
        d && (
          <>
            {d.description !== null && <Key>{`Text of the register, not checked${d.linksRemoved > 0 ? `; ${plural(d.linksRemoved, "link")} taken out` : ""}${d.descriptionCut ? "; cut, it is longer" : ""}`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <>
          <p className="max-w-[72ch] text-[14px] leading-[22px] text-text-primary [overflow-wrap:anywhere]">{d.description === null ? <span className="text-text-secondary">It registered no description, or one that only repeats its name.</span> : `${d.description}${d.descriptionCut && !/(…|\.\.\.)$/.test(d.description) ? "…" : ""}`}</p>
          {d.group && (
            <p className="mt-3 border-t border-border-subtle pt-3 text-[13px] leading-5 text-text-secondary">
              Name group <b className="font-medium text-text-primary">{d.group.label}</b>
              {`: ${plural(d.group.validators, "validator")}${d.group.share === null ? "" : `, ${pctText(d.group.share)} of active stake together`}. Grouped by name, not by operator.`}
            </p>
          )}
        </>
      )}
    </Panel>
  );
}

export function DelegatorsPanel({ block, state }: PanelOf<Delegators>) {
  const d = block?.data ?? null;
  if (d && d.rows.length === 0) return <StatusLine title="Known delegators: none">{`None of the ${scopeText(d.scope)} read delegates to it. ${scopeLine(d.scope)}. Other addresses may delegate to it: they are not read.`}</StatusLine>;
  return (
    <Panel
      id="validator-delegators"
      title="Known delegators"
      suffix={d ? `among ${scopeText(d.scope)}` : undefined}
      {...state}
      skeletonSize={6}
      door={STAKERS_DOOR}
      figures={d && <Figs><Fig label="From them" value={hypeText(d.hype)} sub={d.shareOfItsStake === null ? "HYPE" : `HYPE, ${shareText(d.hype, d.shareOfItsStake)} of its stake`} /><Fig label="Delegating here" value={countText(d.rows.length)} sub={`of ${scopeText(d.scope)}`} /></Figs>}
      legend={
        d && (
          <>
            <Key ink="blue">Share of the stake of the validator</Key>
            <Key>Of theirs: share of all that the address delegates</Key>
            <Key>{`${scopeLine(d.scope)}. ${newcomerText(d.scope)}`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && <FoldTable caption="The addresses read that delegate to it" columns={delegatorColumns(true)} rows={d.rows} rowId={(row) => row.address} pageSize={10} under={(row) => underBar(row.shareOfItsStake)} />}
    </Panel>
  );
}

export function EventsPanel({ block, state }: PanelOf<ValidatorEvents>) {
  const d = block?.data ?? null;
  if (d && d.total === 0) return <StatusLine title="Delegation events: none">{`None of the ${scopeText(d.scope)} read delegated to it or undelegated from it between ${dayText(d.from)} and ${dayText(d.to)}.`}</StatusLine>;
  return (
    <Panel
      id="validator-events"
      title="Delegation events"
      suffix={d ? `30d, ${scopeText(d.scope)}` : undefined}
      {...state}
      skeletonSize={8}
      door={FLOWS_DOOR}
      figures={
        d && (
          <Figs>
            <Fig label="Delegated" value={hypeText(d.delegated.hype)} sub={d.delegated.events === 0 ? "no event" : `${plural(d.delegated.events, "event")}, ${hypeText(d.delegated.movedHype)} moved in`} />
            <Fig label="Undelegated" value={hypeText(d.undelegated.hype)} sub={d.undelegated.events === 0 ? "no event" : `${plural(d.undelegated.events, "event")}, ${hypeText(d.undelegated.movedHype)} moved out`} />
            {d.delegatedLessUndelegated !== null && <Fig label="Delegated less undelegated" value={signedHypeText(d.delegatedLessUndelegated)} sub={`30 days, ${scopeText(d.scope)}, moves included`} />}
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>A move is one row, from one validator to another: it is not new stake</Key>
            {d.rows.some((row) => row.rest) && <Key>{REST_NOTE}</Key>}
            {d.rows.length < d.total && <Key>{`The ${countText(d.rows.length)} largest of ${countText(d.total)} are listed`}</Key>}
            {d.cutAddresses > 0 && <Key>{`The history of ${plural(d.cutAddresses, "address", "addresses")} does not reach the start of the 30 days: its first days are missing`}</Key>}
            <ReadNotes block={block && { ...block, reasons: block.reasons.filter((code) => code !== "VALIDATORS_HISTORY_CUT") }} />
          </>
        )
      }
    >
      {d && <FoldTable caption="Delegation events of the addresses read" columns={eventColumns(d.validators)} rows={d.rows} rowId={eventId} pageSize={10} />}
    </Panel>
  );
}

/** A day from the history of the data source has no status. */
const isPast = (point: ValidatorHistory["points"][number]) => point.status === null;

export function HistoryPanel({ block, state }: PanelOf<ValidatorHistory>) {
  const d = block?.data ?? null;
  if (d && d.points.length < ENOUGH_DAYS) {
    const said = d.points.map((point) => `${hypeText(point.hype)} on ${dayText(point.at)}`).join(", ");
    return <StatusLine title="Its stake by day">{`${plural(d.points.length, "daily reading")} kept since ${dayText(d.since)}: ${said}. The days before are not collected yet. The curve is drawn from ${ENOUGH_DAYS} readings on.`}</StatusLine>;
  }
  const days = d ? byDay(d.points, (point) => point.hype) : null;
  const last = d?.points[d.points.length - 1];
  return (
    <Panel id="validator-history" title="Its stake by day" suffix={d && last ? `since ${dayIn(d.since, last.at)}` : undefined} {...state} reserveHeight={260} legend={d && (<><Key ink="white">Stake, rewards included. The scale does not start at zero</Key><Key>{pastText(d.points, isPast)}</Key><ReadNotes block={block} /></>)}>
      {days && d && (
        <SeriesChart
          from={days.from}
          step={DAY_MS}
          values={days.values}
          between={pastDays(d.points, isPast).between}
          kind="line"
          label="Stake of the validator, one reading a day"
          tip={(index) => {
            const point = days.at[index];
            return (
              <>
                <TipTitle>{point ? stampText(point.at) : dayText(days.from + index * DAY_MS)}</TipTitle>
                <TipLine>{point ? (<><TipFigure label="Stake" value={hypeText(point.hype)} />{point.status === null ? "From the data source" : <><TipFigure label="Status" value={STATUS_LABEL[point.status]} /><TipFigure label="Commission" value={pctText(point.commission)} /></>}</>) : <TipFigure label="Stake" value="not read" />}</TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
