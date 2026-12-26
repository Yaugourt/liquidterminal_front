"use client";

import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import type { LargestVault } from "@/services/vaults";
import { cn } from "@/lib/utils";
import { VaultName } from "../shared/bits";
import { FoldTable, type FoldColumn } from "../shared/FoldTable";
import { countText, signedUsdText } from "../shared/format";
import { INK, type InkId } from "../shared/ink";

type ReadVault = LargestVault & { netFlow30dUsd: number };

export interface WhyMoved {
  /** The largest vaults whose flow is known, the best gain first. */
  rows: ReadVault[];
  /** Largest vaults with no reading of their own: no flow, so not drawn. */
  left: number;
  gainUsd: number;
  flowUsd: number;
  /** Lost money while more was deposited than withdrawn. */
  lostAndFilled: number;
  /** Gained money while more was withdrawn than deposited. */
  gainedAndLeft: number;
  low: number;
  high: number;
}

/** What moved the largest vaults over 30 days: their own gain, or the money of depositors. Null under three vaults. */
export function whyMoved(all: readonly LargestVault[]): WhyMoved | null {
  const rows = all.filter((row): row is ReadVault => row.netFlow30dUsd !== null).sort((a, b) => b.gain30dUsd - a.gain30dUsd);
  if (rows.length < 3) return null;
  const values = rows.flatMap((row) => [row.gain30dUsd, row.netFlow30dUsd]);
  return {
    rows,
    left: all.length - rows.length,
    gainUsd: rows.reduce((sum, row) => sum + row.gain30dUsd, 0),
    flowUsd: rows.reduce((sum, row) => sum + row.netFlow30dUsd, 0),
    lostAndFilled: rows.filter((row) => row.gain30dUsd < 0 && row.netFlow30dUsd > 0).length,
    gainedAndLeft: rows.filter((row) => row.gain30dUsd > 0 && row.netFlow30dUsd < 0).length,
    low: Math.min(0, ...values),
    high: Math.max(0, ...values),
  };
}

/** "4 of the 10 largest vaults lost money while deposits came in". */
export const whyTitle = (why: WhyMoved) => `Over 30 days ${countText(why.lostAndFilled)} of the ${countText(why.rows.length)} largest vaults read lost money while deposits came in, and ${countText(why.gainedAndLeft)} gained while money left.`;

/** Two bars from one zero, on the scale of the whole table: the gain above, the net flow under it. The figures are in the row, so the drawing is silent. */
function TwinBars({ row, low, high }: { row: ReadVault; low: number; high: number }) {
  const span = high - low || 1;
  const zero = (-low / span) * 100;
  const bar = (value: number, ink: InkId) => {
    const size = (Math.abs(value) / span) * 100;
    return <i style={{ left: `${(value < 0 ? zero - size : zero).toFixed(2)}%`, width: `${size.toFixed(2)}%` }} className={cn("absolute inset-y-0 min-w-px rounded-[1px]", INK[ink].bg)} />;
  };
  return (
    <span aria-hidden data-chart="vault-why" className="relative flex w-full flex-col gap-[3px] py-1">
      <i style={{ left: `${zero.toFixed(2)}%` }} className="absolute inset-y-0 w-px bg-border-strong" />
      <span className="relative block h-1.5">{bar(row.gain30dUsd, "blue")}</span>
      <span className="relative block h-1.5">{bar(row.netFlow30dUsd, "amber")}</span>
    </span>
  );
}

export function WhyTable({ why, caption }: { why: WhyMoved; caption: string }) {
  const phone = useIsPhone();
  const bars = (row: ReadVault) => <TwinBars row={row} low={why.low} high={why.high} />;
  const columns: FoldColumn<ReadVault>[] = [
    { id: "vault", header: "Vault", width: "minmax(0,1fr)", cell: (row) => <VaultName address={row.address} name={row.name} /> },
    { id: "bars", header: "", width: "minmax(0,1.5fr)", desktopOnly: true, cell: bars },
    { id: "gain", header: "Gain", width: "minmax(64px,auto)", numeric: true, phone: true, cell: (row) => signedUsdText(row.gain30dUsd) },
    { id: "flow", header: "Net flow", width: "minmax(64px,auto)", numeric: true, phone: true, cell: (row) => signedUsdText(row.netFlow30dUsd) },
  ];
  return <FoldTable caption={caption} columns={columns} rows={why.rows} rowId={(row) => row.address} rowHeight={38} under={phone ? bars : undefined} />;
}
