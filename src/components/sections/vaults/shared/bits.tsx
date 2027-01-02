"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { TrackButton } from "@/components/socle/TrackButton";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { VaultsBlock } from "@/services/vaults";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { returnText, signedUsdText, stampText } from "./format";
import { INK, Key, type InkId } from "./ink";
import { blockNotes, reasonText } from "./labels";

export const HLP_HREF = "/vaults/hlp";
export const USER_VAULTS_HREF = "/vaults/user-vaults";
export const vaultHref = (address: string) => `/vaults/vault?address=${address}`;
export const HLP_DOOR: DoorTarget = { label: "HLP", href: HLP_HREF };
export const USER_VAULTS_DOOR: DoorTarget = { label: "User vaults", href: USER_VAULTS_HREF };

/** A figure, or the no-data mark with its reason. `text` is what a formatter gave: empty when there is no value. */
export function Val({ text, reason }: { text: string; reason: string }) {
  return text === "" ? <NoData reason={reason} /> : <>{text}</>;
}

/** A return, or the mark that says why there is none. */
export function Return({ value, reason, compact }: { value: number | null; reason: string | null; compact?: boolean }) {
  return <Val text={returnText(value, compact)} reason={reasonText(reason, "The vault is not read one by one")} />;
}
/** Dollars with their sign, or the mark that says why there is none. */
export function Signed({ value, reason = "The vault is not read one by one" }: { value: number | null | undefined; reason?: string }) {
  return <Val text={signedUsdText(value)} reason={reason} />;
}

/** An address linked to its explorer page, with the track tool as an icon. */
export function Address({ address }: { address: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Link href={`/explorer/address/${address}`} title={address} className="mono focus-ring rounded-[2px] text-[12px] text-text-secondary hover:text-text-primary hover:underline">
        {truncateAddress(address)}
      </Link>
      <TrackButton address={address} variant="icon" />
    </span>
  );
}

/** A quiet mark after a name: "deposits off", "closed". */
export function Tag({ children }: { children: ReactNode }) {
  return <em className="shrink-0 whitespace-nowrap rounded-[3px] border border-border-subtle px-1 text-[12px] font-normal not-italic leading-4 text-text-secondary">{children}</em>;
}

/**
 * The text a leader wrote for the name of a vault: printed as it is, never read as markup, isolated so that a name in
 * another direction does not turn the row around.
 */
export function LeaderText({ children, className }: { children: string; className?: string }) {
  const text = children.trim();
  return text === "" ? <NoData reason="The leader gave no name" /> : <bdi className={className}>{text}</bdi>;
}

/** The first cell of a vault: its name, the way to its page, its mark, and a second line when it has one. */
export function VaultName({ address, name, tag, sub }: { address: string; name: string; tag?: string | null; sub?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="flex min-w-0 items-center gap-2 max-[760px]:flex-wrap max-[760px]:gap-y-0.5">
        <Link href={vaultHref(address)} title={name} className="focus-ring min-w-0 truncate rounded-[2px] text-text-primary hover:underline hover:decoration-text-tertiary hover:underline-offset-[3px] max-[760px]:whitespace-normal max-[760px]:[overflow-wrap:anywhere]">
          <LeaderText>{name}</LeaderText>
        </Link>
        {tag && <Tag>{tag}</Tag>}
      </span>
      {sub && <span className="flex h-4 items-center text-[12px] leading-4 text-text-secondary">{sub}</span>}
    </span>
  );
}

/** The key figures of a panel. The kit's `Figures` never wraps above 760 px; this row wraps at any width. */
export function Figs({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-start gap-x-7 gap-y-3">{children}</div>;
}
export function Fig({ label, value, sub, lead = false }: { label: string; value: ReactNode; sub?: ReactNode; lead?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="text-[12px] leading-4 text-text-secondary">{label}</span>
      <b className={cn("mono flex h-8 items-center whitespace-nowrap font-medium tracking-[-0.02em]", lead ? "text-[22px] leading-7" : "text-[17px] leading-6")}>{value}</b>
      {sub && <small className="text-[12px] leading-4 text-text-secondary">{sub}</small>}
    </div>
  );
}

/** A grid of tiles separated by hairlines: three or four of them, two by two on a phone. With no notes under it, it sits on the foot of its panel. */
export function Tiles({ columns, children }: { columns: 3 | 4; children: ReactNode }) {
  return (
    <div className="mb-4 mt-4 overflow-hidden border-y border-border-subtle [[data-panel-body]:has(+[data-panel-foot])_&]:mb-0 [[data-panel-body]:has(+[data-panel-foot])_&]:border-b-0">
      <div className={cn("-ml-px -mt-px grid [&>*]:border-l [&>*]:border-t [&>*]:border-border-subtle", columns === 4 ? "grid-cols-4 max-[1100px]:grid-cols-2" : "grid-cols-3 max-[760px]:grid-cols-1")}>{children}</div>
    </div>
  );
}
export interface TileLine {
  label: string;
  value: ReactNode;
}
export function Tile({ label, value, bar, lines, note }: { label: string; value: ReactNode; bar?: ReactNode; lines?: readonly TileLine[]; note?: ReactNode }) {
  return (
    <div className="min-w-0 px-[var(--pin)] pb-4 pt-3 max-[760px]:px-4">
      <span className="block text-[12px] leading-4 text-text-secondary">{label}</span>
      <b className="mono mt-1.5 flex h-9 items-center whitespace-nowrap text-[26px] font-medium tracking-[-0.02em] max-[1180px]:text-[24px] max-[760px]:h-8 max-[760px]:text-[21px]">{value}</b>
      {note && <p className="text-[12px] leading-4 text-text-secondary">{note}</p>}
      {bar && <div className="mt-2">{bar}</div>}
      {lines && (
        <dl className="mt-2 grid gap-y-0.5 text-[12px] leading-5">
          {lines.map((line) => (
            <div key={line.label} className="flex min-w-0 flex-wrap items-baseline gap-x-2 min-[761px]:max-w-[260px]">
              <dt className="min-w-0 text-text-secondary">{line.label}</dt>
              <dd className="mono ml-auto whitespace-nowrap text-text-primary">{line.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** The inputs of a panel were read more than an hour apart. */
const isApart = (block: VaultsBlock<unknown>) => block.readAt !== null && block.readTo !== null && block.readTo - block.readAt > 3_600_000;

/** True when `ReadNotes` has something to say. A panel whose legend is only that asks first: an empty legend still takes a band. */
export const hasNotes = (block: VaultsBlock<unknown> | null | undefined): boolean => !!block && (isApart(block) || blockNotes(block).length > 0);

/** What a visitor must know about the reading of a panel: the newest input when it was read much later than the oldest, and the reasons that change how a figure is read. */
export function ReadNotes({ block }: { block: VaultsBlock<unknown> | null | undefined }) {
  if (!block) return null;
  const apart = isApart(block);
  return (
    <>
      {apart && <Key>{`Oldest input read ${stampText(block.readAt as number)}, newest ${stampText(block.readTo as number)}`}</Key>}
      {blockNotes(block).map((note) => (
        <Key key={note}>{note}</Key>
      ))}
    </>
  );
}

/** Parts of one whole on a thin bar, in the section's colours. */
export function PartsStrip({ parts, tall = false }: { parts: readonly { value: number; ink: InkId }[]; tall?: boolean }) {
  return (
    <span aria-hidden className={cn("flex gap-0.5", tall ? "h-3" : "h-1.5")}>
      {parts.map((part, i) => (part.value > 0 ? <i key={i} style={{ flexGrow: part.value }} className={cn("block min-w-px basis-0 rounded-[1px]", INK[part.ink].bg)} /> : null))}
    </span>
  );
}

/** The bar of a row on the scale of its table. No bar for zero, and none that would be under two pixels. */
export function RowBar({ value, max, ink = "blue", className }: { value: number; max: number; ink?: InkId; className?: string }) {
  const share = max > 0 ? Math.abs(value) / max : 0;
  if (share < 0.015) return <span aria-hidden className={cn("block h-1.5 w-full", className)} />;
  return (
    <span aria-hidden className={cn("block h-1.5 w-full", className)}>
      <i style={{ width: `${(share * 100).toFixed(1)}%` }} className={cn("block h-full rounded-[1px]", INK[ink].bg)} />
    </span>
  );
}

/** A button of a panel's foot row or of a filter. */
export function QuietButton({ children, onClick, disabled, pressed }: { children: ReactNode; onClick: () => void; disabled?: boolean; pressed?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "focus-ring inline-flex h-7 items-center whitespace-nowrap rounded-control border px-2.5 text-[12px] font-medium leading-4 transition-colors disabled:cursor-default disabled:opacity-45 max-[760px]:h-11",
        pressed ? "border-border-strong bg-surface-3 text-text-primary" : "border-border-subtle text-text-secondary hover:border-border-strong hover:text-text-primary"
      )}
    >
      {children}
    </button>
  );
}
