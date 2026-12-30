"use client";

import Link from "next/link";
import { useState } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { FlowBars as MirrorBars } from "@/components/socle/charts/FlowBars";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill, usePanelShows, usePanelView, useViewRows } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { EventKind, FlowEvents, FlowWindows, KnownQueue, Queue, StakeChange, WindowId } from "@/services/validators";
import { Fig, Figs, nameText, ReadNotes, SET_DOOR, STAKERS_DOOR, SubHead, validatorHref } from "../shared/bits";
import { movesByValidator } from "../shared/charts-model";
import { DayColumns } from "../shared/chart-bits";
import { EVENT_LABEL, eventColumns, eventId, REST_NOTE } from "../shared/columns";
import { FoldTable } from "../shared/FoldTable";
import { countText, dayText, hypeText, newcomerText, pctText, plural, scopeLine, scopeText, signedHypeText, spanText, stampText, weekdayText, WINDOW_OPTIONS, WINDOW_WORDS } from "../shared/format";
import { BarRows } from "../shared/HeadFigures";
import { Key } from "../shared/ink";
import { MixedBody } from "../shared/MixedBody";
import type { PanelOf } from "../shared/panel";
import { queueWeight, type QueueWeight } from "./charts-model";
import { ChangeBar, changeColumns, pendingBarColumns, pendingId, releaseColumns, slotColumns, windowColumns, windowRows } from "./columns";
import { FlowBars } from "./FlowBars";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";

export function ChangePanel({ block, state }: PanelOf<StakeChange>) {
  const d = block?.data ?? null;
  const pageSize = useViewRows(10, 25);
  const max = d ? Math.max(0, ...d.rows.map((row) => Math.abs(row.changeHype))) : 0;
  return (
    <Panel
      id="flows-change"
      title="Stake change by validator"
      suffix={d ? `since ${dayText(d.from)}` : undefined}
      {...state}
      skeletonSize={10}
      door={SET_DOOR}
      figures={
        d && (
          <Figs>
            <Fig label="Change, HYPE" value={signedHypeText(d.changeHype)} sub="rewards included" />
            <Fig label="Rose" value={countText(d.rose)} sub="validators" />
            <Fig label="Fell" value={countText(d.fell)} sub="validators" />
            <Fig label="Did not move" value={countText(d.unchanged)} sub="validators" />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key ink="violet">Fell</Key>
            <Key ink="blue">Rose</Key>
            <Key>{`The register of ${stampText(d.from)} against the one of ${stampText(d.to)}. Every staker is in it, rewards too: it is not a net flow`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && <FoldTable caption="Stake change by validator, the largest first" columns={changeColumns(d.from, d.to, max)} rows={d.rows} rowId={(row) => row.validator.address} pageSize={pageSize} under={(row) => <ChangeBar value={row.changeHype} max={max} />} />}
    </Panel>
  );
}

export function WindowsPanel({ block, state }: PanelOf<FlowWindows>) {
  const [window, setWindow] = useState<WindowId>("month");
  const phone = useIsPhone();
  const tables = usePanelView() === "tables";
  const slots = useViewRows(10, 25);
  const d = block?.data ?? null;
  const one = d?.windows[window] ?? null;
  const quiet = one !== null && one.delegated.inAllHype === 0 && one.undelegated.inAllHype === 0;
  return (
    <Panel
      id="flows-windows"
      title={phone ? "Stake flows" : "Delegated and undelegated"}
      suffix={d && !phone ? scopeText(d.scope) : undefined}
      {...state}
      control={d ? <PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={setWindow} /> : undefined}
      reserveHeight={240}
      door={STAKERS_DOOR}
      figures={
        one && (
          <Figs>
            <Fig label="Delegated" value={hypeText(one.delegated.hype)} sub={plural(one.delegated.addresses, "address", "addresses")} />
            <Fig label="Undelegated" value={hypeText(one.undelegated.hype)} sub={plural(one.undelegated.addresses, "address", "addresses")} />
            <Fig label="Delegated less undelegated" value={signedHypeText(one.netHype)} sub="moves left out" />
            <Fig label="Moved between validators" value={hypeText(one.moved.hype)} sub={`${plural(one.moved.moves, "move")}, ${plural(one.moved.addresses, "address", "addresses")}`} />
          </Figs>
        )
      }
      legend={
        d &&
        one && (
          <>
            <Key ink="blue">Delegated</Key>
            <Key ink="violet">Undelegated</Key>
            <Key ink="grey" fill="estimated">Moved, on both sides: it left one validator and joined another</Key>
            <Key>{`${spanText(one.from, one.to)}. The shaded first and last bars are part of ${one.step === "hour" ? "an hour" : "a day"}`}</Key>
            <Key>{`${scopeLine(d.scope)}. ${newcomerText(d.scope)}`}</Key>
            {one.cutAddresses > 0 && <Key>{`The history of ${plural(one.cutAddresses, "address", "addresses")} does not reach the start of the window: its first days are missing`}</Key>}
            <ReadNotes block={block && { ...block, reasons: block.reasons.filter((code) => code !== "VALIDATORS_HISTORY_CUT") }} />
          </>
        )
      }
    >
      {d && one && (
        <MixedBody
          beside="narrowTable"
          chart={quiet ? <p className="py-6 text-[13px] leading-5 text-text-secondary">{`None of these addresses delegated or undelegated over ${WINDOW_WORDS[window]}.`}</p> : <ChartFill height={240}>{(height) => <FlowBars of={one} height={height} />}</ChartFill>}
          // The hours and days of the chart are a table in Tables only: in All the chart already draws them.
          table={
            <div className="grid gap-y-5">
              <div className="min-w-0">
                <SubHead>HYPE, three windows</SubHead>
                <FoldTable caption="HYPE delegated, undelegated and moved, three windows" columns={windowColumns} rows={windowRows(d)} rowId={(row) => row.id} />
              </div>
              {tables && (
                <div className="min-w-0">
                  <SubHead>{`${one.step === "hour" ? "Hour by hour" : "Day by day"}, ${WINDOW_WORDS[window]}, moves in their own column`}</SubHead>
                  <FoldTable key={window} caption={`HYPE delegated, undelegated and moved, ${one.step === "hour" ? "hour by hour" : "day by day"}`} columns={slotColumns(one.step)} rows={one.buckets} rowId={(row) => String(row.at)} pageSize={slots} />
                </div>
              )}
            </div>
          }
        />
      )}
    </Panel>
  );
}

const PARTIAL_NOTE = "* Part of a day: the first counts what is released after the reading, the last only withdrawals started before it";
/** HYPE by release day, with the number of withdrawals of each day under it (a column of its own on a phone). */
function Release({ days }: { days: Queue["days"] }) {
  const phone = useIsPhone();
  return (
    <div data-chart="release-days" className="min-w-0">
      {phone ? (
        <BarRows
          rows={days.map((day) => ({ id: String(day.at), label: `${weekdayText(day.at)}${day.partial ? "*" : ""}`, parts: [{ value: day.hype, ink: "violet" }], value: day.hype === 0 ? "none" : hypeText(day.hype), more: countText(day.withdrawals) }))}
          heads={{ label: "Release day", value: "HYPE", more: "Withdrawals" }}
        />
      ) : (
        <>
          <DayColumns days={days.map((day) => ({ id: String(day.at), label: weekdayText(day.at), value: day.hype, partial: day.partial }))} />
          <p className="mt-2 border-t border-border-subtle pt-1.5 text-[12px] leading-4 text-text-secondary">Withdrawals</p>
          <ul aria-label="Withdrawals by release day" className="flex gap-2 text-[12px] leading-4">
            {days.map((day) => (
              <li key={day.at} className="mono min-w-0 flex-1 text-center">
                <span className="sr-only">{`${weekdayText(day.at)} `}</span>
                {countText(day.withdrawals)}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** The queue of every address, or of the addresses read when `scope` is there. */
export function QueuePanel({ block, state, known }: PanelOf<Queue> & { known: boolean }) {
  const tables = usePanelView() === "tables";
  const d = block?.data ?? null;
  const scope = known && d ? (d as KnownQueue).scope : null;
  return (
    <Panel
      id={known ? "flows-queue-known" : "flows-queue-all"}
      title="Waiting to leave"
      suffix={scope ? scopeText(scope) : known ? undefined : "every address"}
      {...state}
      reserveHeight={260}
      figures={
        d && (
          <Figs>
            <Fig label="HYPE" value={hypeText(d.hype)} sub={`${plural(d.withdrawals, "withdrawal")}, ${plural(d.addresses, "address", "addresses")}`} />
            <Fig label="Next 24 hours" value={hypeText(d.next24h.hype)} sub={plural(d.next24h.withdrawals, "withdrawal")} />
            <Fig label="Released, last 7 days" value={hypeText(d.released7d.hype)} sub={plural(d.released7d.withdrawals, "withdrawal")} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key ink="violet">HYPE by release day, 7 days after the withdrawal is started</Key>
            <Key>{PARTIAL_NOTE}</Key>
            {!known && <Key>From the list a public explorer keeps</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d &&
        (d.withdrawals === 0 ? (
          <p className="py-6 text-[13px] leading-5 text-text-secondary">No withdrawal is waiting.</p>
        ) : (
          // The columns already write both figures of each day: the table is for Tables only.
          <MixedBody chart={<Release days={d.days} />} table={tables && <FoldTable caption={`HYPE and withdrawals by release day, ${known ? "the addresses read" : "every address"}`} columns={releaseColumns} rows={d.days} rowId={(row) => String(row.at)} />} />
        ))}
    </Panel>
  );
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

/** One bar a rank: what the largest withdrawals down to that rank hold of all the HYPE waiting, the rank's own part bright. */
function Weight({ of }: { of: QueueWeight }) {
  return (
    <ChartFill height={300}>
      {(height) => (
        <Bars
          bars={of.ranks.map((row) => ({ key: row.id, value: row.cumulative, parts: [{ value: row.cumulative - row.share, className: "fill-series-3 opacity-35" }, { value: row.share, className: "fill-series-3" }] }))}
          label="Share of all the HYPE waiting held by the largest withdrawals, rank by rank"
          axisText={percent}
          slotText={(index) => String(index + 1)}
          from="start"
          height={height}
          tip={(index) => {
            const row = of.ranks[index];
            return (
              <>
                <TipTitle>{`Rank ${row.rank}, ${truncateAddress(row.address)}`}</TipTitle>
                <TipLine>
                  <TipFigure label="HYPE" value={hypeText(row.hype)} />
                  <TipFigure label="Of the queue" value={pctText(row.share)} />
                  <TipFigure label="With those above" value={pctText(row.cumulative)} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </ChartFill>
  );
}

const topLabel = (top: number, listed: number) => (top === 1 ? "The largest one" : top === listed && top !== 10 ? `The ${countText(top)} listed` : `The ${countText(top)} largest`);

export function PendingPanel({ all, known, state }: { all: Queue | null; known: KnownQueue | null; state: PanelOf<Queue>["state"] }) {
  const [picked, setPicked] = useState<"all" | "known">("all");
  const pageSize = useViewRows(10, 25);
  const drawing = usePanelShows("chart");
  const which = picked === "all" && all ? "all" : known ? "known" : "all";
  const d = which === "all" ? all : known;
  const weight = d ? queueWeight(d) : null;
  return (
    <Panel
      id="flows-pending"
      title="Pending withdrawals"
      suffix="largest first"
      {...state}
      status={d && d.rows.length === 0 ? "empty" : state.status}
      emptyLabel="No withdrawal is waiting"
      skeletonSize={10}
      controlWraps
      control={all && known ? <PanelSegment label="Addresses" options={[{ value: "all" as const, label: "Every address" }, { value: "known" as const, label: `The ${countText(known.scope.read)} read` }]} value={which} onChange={setPicked} /> : undefined}
      figures={
        d &&
        weight && (
          <Figs>
            {weight.tops.map((row) => (
              <Fig key={row.top} label={topLabel(row.top, weight.ranks.length)} value={pctText(row.share)} sub={`of ${hypeText(d.hype)} HYPE waiting`} />
            ))}
            {weight.rest && <Fig label={`The other ${countText(weight.rest.withdrawals)}`} value={pctText(weight.rest.share)} sub={`${hypeText(weight.rest.hype)} HYPE`} />}
          </Figs>
        )
      }
      legend={
        d && (
          <>
            {drawing && <Key ink="violet">Each bar is what the largest withdrawals down to that rank hold of the queue; its bright part is the withdrawal of the rank</Key>}
            <Key>A withdrawal is not an address: one address may have several</Key>
            {d.rows.length < d.withdrawals && <Key>{`The ${countText(d.rows.length)} largest of ${countText(d.withdrawals)} are listed`}</Key>}
          </>
        )
      }
    >
      {d && d.rows.length > 0 && (
        <MixedBody
          beside="wideTable"
          chart={weight && <Weight key={which} of={weight} />}
          table={<FoldTable key={which} caption="Pending withdrawals" columns={pendingBarColumns(Math.max(1, ...d.rows.map((row) => row.hype)))} rows={d.rows} rowId={pendingId} pageSize={pageSize} />}
        />
      )}
    </Panel>
  );
}

/** The validator of a row of the moves: its name, cut with dots where the column is too narrow for it. */
function MovedName({ address, name }: { address: string; name: string }) {
  return (
    <Link href={validatorHref(address)} title={name} className="focus-ring block max-w-[240px] truncate rounded-[2px] text-text-primary hover:underline max-[760px]:max-w-[104px]">
      {name}
    </Link>
  );
}

const MOVES_SHOWN = 6;
/** What each validator lost and gained by the moves of the addresses read over 30 days. */
export function MovesPanel({ block, state }: PanelOf<FlowEvents>) {
  const view = usePanelView();
  const d = block?.data ?? null;
  const moves = d ? movesByValidator(d) : null;
  const shown = moves ? (view === "charts" ? moves.rows : moves.rows.slice(0, MOVES_SHOWN)) : [];
  const nameOf = (address: string) => {
    const ref = moves?.rows.find((row) => row.address === address)?.ref;
    return ref ? nameText(ref) : truncateAddress(address);
  };
  return (
    <Panel
      id="flows-moves"
      title="Moves between validators"
      suffix={d ? `30d, ${scopeText(d.scope)}` : undefined}
      {...state}
      skeletonSize={10}
      figures={
        moves &&
        moves.moves > 0 && (
          <Figs>
            <Fig label="HYPE moved" value={hypeText(moves.hype)} sub={`${plural(moves.moves, "move")}, ${plural(moves.rows.length, "validator")}`} />
            {moves.busiest && <Fig label="By one address alone" value={`${countText(moves.busiest.moves)} of ${countText(moves.moves)}`} sub={`moves, ${hypeText(moves.busiest.hype)} HYPE, by ${truncateAddress(moves.busiest.address)}`} />}
          </Figs>
        )
      }
      legend={
        d &&
        moves &&
        moves.moves > 0 && (
          <>
            <Key ink="violet">Moved out of it</Key>
            <Key ink="blue">Moved into it</Key>
            <Key>A move is inferred: an undelegation followed within 24 hours by a delegation of the same address to another validator, matched by amount</Key>
            <Key>{`HYPE, ${dayText(d.from)} to ${dayText(d.to)}, the ${scopeText(d.scope)} only: it is not the net flow of every staker`}</Key>
            {shown.length < moves.rows.length && <Key>{`The ${countText(shown.length)} with the most moved, of ${countText(moves.rows.length)}`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d &&
        (moves === null ? (
          <p className="py-6 text-[13px] leading-5 text-text-secondary">{`The service sends the ${countText(d.rows.length)} largest of ${countText(d.total)} events only: a sum by validator would be wrong, so none is drawn.`}</p>
        ) : moves.moves === 0 ? (
          <p className="py-6 text-[13px] leading-5 text-text-secondary">None of these addresses moved stake between validators over 30 days.</p>
        ) : (
          <ChartFill height={24 + shown.length * 28}>
            {(height) => (
              <MirrorBars
                caption="HYPE moved out of and into each validator"
                words={{ name: "Validator", left: "Moved out", right: "Moved in", end: "Net" }}
                tones={{ left: "bg-series-3", right: "bg-series-1" }}
                height={height}
                rows={shown.map((row) => ({ id: row.address, sold: row.outHype, bought: row.inHype }))}
                name={(row) => <MovedName address={row.id} name={nameOf(row.id)} />}
                end={(row) => signedHypeText(row.bought - row.sold)}
                tip={(row) => (
                  <>
                    <TipTitle>{nameOf(row.id)}</TipTitle>
                    <TipLine>
                      <TipFigure label="Out" value={hypeText(row.sold)} />
                      <TipFigure label="In" value={hypeText(row.bought)} />
                      <TipFigure label="Net" value={signedHypeText(row.bought - row.sold)} />
                    </TipLine>
                  </>
                )}
              />
            )}
          </ChartFill>
        ))}
    </Panel>
  );
}

type KindFilter = "all" | EventKind;
export function EventsPanel({ block, state, windows }: PanelOf<FlowEvents> & { windows: FlowWindows["windows"] | null }) {
  const [window, setWindow] = useState<WindowId>("month");
  const [kind, setKind] = useState<KindFilter>("all");
  const pageSize = useViewRows(10, 25);
  const d = block?.data ?? null;
  const from = d ? (windows?.[window].from ?? d.from) : 0;
  const rows = (d?.rows ?? []).filter((row) => row.at >= from && (kind === "all" || row.kind === kind));
  const cut = d !== null && d.rows.length < d.total;
  return (
    <Panel
      id="flows-events"
      title="Largest events"
      suffix={d ? scopeText(d.scope) : undefined}
      {...state}
      status={d && d.total === 0 ? "empty" : state.status}
      emptyLabel="No event over 30 days"
      skeletonSize={10}
      controlWraps
      control={
        d && d.total > 0 ? (
          <span className="flex flex-wrap gap-2">
            <PanelSegment label="Type of event" options={[{ value: "all" as const, label: "All" }, ...(["delegated", "undelegated", "moved"] as const).map((one) => ({ value: one, label: EVENT_LABEL[one] }))]} value={kind} onChange={setKind} />
            {windows && <PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={setWindow} />}
          </span>
        ) : undefined
      }
      legend={
        d &&
        d.total > 0 && (
          <>
            <Key>A move is one row, from one validator to another: it is not new stake</Key>
            {rows.some((row) => row.rest) && <Key>{REST_NOTE}</Key>}
            {d.busiest && <Key>{`${truncateAddress(d.busiest.address)} made ${countText(d.busiest.events)} of the ${countText(d.total)} events of the 30 days`}</Key>}
            {cut && <Key>{`The ${countText(d.rows.length)} largest of ${countText(d.total)} are sent`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && d.total > 0 && (rows.length > 0 ? <FoldTable key={`${window}-${kind}`} caption="Largest staking events" columns={eventColumns(d.validators)} rows={rows} rowId={eventId} pageSize={pageSize} /> : <p className="py-6 text-[13px] leading-5 text-text-secondary">{`No ${kind === "all" ? "event" : EVENT_LABEL[kind].toLowerCase()}${kind === "all" ? "" : " event"} over ${WINDOW_WORDS[window]}${cut ? " among those listed" : ""}.`}</p>)}
    </Panel>
  );
}
