"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { AgeKey, LeaderShares, UserAges, UserGains, UserGlance, UserRead, VaultLeaders, VaultWindow } from "@/services/vaults";
import { setScope, setText } from "../overview/labels";
import { Address, Fig, Figs, PartsStrip, ReadNotes, Tile, Tiles, Val } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { ageText, countText, daysText, plural, shareText, signedUsdText, usdText, WINDOW_LABEL, WINDOW_OPTIONS } from "../shared/format";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";
import { BarsFill, MirrorBars, ZeroBars } from "../shared/SideBars";
import { Twin, useTwinPart } from "../shared/Twin";
import { DEFAULT_FLOOR_USD, floorAt, floorsOf, gainScope, orMore } from "./gains";
import { ageColumns, gainColumns, leaderColumns, leaderShareColumns } from "./columns";
import { AGE_LABEL, GAIN_LABEL, LEADER_SHARE_LABEL } from "./labels";

const NO_BASE = "No value to compare with";
/** The titles of the panels that have a chart and a table of the same figures. */
export const TWIN_TITLES = {
  ages: { chart: "Is the money in old vaults, or new ones?", table: "Vault age" },
  shares: { chart: "How much is the leader's own money?", table: "Leader share" },
  gains: { chart: "Do most vaults gain?", table: "Gain since creation" },
  leaders: { chart: "Which leaders run several vaults?", table: "Leaders with several vaults" },
} as const;
const TWIN_HEIGHT = 280;

/** The keys of the two sides of a mirrored drawing. */
const SideKeys = () => (
  <>
    <Key ink="grey">Vaults</Key>
    <Key ink="blue">Dollars they hold</Key>
    <Key>Each side on its own scale</Key>
  </>
);
/** The number of vaults and their dollars, back to back, one class a row. */
function ClassBars<K extends string>({ rows, labels, height, name, caption }: { rows: readonly { key: K; vaults: number; usd: number }[]; labels: Record<K, string>; height: number; name: string; caption: string }) {
  return <MirrorBars height={height} caption={caption} head={{ name, left: "Vaults", right: "Total value" }} rows={rows.map((row) => ({ id: row.key, name: labels[row.key], left: { value: row.vaults, text: countText(row.vaults) }, right: { value: row.usd, text: usdText(row.usd) } }))} />;
}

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
  const part = useTwinPart("table");
  return (
    <Panel
      id="user-vaults-ages"
      title={TWIN_TITLES.ages[part]}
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
            {part === "chart" && <SideKeys />}
            <Key>{onPick && part === "table" ? "Counted from creation. A row filters the table" : "Counted from creation"}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <Twin
          part={part}
          table={<FoldTable caption="Open user vaults by age" columns={ageColumns({ max: Math.max(0, ...d.classes.map((row) => row.usd)), report: false, onPick })} rows={d.classes} rowId={(row) => row.key} />}
          chart={<BarsFill rows={d.classes.length} height={TWIN_HEIGHT}>{(height) => <ClassBars rows={d.classes} labels={AGE_LABEL} height={height} name="Age of a vault" caption="Open user vaults by age: how many, and what they hold" />}</BarsFill>}
        />
      )}
    </Panel>
  );
}

export function LeaderSharesPanel({ block, state }: PanelOf<LeaderShares>) {
  const part = useTwinPart("table");
  const d = block?.data ?? null;
  return (
    <Panel
      id="user-vaults-leader-share"
      title={TWIN_TITLES.shares[part]}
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
            {part === "chart" && <SideKeys />}
            <Key>Vaults read one by one only. A leader must keep at least 5% of the vault</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <Twin
          part={part}
          table={<FoldTable caption="Vaults read, by the share the leader holds" columns={leaderShareColumns({ max: Math.max(0, ...d.classes.map((row) => row.usd)), report: false })} rows={d.classes} rowId={(row) => row.key} />}
          chart={<BarsFill rows={d.classes.length} height={TWIN_HEIGHT}>{(height) => <ClassBars rows={d.classes} labels={LEADER_SHARE_LABEL} height={height} name="Leader's share" caption="Vaults read, by the share the leader holds: how many, and what they hold" />}</BarsFill>}
        />
      )}
    </Panel>
  );
}

/** "$100K+", or "All open" for the floor at zero. */
const floorLabel = (usd: number) => (usd <= 0 ? "All open" : orMore(usd).replace(" or more", "+"));

/** What the vaults gained since creation. It opens on every open vault, says who is counted, and how many closed vaults are not. */
export function UserGainsPanel({ block, state, closed }: PanelOf<UserGains> & { closed: number | null }) {
  const [chosen, setChosen] = useState(DEFAULT_FLOOR_USD);
  const d = block?.data ?? null;
  const now = floorAt(d, chosen);
  const classes = now?.classes.filter((row) => row.key !== "none" || row.vaults > 0) ?? [];
  const part = useTwinPart("table");
  const shareOfThem = (vaults: number) => (now && now.vaults > 0 ? `${shareText(vaults / now.vaults)} of ${countText(now.vaults)}, ` : "");
  return (
    <Panel
      id="user-vaults-gains"
      title={TWIN_TITLES.gains[part]}
      suffix={part === "table" ? "open vaults" : "open vaults, since creation"}
      {...state}
      skeletonSize={9}
      controlWraps
      control={d && <PanelSegment label="Value of a vault" options={floorsOf(d).map((floor) => ({ value: String(floor.floorUsd), label: floorLabel(floor.floorUsd) }))} value={String(now?.floorUsd ?? chosen)} onChange={(value) => setChosen(Number(value))} />}
      figures={
        now && (
          <Figs>
            <Fig lead label="Gained" value={countText(now.gained.vaults)} sub={`${shareOfThem(now.gained.vaults)}${signedUsdText(now.gained.usd)}`} />
            <Fig label="Lost" value={countText(now.lost.vaults)} sub={`${shareOfThem(now.lost.vaults)}${signedUsdText(now.lost.usd)}`} />
            <Fig label="Net gain" value={signedUsdText(now.netUsd)} sub="all of them together" />
          </Figs>
        )
      }
      legend={
        d &&
        now && (
          <>
            {part === "chart" && (
              <>
                <Key ink="blue">Vaults that gained</Key>
                <Key ink="loss">Vaults that lost</Key>
              </>
            )}
            {gainScope(d, now, closed).map((line) => (
              <Key key={line}>{line}</Key>
            ))}
            <Key>Past gain in dollars, deposits left out. The bar is the number of vaults</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {now && (
        <Twin
          part={part}
          table={<FoldTable caption="Open user vaults by gain since creation" columns={gainColumns({ max: Math.max(0, ...now.classes.map((row) => row.vaults)), report: false })} rows={classes} rowId={(row) => row.key} />}
          chart={
            <BarsFill rows={classes.length} height={TWIN_HEIGHT}>
              {(height) => (
                <ZeroBars
                  height={height}
                  caption="Number of open user vaults by gain since creation: losses left, gains right"
                  head={{ name: "Gain since creation", value: "Vaults" }}
                  rows={classes.map((row) => {
                    const lost = row.key.startsWith("loss");
                    return { id: row.key, name: GAIN_LABEL[row.key], value: lost ? -row.vaults : row.vaults, text: countText(row.vaults), ink: lost ? "loss" : row.key === "none" ? "grey" : "blue" };
                  })}
                />
              )}
            </BarsFill>
          }
        />
      )}
    </Panel>
  );
}

export function LeadersPanel({ block, state, onPick }: PanelOf<VaultLeaders> & { onPick?: (leader: string) => void }) {
  const part = useTwinPart("table");
  const d = block?.data ?? null;
  return (
    <Panel
      id="user-vaults-leaders"
      title={TWIN_TITLES.leaders[part]}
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
            {part === "chart" && (
              <>
                <Key ink="grey">Open vaults</Key>
                <Key ink="blue">Dollars they hold</Key>
                <Key>Each side on its own scale</Key>
              </>
            )}
            <Key>{`Two open vaults or more, worth ${usdText(d.floorUsd).replace(".0", "")} or more together. Counted by address: two may be one person`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && d.rows.length > 0 && (
        <Twin
          part={part}
          table={<FoldTable caption="Leader addresses with several open vaults" columns={leaderColumns({ onPick })} rows={d.rows} rowId={(row) => row.leader} />}
          chart={
            <BarsFill rows={d.rows.length} height={TWIN_HEIGHT}>
              {(height) => (
                <MirrorBars
                  height={height}
                  caption="Leader addresses with several open vaults: how many, and what they hold"
                  head={{ name: "Leader", left: "Open vaults", right: "Their value" }}
                  rows={d.rows.map((row) => ({ id: row.leader, name: <Address address={row.leader} />, left: { value: row.vaults, text: countText(row.vaults) }, right: { value: row.usd, text: usdText(row.usd) } }))}
                />
              )}
            </BarsFill>
          }
        />
      )}
    </Panel>
  );
}
