"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { FlowHour, FlowsGlance, LargestCredits } from "@/services/stable";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { Fig, Figs, PartsStrip, ReadNotes, SUPPLY_DOOR, Tile, Tiles } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { clockText, countText, dayText, plural, shareText, signedUsdText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import { reasonText } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { creditBarColumns, netHours, receiverRows } from "./columns";
import { HourFlow, NetKey } from "./HourFlow";

export function FlowsGlancePanel({ block, state }: PanelOf<FlowsGlance>) {
  const d = block?.data ?? null;
  const [linked, rest] = d ? receiverRows(d) : [];
  return (
    <Panel id="flows-glance" title="USDC over the HyperEVM route" suffix={d ? `${d.window.hours}h` : undefined} {...state} flush skeleton="kpis" skeletonSize={4} reserveHeight={150} legend={d && block?.reasons.length ? <ReadNotes block={block} /> : undefined}>
      {d && linked && rest && (
        <Tiles columns={4}>
          <Tile label="Net, in less out" value={signedUsdText(d.netUsd)} lines={[{ label: "From", value: `${dayText(d.window.from)} ${clockText(d.window.from)} UTC` }, { label: "To", value: `${dayText(d.window.to)} ${clockText(d.window.to)} UTC` }]} />
          <Tile label="In: credited to HyperCore" value={usdText(d.usd)} lines={[{ label: "Credits", value: countText(d.credits) }, { label: "Accounts credited", value: countText(d.receivingAccounts) }]} />
          <Tile label="Out: sent to HyperEVM" value={usdText(d.out.usd)} lines={[{ label: "Sends", value: countText(d.out.sends) }]} />
          <Tile label="In, to the linked contract" value={usdText(linked.usd)} bar={<PartsStrip parts={[{ value: linked.usd, ink: "amber" }, { value: rest.usd, ink: "blue" }]} />} lines={[{ label: "Of what came in", value: shareText(linked.share) }, { label: "Credits", value: countText(linked.credits) }]} />
        </Tiles>
      )}
    </Panel>
  );
}

/** What the page does not read, said once and with its reason. */
export function NotReadLine({ block }: PanelOf<FlowsGlance>) {
  const d = block?.data;
  if (!d) return null;
  return (
    <StatusLine title="One route only, HyperEVM">
      {`${reasonText(d.notRead.netFlow)}. ${reasonText(d.notRead.withdrawals)}. ${reasonText(d.notRead.mintsAndBurns)}.`}
    </StatusLine>
  );
}

export function HoursPanel({ block, state }: PanelOf<{ rows: FlowHour[] }>) {
  const rows = block?.data?.rows ?? [];
  const { mostIn, mostOut, out } = netHours(rows);
  return (
    <Panel
      id="flows-hours"
      title="Is USDC entering or leaving HyperCore?"
      suffix="By hour, UTC"
      {...state}
      status={block?.data && rows.length === 0 ? "empty" : state.status}
      emptyLabel="No hour read"
      reserveHeight={300}
      figures={
        rows.length > 0 && (
          <Figs>
            <Fig label="Hours where more left" value={`${countText(out)} of ${countText(rows.length)}`} />
            {mostIn && <Fig label="Largest net in" value={signedUsdText(mostIn.netUsd)} sub={`${dayText(mostIn.at)} ${clockText(mostIn.at)}`} />}
            {mostOut && <Fig label="Largest net out" value={signedUsdText(mostOut.netUsd)} sub={`${dayText(mostOut.at)} ${clockText(mostOut.at)}`} />}
          </Figs>
        )
      }
      legend={
        rows.length > 0 && (
          <>
            <Key ink="blue">In, to accounts</Key>
            <Key ink="amber">In, to the linked contract</Key>
            <Key ink="violet">Out</Key>
            <NetKey />
            <Key>HyperEVM route only, the hour in progress is not drawn</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {rows.length > 0 && <HourFlow rows={rows} />}
    </Panel>
  );
}

const MILLION = 1_000_000;
export function LargestPanel({ block, state }: PanelOf<LargestCredits>) {
  const [floor, setFloor] = useState<"all" | "1m">("all");
  const d = block?.data ?? null;
  const picked = d && floor === "1m" && d.from1m.count > 0 ? "1m" : "all";
  const rows = d ? (picked === "1m" ? d.rows.filter((row) => row.usd >= MILLION) : d.rows) : [];
  return (
    <Panel
      id="flows-largest"
      title="Largest credits"
      suffix={d ? `${usdText(d.fromUsd)} or more` : undefined}
      {...state}
      status={d && d.total === 0 ? "empty" : state.status}
      emptyLabel="No credit of this size in the window"
      control={
        d && d.from1m.count > 0 ? (
          <PanelSegment
            label="Size"
            options={[
              { value: "all" as const, label: `${usdText(d.fromUsd)}+ ${countText(d.total)}` },
              { value: "1m" as const, label: `$1M+ ${countText(d.from1m.count)}` },
            ]}
            value={picked}
            onChange={setFloor}
          />
        ) : undefined
      }
      skeletonSize={10}
      legend={
        d && (
          <>
            <Key>{`${plural(picked === "1m" ? d.from1m.count : d.total, "credit")}, ${usdText(picked === "1m" ? d.from1m.usd : d.usd)} together`}</Key>
            {d.rows.length < d.total && <Key>{`The ${countText(d.rows.length)} largest are listed`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
      door={SUPPLY_DOOR}
    >
      {rows.length > 0 && <FoldTable key={picked} caption="The largest credits" columns={creditBarColumns(Math.max(1, ...rows.map((row) => row.usd)))} rows={rows} rowId={(row) => `${row.at}-${row.address}-${row.usd}`} pageSize={10} />}
    </Panel>
  );
}
