"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { CreditHour, FlowsGlance, LargestCredits } from "@/services/stable";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { Fig, Figs, PartsStrip, ReadNotes, SUPPLY_DOOR, Tile, Tiles } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { clockText, countText, dayText, HOUR_MS, plural, shareText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import { reasonText } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { SeriesChart } from "../shared/SeriesChart";
import { creditBarColumns, receiverRows } from "./columns";

export function FlowsGlancePanel({ block, state }: PanelOf<FlowsGlance>) {
  const d = block?.data ?? null;
  const [linked, rest] = d ? receiverRows(d) : [];
  return (
    <Panel id="flows-glance" title="USDC credited to HyperCore" suffix={d ? `${d.window.hours}h` : undefined} {...state} flush skeleton="kpis" skeletonSize={3} reserveHeight={150} legend={d && block?.reasons.length ? <ReadNotes block={block} /> : undefined}>
      {d && linked && rest && (
        <Tiles columns={3}>
          <Tile label="Credited" value={usdText(d.usd)} lines={[{ label: "Credits", value: countText(d.credits) }, { label: "From", value: `${dayText(d.window.from)} ${clockText(d.window.from)} UTC` }, { label: "To", value: `${dayText(d.window.to)} ${clockText(d.window.to)} UTC` }]} />
          <Tile label="To the linked contract" value={usdText(linked.usd)} bar={<PartsStrip parts={[{ value: linked.usd, ink: "amber" }, { value: rest.usd, ink: "blue" }]} />} lines={[{ label: "Of what was credited", value: shareText(linked.share) }, { label: "Credits", value: countText(linked.credits) }]} />
          <Tile label="Accounts credited" value={countText(d.receivingAccounts)} note="The linked contract is one of them. The ledger does not say which user stands behind its credits: this is not a count of users." />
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
    <StatusLine title="Not read: withdrawals, net flow, mints and burns over a day">
      {`${reasonText(d.notRead.withdrawals)}. ${reasonText(d.notRead.mintsAndBurns)}.`}
    </StatusLine>
  );
}

export function HoursPanel({ block, state, glance }: PanelOf<{ rows: CreditHour[] }> & { glance: FlowsGlance | null }) {
  const rows = block?.data?.rows ?? [];
  const busiest = glance?.busiestHour ?? null;
  const top = busiest ? rows.findIndex((row) => row.at === busiest.at) : -1;
  const quiet = rows.length > 0 ? rows.reduce((low, row) => (row.usd < low.usd ? row : low)) : null;
  return (
    <Panel
      id="flows-hours"
      title="By hour"
      suffix="UTC"
      {...state}
      status={block?.data && rows.length === 0 ? "empty" : state.status}
      emptyLabel="No hour read"
      reserveHeight={260}
      figures={
        busiest &&
        quiet && (
          <Figs>
            <Fig label="Busiest hour" value={usdText(busiest.usd)} sub={`${dayText(busiest.at)} ${clockText(busiest.at)}, ${plural(busiest.credits, "credit")}`} />
            <Fig label="Quietest hour" value={usdText(quiet.usd)} sub={`${dayText(quiet.at)} ${clockText(quiet.at)}, ${plural(quiet.credits, "credit")}`} />
          </Figs>
        )
      }
      legend={
        rows.length > 0 && (
          <>
            <Key ink="blue">USDC credited in the hour</Key>
            <Key>The hour in progress is not drawn</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {rows.length > 0 && (
        <SeriesChart
          from={rows[0].at}
          step={HOUR_MS}
          values={rows.map((row) => row.usd)}
          kind="bars"
          ink="blue"
          label="USDC credited to HyperCore, hour by hour"
          mark={top >= 0 && busiest ? { index: top, text: usdText(busiest.usd) } : undefined}
          tip={(index) => (
            <>
              <TipTitle>{`${dayText(rows[index].at)} ${clockText(rows[index].at)} UTC, 1 hour`}</TipTitle>
              <TipLine>
                <TipFigure label="Credited" value={usdText(rows[index].usd)} />
                <TipFigure label="Credits" value={countText(rows[index].credits)} />
              </TipLine>
            </>
          )}
        />
      )}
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
