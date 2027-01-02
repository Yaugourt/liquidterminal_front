"use client";

import { MarketName } from "@/components/socle/DexTag";
import { cn } from "@/lib/utils";
import type { Depositor, LedgerWindow, VaultPosition } from "@/services/vaults";
import { Address, RowBar, Tag, Val } from "./bits";
import type { FoldColumn } from "./FoldTable";
import { clockText, countText, dayText, dayYearText, priceText, shareText, signedUsdText, usdText } from "./format";

/*
 * The columns the pages share, Screen and Report from one definition, so a figure is never written in two ways.
 */

const SIDE = { long: { text: "Long", tone: "text-up" }, short: { text: "Short", tone: "text-down" } } as const;

/** @param accountName Names the account of a position (HLP holds them in several); absent on the page of one vault. */
export function positionColumns({ accountName, withLiquidation }: { accountName?: (address: string) => string; withLiquidation: boolean }): FoldColumn<VaultPosition>[] {
  return [
    {
      id: "market",
      header: "Market",
      width: "minmax(132px,1fr)",
      cell: (row) => (
        <span className="inline-flex min-w-0 items-center gap-2">
          <MarketName id={row.market} />
          <span className={cn("text-[12px]", SIDE[row.side].tone)}>{SIDE[row.side].text}</span>
        </span>
      ),
    },
    ...(accountName ? [{ id: "account", header: "Account", width: "minmax(110px,1fr)", cell: (row: VaultPosition) => <span title={row.account}>{accountName(row.account)}</span> }] : []),
    { id: "value", header: "Size", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.valueUsd) },
    { id: "share", header: "Of account", width: "auto", numeric: true, cell: (row) => <Val text={shareText(row.shareOfAccount)} reason="The account has no value to compare with" /> },
    { id: "entry", header: "Entry", width: "auto", numeric: true, cell: (row) => <Val text={priceText(row.entryPrice)} reason="No entry price given" /> },
    { id: "unrealized", header: "Unrealised", width: "auto", numeric: true, phone: true, cell: (row) => signedUsdText(row.unrealizedUsd) },
    { id: "leverage", header: "Leverage", width: "auto", numeric: true, cell: (row) => `${countText(row.leverage)}x ${row.marginMode}` },
    { id: "margin", header: "Margin used", width: "auto", numeric: true, cell: (row) => usdText(row.marginUsedUsd) },
    ...(withLiquidation ? [{ id: "liquidation", header: "Liquidation", width: "auto", numeric: true, cell: (row: VaultPosition) => <Val text={priceText(row.liquidationPrice)} reason="Hyperliquid gives none: no price is in reach of a liquidation" /> }] : []),
  ];
}

/** @param of What the shares are of: "HLP", "vault". @param readAt The reading the lock-ups are judged at. */
export function depositorColumns({ of, readAt }: { of: string; readAt: number }): FoldColumn<Depositor>[] {
  return [
    {
      id: "depositor",
      header: "Depositor",
      width: "minmax(186px,1fr)",
      cell: (row) => (
        <span className="inline-flex items-center gap-2">
          <Address address={row.address} />
          {row.leader && <Tag>leader</Tag>}
        </span>
      ),
    },
    { id: "value", header: "Value", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.valueUsd) },
    { id: "share", header: `Share of ${of}`, width: "auto", numeric: true, cell: (row) => <Val text={shareText(row.share)} reason="The vault has no value to compare with" /> },
    { id: "gain", header: "Gain since entry", width: "auto", numeric: true, cell: (row) => signedUsdText(row.gainSinceEntryUsd) },
    { id: "days", header: "Days", width: "auto", numeric: true, cell: (row) => countText(row.days) },
    { id: "entered", header: "Entered", width: "auto", numeric: true, cell: (row) => dayYearText(row.enteredAt) },
    { id: "lock", header: "Lock-up", width: "minmax(118px,auto)", cell: (row) => (row.lockedUntil > readAt ? `Until ${dayText(row.lockedUntil)}, ${clockText(row.lockedUntil)}` : "Unlocked") },
  ];
}

/** The same columns with a bar of the value, for the full width of the Screen. */
export function depositorBarColumns({ max, ...rest }: { of: string; readAt: number; max: number }): FoldColumn<Depositor>[] {
  const [depositor, ...figures] = depositorColumns(rest);
  return [{ ...depositor, width: "auto" }, { id: "bar", header: "", width: "minmax(0,1fr)", desktopOnly: true, cell: (row) => <RowBar value={row.valueUsd} max={max} className="min-w-[48px]" /> }, ...figures];
}

type Bucket = LedgerWindow["buckets"][number];
/** What came in and went out, one row an hour or a day. The first and the last are partial: the legend says it. */
export function bucketColumns(step: LedgerWindow["step"]): FoldColumn<Bucket>[] {
  return [
    { id: "at", header: step === "hour" ? "Hour from, UTC" : "Day", width: "minmax(0,1fr)", cell: (row) => (step === "hour" ? `${dayText(row.at)} ${clockText(row.at)}` : dayText(row.at)) },
    { id: "in", header: "Deposited", width: "auto", numeric: true, cell: (row) => usdText(row.depositedUsd) },
    { id: "out", header: "Withdrawn", width: "auto", numeric: true, cell: (row) => usdText(row.withdrawnUsd) },
    { id: "net", header: "Net", width: "auto", numeric: true, phone: true, cell: (row) => signedUsdText(row.depositedUsd - row.withdrawnUsd) },
    { id: "deposits", header: "Deposits", width: "auto", numeric: true, cell: (row) => countText(row.deposits) },
    { id: "withdrawals", header: "Withdrawals", width: "auto", numeric: true, cell: (row) => countText(row.withdrawals) },
  ];
}

type Withdrawer = LedgerWindow["withdrawers"]["top"][number];
/** @param bars Room for a bar column (the wide panel of a vault); without it the count of withdrawals takes the place. */
export function withdrawerColumns({ max, bars }: { max: number; bars: boolean }): FoldColumn<Withdrawer>[] {
  return [
    { id: "address", header: "Address", width: "minmax(136px,1fr)", cell: (row) => <Address address={row.address} /> },
    ...(bars ? [{ id: "bar", header: "", width: "minmax(24px,1fr)", desktopOnly: true, captureHide: true, cell: (row: Withdrawer) => <RowBar value={row.usd} max={max} ink="indigo" /> }] : []),
    { id: "count", header: "Count", width: "auto", numeric: true, cell: (row) => countText(row.withdrawals) },
    { id: "usd", header: "Withdrawn", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
    { id: "share", header: "Share", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={shareText(row.share)} reason="Nothing withdrawn" /> },
  ];
}

/** The one line of a list that is not complete, everywhere it is written. */
export const listText = (d: { listed: number; leaderIncluded: boolean; complete: boolean; total: number | null }): string => {
  const leader = d.leaderIncluded ? ", leader included" : "";
  return d.complete || d.total !== null ? `${countText(d.total ?? d.listed)} in all${leader}` : `partial list, total not read`;
};

