"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { AgeKey, LeaderShares, UserAges, UserGains, UserGlance, UserRead, VaultLeaders, VaultWindow } from "@/services/vaults";
import { setScope, setText } from "../overview/labels";
import { Fig, Figs, PartsStrip, ReadNotes, Tile, Tiles, Val } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { ageText, countText, daysText, plural, shareText, signedUsdText, usdText, WINDOW_LABEL, WINDOW_OPTIONS } from "../shared/format";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";
import { ageColumns, gainColumns, leaderColumns, leaderShareColumns } from "./columns";

const NO_BASE = "No value to compare with";

export function UserGlancePanel({ block, state }: PanelOf<UserGlance>) {
  const d = block?.data ?? null;
  const at = block?.readAt ?? null;
  return (
    <Panel id="user-vaults-glance" title="User vaults at a glance" suffix="open vaults" {...state} flush skeleton="kpis" skeletonSize={4} reserveHeight={170}>
      {d && (
        <Tiles columns={4}>
          <Tile
            label="Open user vaults"
            value={countText(d.open)}
            lines={[
              { label: "Their value", value: usdText(d.usd) },
              { label: "Empty", value: countText(d.empty) },
            ]}
          />
          <Tile
            label="Worth $10K or more"
            value={countText(d.worth10k.vaults)}
            bar={<PartsStrip parts={[{ value: d.worth10k.usd, ink: "blue" }, { value: Math.max(0, d.usd - d.worth10k.usd), ink: "dim" }]} />}
            lines={[
              { label: "Their value", value: usdText(d.worth10k.usd) },
              { label: "Share of the value", value: <Val text={shareText(d.worth10k.share)} reason={NO_BASE} /> },
            ]}
          />
          <Tile
            label="Top 10, share of the value"
            value={<Val text={shareText(d.topTen.share)} reason={NO_BASE} />}
            bar={<PartsStrip parts={[{ value: d.topTen.usd, ink: "indigo" }, { value: Math.max(0, d.usd - d.topTen.usd), ink: "dim" }]} />}
            lines={[
              { label: "Top 50", value: <Val text={shareText(d.topFifty.share)} reason={NO_BASE} /> },
              { label: "Top 100", value: <Val text={shareText(d.topHundred.share)} reason={NO_BASE} /> },
            ]}
          />
          <Tile
            label="Median age"
            value={<Val text={daysText(d.medianAgeDays)} reason="No open vault" />}
            lines={[
              { label: "$10K or more", value: <Val text={daysText(d.medianAgeDaysWorth10k)} reason="No such vault" /> },
              { label: "Newest", value: <Val text={ageText(d.newestCreatedAt, at)} reason="No open vault" /> },
              { label: "Oldest", value: <Val text={ageText(d.oldestCreatedAt, at)} reason="No open vault" /> },
            ]}
          />
        </Tiles>
      )}
    </Panel>
  );
}

export function ReadPanel({ block, state }: PanelOf<UserRead>) {
  const [window, setWindow] = useState<VaultWindow>("month");
  const d = block?.data ?? null;
  const now = d?.windows[window] ?? null;
  const L = WINDOW_LABEL[window];
  return (
    <Panel
      id="user-vaults-read"
      title="The largest vaults"
      suffix={d ? setText(d.set) : undefined}
      {...state}
      flush
      skeleton="kpis"
      skeletonSize={4}
      reserveHeight={170}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={setWindow} />}
      legend={
        d && (
          <>
            <Key>{`${setScope(d.set)}.`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && now && (
        <Tiles columns={4}>
          <Tile
            label={`Net flow, ${L}`}
            value={signedUsdText(now.flow.netUsd)}
            lines={[
              { label: `${plural(now.flow.in.vaults, "vault")} in`, value: signedUsdText(now.flow.in.usd) },
              { label: `${plural(now.flow.out.vaults, "vault")} out`, value: signedUsdText(now.flow.out.usd) },
            ]}
          />
          <Tile
            label={`Gain, ${L}`}
            value={signedUsdText(now.gain.netUsd)}
            lines={[
              { label: `${plural(now.gain.gained.vaults, "vault")} gained`, value: signedUsdText(now.gain.gained.usd) },
              { label: `${plural(now.gain.lost.vaults, "vault")} lost`, value: signedUsdText(now.gain.lost.usd) },
            ]}
          />
          <Tile label="Value they hold" value={usdText(d.set.usd)} bar={<PartsStrip parts={[{ value: d.set.shareOfUserVaults ?? 0, ink: "blue" }, { value: 1 - (d.set.shareOfUserVaults ?? 0), ink: "dim" }]} />} lines={[{ label: "Of the open value", value: <Val text={shareText(d.set.shareOfUserVaults)} reason={NO_BASE} /> }]} />
          <Tile
            label="Deposits off"
            value={countText(d.depositsOff.vaults)}
            bar={<PartsStrip parts={[{ value: d.depositsOff.usd, ink: "indigo" }, { value: d.depositsOn.usd, ink: "dim" }]} />}
            lines={[
              { label: "Their value", value: usdText(d.depositsOff.usd) },
              { label: `${countText(d.depositsOn.vaults)} with deposits on`, value: usdText(d.depositsOn.usd) },
            ]}
          />
        </Tiles>
      )}
    </Panel>
  );
}

export function AgesPanel({ block, state, onPick }: PanelOf<UserAges> & { onPick?: (key: AgeKey) => void }) {
  const d = block?.data ?? null;
  const old = d?.classes.find((row) => row.key === "over2y");
  return (
    <Panel
      id="user-vaults-ages"
      title="Vault age"
      suffix="open vaults"
      {...state}
      skeletonSize={6}
      figures={
        d && (
          <Figs>
            <Fig lead label="Under 1 year" value={countText(d.underOneYear.vaults)} sub={`${usdText(d.underOneYear.usd)} held`} />
            {old && <Fig label="2 years or more" value={countText(old.vaults)} sub={old.share === null ? undefined : `${shareText(old.share)} of the value`} />}
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>{onPick ? "Counted from creation. A row filters the table" : "Counted from creation"}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && <FoldTable caption="Open user vaults by age" columns={ageColumns({ max: Math.max(0, ...d.classes.map((row) => row.usd)), report: false, onPick })} rows={d.classes} rowId={(row) => row.key} />}
    </Panel>
  );
}

export function LeaderSharesPanel({ block, state }: PanelOf<LeaderShares>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="user-vaults-leader-share"
      title="Leader share"
      suffix={d ? `${plural(d.read, "vault")} read` : undefined}
      {...state}
      skeletonSize={5}
      figures={
        d && (
          <Figs>
            <Fig lead label="At the 5% minimum" value={countText(d.atMinimum.vaults)} sub="5.5% or less" />
            <Fig label="Leader holds over half" value={countText(d.overHalf.vaults)} sub={d.overHalf.share === null ? undefined : `${shareText(d.overHalf.share)} of their value`} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>Vaults read one by one only. A leader must keep at least 5% of the vault</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && <FoldTable caption="Vaults read, by the share the leader holds" columns={leaderShareColumns({ max: Math.max(0, ...d.classes.map((row) => row.usd)), report: false })} rows={d.classes} rowId={(row) => row.key} />}
    </Panel>
  );
}

/** "$100K+", or "All open" for the floor at zero. */
const floorLabel = (usd: number) => (usd <= 0 ? "All open" : `${usdText(usd).replace(/\.0+(?=[KM])/, "")}+`);

export function UserGainsPanel({ block, state }: PanelOf<UserGains>) {
  const [chosen, setChosen] = useState("10000");
  const d = block?.data ?? null;
  const now = d ? (d.floors.find((floor) => String(floor.floorUsd) === chosen) ?? d.floors[0] ?? null) : null;
  return (
    <Panel
      id="user-vaults-gains"
      title="Gain since creation"
      {...state}
      skeletonSize={9}
      controlWraps
      control={d && <PanelSegment label="Value of a vault" options={d.floors.map((floor) => ({ value: String(floor.floorUsd), label: floorLabel(floor.floorUsd) }))} value={now ? String(now.floorUsd) : chosen} onChange={setChosen} />}
      figures={
        now && (
          <Figs>
            <Fig lead label="Net gain" value={signedUsdText(now.netUsd)} sub={`of ${plural(now.vaults, "vault")}`} />
            <Fig label="Gained" value={countText(now.gained.vaults)} sub={`${signedUsdText(now.gained.usd)} in all`} />
            <Fig label="Lost" value={countText(now.lost.vaults)} sub={`${signedUsdText(now.lost.usd)} in all`} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>Past gain in dollars, deposits left out. The bar is the number of vaults</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {now && <FoldTable caption="Open user vaults by gain since creation" columns={gainColumns({ max: Math.max(0, ...now.classes.map((row) => row.vaults)), report: false })} rows={now.classes.filter((row) => row.key !== "none" || row.vaults > 0)} rowId={(row) => row.key} />}
    </Panel>
  );
}

export function LeadersPanel({ block, state, onPick }: PanelOf<VaultLeaders> & { onPick?: (leader: string) => void }) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="user-vaults-leaders"
      title="Leaders with several vaults"
      suffix="open vaults"
      {...state}
      skeletonSize={8}
      figures={
        d && (
          <Figs>
            <Fig lead label="Leaders" value={countText(d.leaders)} sub="addresses with an open vault" />
            <Fig label="With several" value={countText(d.several.leaders)} sub={`${usdText(d.several.usd)} held`} />
            <Fig label="Most vaults" value={countText(d.mostVaults)} sub="open, one address" />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>{`Two open vaults or more, worth ${usdText(d.floorUsd).replace(".0", "")} or more together. Counted by address: two may be one person`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && d.rows.length > 0 && <FoldTable caption="Leader addresses with several open vaults" columns={leaderColumns({ onPick })} rows={d.rows} rowId={(row) => row.leader} />}
    </Panel>
  );
}
