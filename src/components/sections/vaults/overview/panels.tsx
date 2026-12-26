"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { LargestVaults, OverviewGlance, VaultFlows, VaultGains, VaultSizes, VaultWindow } from "@/services/vaults";
import { Fig, Figs, PartsStrip, ReadNotes, Tile, Tiles, USER_VAULTS_DOOR, Val } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { countText, plural, shareText, signedUsdText, usdText, WINDOW_LABEL, WINDOW_OPTIONS } from "../shared/format";
import { Key } from "../shared/ink";
import { MoveLists } from "../shared/MoveList";
import type { PanelOf } from "../shared/panel";
import { largestColumns, sizeColumns } from "./columns";
import { setScope, setText } from "./labels";
import { whyMoved, WhyTable } from "./why";

const NO_BASE = "No value to compare with";

export function GlancePanel({ block, state }: PanelOf<OverviewGlance>) {
  const d = block?.data ?? null;
  return (
    <Panel id="vaults-glance" title="Vaults at a glance" suffix="HLP counted once" {...state} flush skeleton="kpis" skeletonSize={3} reserveHeight={150}>
      {d && (
        <Tiles columns={3}>
          <Tile
            label="Total value"
            value={usdText(d.totalUsd)}
            bar={<PartsStrip parts={[{ value: d.hlp.usd, ink: "blue" }, { value: d.userVaults.usd, ink: "indigo" }]} />}
            lines={[
              { label: "HLP", value: usdText(d.hlp.usd) },
              { label: "Open user vaults", value: usdText(d.userVaults.usd) },
            ]}
          />
          <Tile label="HLP share of the total" value={<Val text={shareText(d.hlp.share)} reason={NO_BASE} />} bar={<PartsStrip parts={[{ value: d.hlp.usd, ink: "blue" }, { value: d.userVaults.usd, ink: "dim" }]} />} lines={[{ label: "Includes", value: plural(d.hlp.innerVaults, "inner vault") }]} />
          <Tile
            label="Top 10 share of open user vaults"
            value={<Val text={shareText(d.topTen.shareOfUserVaults)} reason={NO_BASE} />}
            bar={<PartsStrip parts={[{ value: d.topTen.usd, ink: "indigo" }, { value: Math.max(0, d.userVaults.usd - d.topTen.usd), ink: "dim" }]} />}
            lines={[{ label: "Top 10", value: usdText(d.topTen.usd) }]}
          />
        </Tiles>
      )}
    </Panel>
  );
}

export function SizesPanel({ block, state }: PanelOf<VaultSizes>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="vaults-sizes"
      title="Vault size"
      suffix="open user vaults"
      {...state}
      skeletonSize={6}
      figures={
        d && (
          <Figs>
            <Fig lead label="Open vaults" value={countText(d.open)} sub="HLP is not one of them" />
            <Fig label="Worth $10K or more" value={countText(d.worth10k.vaults)} sub={d.worth10k.shareOfVaults === null ? undefined : `${shareText(d.worth10k.shareOfVaults)} of open vaults`} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>Closed vaults are not counted</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={USER_VAULTS_DOOR}
    >
      {d && <FoldTable caption="Open user vaults by value" columns={sizeColumns({ max: Math.max(0, ...d.classes.map((row) => row.usd)), report: false })} rows={d.classes} rowId={(row) => row.key} rowHeight={38} />}
    </Panel>
  );
}

export function FlowRankPanel({ block, state }: PanelOf<VaultFlows>) {
  const [window, setWindow] = useState<VaultWindow>("week");
  const d = block?.data ?? null;
  const now = d?.windows[window] ?? null;
  const L = WINDOW_LABEL[window];
  return (
    <Panel
      id="vaults-net-flow"
      title="Net flow"
      suffix={d ? setText(d.set) : undefined}
      controlWraps
      {...state}
      status={now && now.largestIn.length + now.largestOut.length === 0 ? "empty" : state.status}
      emptyLabel="No movement in this window"
      skeletonSize={10}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={setWindow} />}
      figures={
        now && (
          <Figs>
            <Fig lead label={`Net flow, ${L}`} value={signedUsdText(now.netUsd)} sub="deposits minus withdrawals" />
            <Fig label="Net inflows" value={signedUsdText(now.in.usd)} sub={plural(now.in.vaults, "vault")} />
            <Fig label="Net outflows" value={signedUsdText(now.out.usd)} sub={plural(now.out.vaults, "vault")} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>{`${setScope(d.set)}.`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={USER_VAULTS_DOOR}
    >
      {now && <MoveLists first={{ head: "Largest net inflows", rows: now.largestIn }} second={{ head: "Largest net outflows", rows: now.largestOut }} />}
    </Panel>
  );
}

export function GainRankPanel({ block, state }: PanelOf<VaultGains>) {
  const [window, setWindow] = useState<VaultWindow>("month");
  const d = block?.data ?? null;
  const now = d?.windows[window] ?? null;
  const L = WINDOW_LABEL[window];
  return (
    <Panel
      id="vaults-gains"
      title="Gain and loss"
      suffix={d ? setText(d.set) : undefined}
      controlWraps
      {...state}
      status={now && now.largestGains.length + now.largestLosses.length === 0 ? "empty" : state.status}
      emptyLabel="No gain and no loss in this window"
      skeletonSize={10}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={setWindow} />}
      figures={
        now && (
          <Figs>
            <Fig lead label={`Net gain, ${L}`} value={signedUsdText(now.netUsd)} sub="deposits left out" />
            <Fig label="Gained" value={signedUsdText(now.gained.usd)} sub={plural(now.gained.vaults, "vault")} />
            <Fig label="Lost" value={signedUsdText(now.lost.usd)} sub={plural(now.lost.vaults, "vault")} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>Past gain in dollars, not what a depositor earned. The return is time weighted: it can differ in sign, then none is shown.</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={USER_VAULTS_DOOR}
    >
      {now && <MoveLists withReturn first={{ head: "Largest gains", rows: now.largestGains }} second={{ head: "Largest losses", rows: now.largestLosses }} />}
    </Panel>
  );
}

/** Gains or deposits: what moved each of the largest vaults over 30 days. Drawn from the rows of the next panel, no request of its own. */
export function WhyPanel({ block, state }: PanelOf<LargestVaults>) {
  const why = block?.data ? whyMoved(block.data.rows) : null;
  return (
    <Panel
      id="vaults-why"
      title="Gains or deposits"
      suffix="the largest vaults, 30 days"
      {...state}
      status={block?.data && !why ? "empty" : state.status}
      emptyLabel="Too few vaults read one by one"
      skeletonSize={10}
      figures={
        why && (
          <Figs>
            <Fig lead label="Lost money, deposits came in" value={plural(why.lostAndFilled, "vault")} sub={`of the ${countText(why.rows.length)} drawn`} />
            <Fig label="Gained, money left" value={plural(why.gainedAndLeft, "vault")} />
            <Fig label="Gain, all" value={signedUsdText(why.gainUsd)} sub="deposits left out" />
            <Fig label="Net flow, all" value={signedUsdText(why.flowUsd)} sub="deposits minus withdrawals" />
          </Figs>
        )
      }
      legend={
        why && (
          <>
            <Key ink="blue">Gain</Key>
            <Key ink="amber">Net flow</Key>
            <Key>Left of the line is negative. Best gain first</Key>
            <Key>Net flow counts the deposits of the leader too</Key>
            {why.left > 0 && <Key>{`${plural(why.left, "vault")} not read one by one, not drawn`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
      door={USER_VAULTS_DOOR}
    >
      {why && <WhyTable why={why} caption="Gain and net flow of the largest user vaults over 30 days" />}
    </Panel>
  );
}

export function LargestPanel({ block, state }: PanelOf<LargestVaults>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="vaults-largest"
      title="Largest user vaults"
      suffix="by value"
      {...state}
      status={d && d.rows.length === 0 ? "empty" : state.status}
      emptyLabel="No open user vault"
      skeletonSize={10}
      legend={
        d && (
          <>
            <Key>Names are written by the leaders, not a recommendation</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={USER_VAULTS_DOOR}
    >
      {d && <FoldTable caption="The largest open user vaults" columns={largestColumns(block?.readAt ?? 0)} rows={d.rows} rowId={(row) => row.address} rowHeight={38} />}
    </Panel>
  );
}
