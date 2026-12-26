"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { EventKind, FlowEvents, FlowWindows, KnownQueue, Queue, StakeChange, WindowId } from "@/services/validators";
import { Fig, Figs, ReadNotes, SET_DOOR, STAKERS_DOOR } from "../shared/bits";
import { DayColumns } from "../shared/chart-bits";
import { EVENT_LABEL, eventColumns, eventId, REST_NOTE } from "../shared/columns";
import { FoldTable } from "../shared/FoldTable";
import { countText, dayText, hypeText, newcomerText, plural, scopeLine, scopeText, signedHypeText, spanText, stampText, weekdayText, WINDOW_OPTIONS, WINDOW_WORDS } from "../shared/format";
import { BarRows } from "../shared/HeadFigures";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";
import { ChangeBar, changeColumns, pendingBarColumns, pendingId } from "./columns";
import { FlowBars } from "./FlowBars";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";

export function ChangePanel({ block, state }: PanelOf<StakeChange>) {
  const d = block?.data ?? null;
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
      {d && <FoldTable caption="Stake change by validator, the largest first" columns={changeColumns(d.from, d.to, max)} rows={d.rows} rowId={(row) => row.validator.address} pageSize={10} under={(row) => <ChangeBar value={row.changeHype} max={max} />} />}
    </Panel>
  );
}

export function WindowsPanel({ block, state }: PanelOf<FlowWindows>) {
  const [window, setWindow] = useState<WindowId>("month");
  const phone = useIsPhone();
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
      {one && (quiet ? <p className="py-6 text-[13px] leading-5 text-text-secondary">{`None of these addresses delegated or undelegated over ${WINDOW_WORDS[window]}.`}</p> : <FlowBars of={one} />)}
    </Panel>
  );
}

const PARTIAL_NOTE = "* Part of a day: the first counts what is released after the reading, the last only withdrawals started before it";
function Release({ days }: { days: Queue["days"] }) {
  const phone = useIsPhone();
  if (phone) return <BarRows rows={days.map((day) => ({ id: String(day.at), label: `${weekdayText(day.at)}${day.partial ? "*" : ""}`, parts: [{ value: day.hype, ink: "violet" }], value: day.hype === 0 ? "none" : hypeText(day.hype) }))} />;
  return <DayColumns days={days.map((day) => ({ id: String(day.at), label: weekdayText(day.at), value: day.hype, partial: day.partial }))} />;
}

/** The queue of every address, or of the addresses read when `scope` is there. */
export function QueuePanel({ block, state, known }: PanelOf<Queue> & { known: boolean }) {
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
      {d && (d.withdrawals === 0 ? <p className="py-6 text-[13px] leading-5 text-text-secondary">No withdrawal is waiting.</p> : <Release days={d.days} />)}
    </Panel>
  );
}

export function PendingPanel({ all, known, state }: { all: Queue | null; known: KnownQueue | null; state: PanelOf<Queue>["state"] }) {
  const [picked, setPicked] = useState<"all" | "known">("all");
  const which = picked === "all" && all ? "all" : known ? "known" : "all";
  const d = which === "all" ? all : known;
  return (
    <Panel
      id="flows-pending"
      title="Pending withdrawals"
      suffix="largest first"
      {...state}
      status={d && d.rows.length === 0 ? "empty" : state.status}
      emptyLabel="No withdrawal is waiting"
      skeletonSize={10}
      control={all && known ? <PanelSegment label="Addresses" options={[{ value: "all" as const, label: "Every address" }, { value: "known" as const, label: `The ${countText(known.scope.read)} read` }]} value={which} onChange={setPicked} /> : undefined}
      legend={d && d.rows.length < d.withdrawals && <Key>{`The ${countText(d.rows.length)} largest of ${countText(d.withdrawals)} are listed`}</Key>}
    >
      {d && d.rows.length > 0 && <FoldTable key={which} caption="Pending withdrawals" columns={pendingBarColumns(Math.max(1, ...d.rows.map((row) => row.hype)))} rows={d.rows} rowId={pendingId} pageSize={10} />}
    </Panel>
  );
}

type KindFilter = "all" | EventKind;
export function EventsPanel({ block, state, windows }: PanelOf<FlowEvents> & { windows: FlowWindows["windows"] | null }) {
  const [window, setWindow] = useState<WindowId>("month");
  const [kind, setKind] = useState<KindFilter>("all");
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
      {d && d.total > 0 && (rows.length > 0 ? <FoldTable key={`${window}-${kind}`} caption="Largest staking events" columns={eventColumns(d.validators)} rows={rows} rowId={eventId} pageSize={10} /> : <p className="py-6 text-[13px] leading-5 text-text-secondary">{`No ${kind === "all" ? "event" : EVENT_LABEL[kind].toLowerCase()}${kind === "all" ? "" : " event"} over ${WINDOW_WORDS[window]}${cut ? " among those listed" : ""}.`}</p>)}
    </Panel>
  );
}
