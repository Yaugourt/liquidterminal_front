"use client";

import type { AgeKey, LeaderShares, UserAges, UserGains, VaultLeaders } from "@/services/vaults";
import { Address, RowBar, Val } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import { countText, shareText, signedUsdText, usdText } from "../shared/format";
import { AGE_LABEL, GAIN_LABEL, LEADER_SHARE_LABEL } from "./labels";

const NO_BASE = "No value to compare with";
const ROW_BUTTON = "focus-ring rounded-[2px] text-left hover:underline hover:decoration-text-tertiary hover:underline-offset-[3px]";

type AgeRow = UserAges["classes"][number];
/** @param onPick Makes a class a filter of the table (Screen only). */
export function ageColumns({ max, report, onPick }: { max: number; report: boolean; onPick?: (key: AgeKey) => void }): FoldColumn<AgeRow>[] {
  return [
    {
      id: "class",
      header: "Age of a vault",
      width: "minmax(0,1.4fr)",
      cell: (row) =>
        onPick && row.vaults > 0 ? (
          <button type="button" title="Filter the table" onClick={() => onPick(row.key)} className={ROW_BUTTON}>
            {AGE_LABEL[row.key]}
          </button>
        ) : (
          AGE_LABEL[row.key]
        ),
    },
    ...(report ? [] : [{ id: "bar", header: "", width: "minmax(40px,1fr)", desktopOnly: true, captureHide: true, cell: (row: AgeRow) => <RowBar value={row.usd} max={max} /> }]),
    { id: "usd", header: "Total value", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
    ...(report ? [{ id: "share", header: "Share", width: "auto", numeric: true, cell: (row: AgeRow) => <Val text={shareText(row.share)} reason={NO_BASE} /> }] : []),
    { id: "vaults", header: "Vaults", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.vaults) },
  ];
}

type ShareRow = LeaderShares["classes"][number];
export function leaderShareColumns({ max, report }: { max: number; report: boolean }): FoldColumn<ShareRow>[] {
  return [
    { id: "class", header: "Share the leader holds", width: "minmax(0,1.4fr)", cell: (row) => LEADER_SHARE_LABEL[row.key] },
    ...(report ? [] : [{ id: "bar", header: "", width: "minmax(40px,1fr)", desktopOnly: true, captureHide: true, cell: (row: ShareRow) => <RowBar value={row.usd} max={max} /> }]),
    { id: "usd", header: "Total value", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
    { id: "vaults", header: "Vaults", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.vaults) },
  ];
}

type GainRow = UserGains["floors"][number]["classes"][number];
/** The bar is the number of vaults, the figure that the classes share. */
export function gainColumns({ max, report }: { max: number; report: boolean }): FoldColumn<GainRow>[] {
  return [
    { id: "class", header: "Gain since creation", width: "minmax(0,1.6fr)", cell: (row) => GAIN_LABEL[row.key] },
    ...(report ? [] : [{ id: "bar", header: "", width: "minmax(40px,1fr)", desktopOnly: true, captureHide: true, cell: (row: GainRow) => <RowBar value={row.vaults} max={max} ink={row.key.startsWith("loss") ? "indigo" : "blue"} /> }]),
    { id: "vaults", header: "Vaults", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.vaults) },
    { id: "usd", header: "Total", width: "auto", numeric: true, phone: true, cell: (row) => signedUsdText(row.usd) },
  ];
}

type LeaderRow = VaultLeaders["rows"][number];
/** @param onPick Shows the vaults of a leader in the table (Screen only). */
export function leaderColumns({ onPick }: { onPick?: (leader: string) => void }): FoldColumn<LeaderRow>[] {
  return [
    { id: "leader", header: "Leader", width: "minmax(0,1fr)", cell: (row) => <Address address={row.leader} /> },
    {
      id: "vaults",
      header: "Open vaults",
      width: "auto",
      numeric: true,
      phone: true,
      cell: (row) =>
        onPick ? (
          <button type="button" title="Show them in the table" onClick={() => onPick(row.leader)} className={`${ROW_BUTTON} underline decoration-border-strong underline-offset-[3px]`}>
            {countText(row.vaults)}
          </button>
        ) : (
          countText(row.vaults)
        ),
    },
    { id: "usd", header: "Their value", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  ];
}
