"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { LargestVaults, OverviewGlance, VaultFlows, VaultGains, VaultResults, VaultSizes, VaultWindow } from "@/services/vaults";
import { Fig, Figs, PartsStrip, ReadNotes, Tile, Tiles, USER_VAULTS_DOOR, Val } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { countText, plural, returnText, shareText, signedUsdText, usdText, WINDOW_LABEL, WINDOW_OPTIONS } from "../shared/format";
import { Key } from "../shared/ink";
import { MoveLists } from "../shared/MoveList";
import type { PanelOf } from "../shared/panel";
import { largestColumns, sizeColumns } from "./columns";
import { FlowDots, FlowKeys, paidShare, RiskDots, RiskKeys } from "./dots";
import { setScope, setText } from "./labels";
import { flowOf, HARD_FALL, riskOf } from "./results";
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

const DOTS_HEIGHT = 360;
const WHO_OPTIONS = [
  { value: "all", label: "All read" },
  { value: "largest", label: "Ten largest" },
] as const;

/** Which vaults paid for their risk: the return of 30 days against the deepest fall on the way, one dot per vault read. */
export function RiskPanel({ block, state }: PanelOf<VaultResults>) {
  const risk = block?.data ? riskOf(block.data) : null;
  return (
    <Panel
      id="vaults-risk"
      title="Which vaults paid for their risk?"
      suffix="30 days"
      {...state}
      status={block?.data && !risk ? "empty" : state.status}
      emptyLabel="The falls of the vaults are being read, one vault after the other"
      skeleton="block"
      reserveHeight={DOTS_HEIGHT}
      figures={
        risk && (
          <Figs>
            <Fig lead label="Gained more than their deepest fall" value={plural(risk.paid, "vault")} sub={`of the ${countText(risk.rows.length)} drawn, ${paidShare(risk)}`} />
            <Fig label="Median deepest fall" value={returnText(risk.medianFall, true)} />
            <Fig label={`Fell ${shareText(HARD_FALL).replace(".0", "")} or more`} value={plural(risk.hard, "vault")} sub={`${countText(risk.hardAndUp)} ended higher`} />
          </Figs>
        )
      }
      legend={
        risk &&
        block?.data && (
          <>
            <RiskKeys risk={risk} hours={block.data.hoursBetweenPoints} />
            <ReadNotes block={block} />
          </>
        )
      }
      door={USER_VAULTS_DOOR}
    >
      {risk && <RiskDots risk={risk} height={DOTS_HEIGHT} />}
    </Panel>
  );
}

/**
 * Do deposits follow results: the net flow of 30 days against the result, one dot per vault read, or the two in dollars
 * for each of the largest vaults. No request of its own: the second view is drawn from the rows of the next panel, and it is
 * the only one when the service does not give the first.
 */
export function WhyPanel({ all, largest }: { all: PanelOf<VaultResults>; largest: PanelOf<LargestVaults> }) {
  const [chosen, setChosen] = useState<(typeof WHO_OPTIONS)[number]["value"]>("all");
  const flow = all.block?.data ? flowOf(all.block.data) : null;
  const why = largest.block?.data ? whyMoved(largest.block.data.rows) : null;
  const view = flow && chosen === "all" ? "all" : "largest";
  const { block, state } = view === "all" ? all : largest;
  return (
    <Panel
      id="vaults-why"
      title="Do deposits follow results?"
      suffix="30 days"
      control={flow && why ? <PanelSegment label="Vaults" options={WHO_OPTIONS} value={view} onChange={setChosen} /> : undefined}
      {...state}
      status={block?.data && !flow && !why ? "empty" : state.status}
      emptyLabel="Too few vaults read one by one"
      skeleton="block"
      reserveHeight={DOTS_HEIGHT}
      figures={
        view === "all" && flow ? (
          <Figs>
            <Fig lead label="Money moved with the result" value={plural(flow.withResult, "vault")} sub={`of ${countText(flow.moved)} where money moved`} />
            <Fig label="Lost money, deposits came in" value={plural(flow.lostIn, "vault")} sub={`of ${countText(flow.lost)} that lost`} />
            <Fig label="Gained, money left" value={plural(flow.gainedOut, "vault")} sub={`of ${countText(flow.gained)} that gained`} />
          </Figs>
        ) : (
          why && (
            <Figs>
              <Fig lead label="Lost money, deposits came in" value={plural(why.lostAndFilled, "vault")} sub={`of the ${countText(why.rows.length)} drawn`} />
              <Fig label="Gained, money left" value={plural(why.gainedAndLeft, "vault")} />
              <Fig label="Gain, all" value={signedUsdText(why.gainUsd)} />
              <Fig label="Net flow, all" value={signedUsdText(why.flowUsd)} />
            </Figs>
          )
        )
      }
      legend={
        view === "all" && flow ? (
          <>
            <FlowKeys flow={flow} />
            <ReadNotes block={block} />
          </>
        ) : (
          why && (
            <>
              <Key ink="blue">Gain</Key>
              <Key ink="amber">Net flow</Key>
              <Key>Left of the line is negative. Best gain first</Key>
              <Key>Net flow: deposits minus withdrawals, those of the leader too</Key>
              {why.left > 0 && <Key>{`${plural(why.left, "vault")} not read one by one, not drawn`}</Key>}
              <ReadNotes block={block} />
            </>
          )
        )
      }
      door={USER_VAULTS_DOOR}
    >
      {view === "all" && flow ? <FlowDots flow={flow} height={DOTS_HEIGHT} /> : why && <WhyTable why={why} caption="Gain and net flow of the largest user vaults over 30 days" />}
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
