"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { TrackButton } from "@/components/socle/TrackButton";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { ValidatorRef, ValidatorsBlock, ValidatorStatus } from "@/services/validators";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { stampText, STATUS_LABEL } from "./format";
import { HATCH, INK, Key, type InkId } from "./ink";
import { blockNotes } from "./labels";

export const PAGE = {
  overview: "/validators/overview",
  set: "/validators/set",
  flows: "/validators/flows",
  stakers: "/validators/stakers",
} as const;
export const validatorHref = (address: string) => `/validators/validator?address=${address}`;
export const SET_DOOR: DoorTarget = { label: "Validators", href: PAGE.set };
export const FLOWS_DOOR: DoorTarget = { label: "Flows", href: PAGE.flows };
export const STAKERS_DOOR: DoorTarget = { label: "Stakers", href: PAGE.stakers };
export const HYPE_DOOR: DoorTarget = { label: "HYPE", href: "/hype" };

/** A figure, or the no-data mark with its reason. `text` is what a formatter gave: empty when there is no value. */
export function Val({ text, reason }: { text: string; reason: string }) {
  return text === "" ? <NoData reason={reason} /> : <>{text}</>;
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

/** A quiet mark after a name: "1/3", "Jailed". */
export function Tag({ children }: { children: ReactNode }) {
  return <em className="shrink-0 whitespace-nowrap rounded-[3px] border border-border-subtle px-1 text-[12px] font-normal not-italic leading-4 text-text-secondary">{children}</em>;
}

const nameWithheld = "Name withheld";
/** The name of a validator in a sentence: the text it registered, "Name withheld" with its short address, or the address alone when it left the register. */
export const nameText = (ref: ValidatorRef) => ref.name ?? (ref.withheld ? `${nameWithheld} (${truncateAddress(ref.address)})` : truncateAddress(ref.address));

const LINK = "focus-ring rounded-[2px] text-text-primary hover:underline hover:decoration-text-tertiary hover:underline-offset-[3px]";
/** A validator, linked to its page. The name is the text it registered; a withheld one shows its short address. */
export function Name({ of, wrap = false, bare = false }: { of: ValidatorRef; /** The name may take two lines (a phone, a narrow table). */ wrap?: boolean; /** The address is written beside it already. */ bare?: boolean }) {
  return (
    <Link href={validatorHref(of.address)} title={of.address} className={cn(LINK, "min-w-0", wrap && "whitespace-normal [overflow-wrap:anywhere]")}>
      {of.name ?? (of.withheld ? bare ? nameWithheld : <>{nameWithheld} <span className="mono whitespace-nowrap text-[12px] text-text-secondary">{truncateAddress(of.address)}</span></> : <span className="mono text-[12px]">{truncateAddress(of.address)}</span>)}
    </Link>
  );
}

/** A name with its rank before it, and its status when it is not active. */
export function RankedName({ rank, of, status = "active" }: { rank: number; of: ValidatorRef; status?: ValidatorStatus }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="mono w-5 shrink-0 text-right text-[12px] text-text-secondary">{rank}</span>
      <Name of={of} wrap />
      {status !== "active" && <Tag>{STATUS_LABEL[status]}</Tag>}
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

/** A grid of tiles separated by hairlines: three or five of them, one under the other on a phone. With no notes under it, it sits on the foot of its panel. */
export function Tiles({ columns, children }: { columns: 3 | 5; children: ReactNode }) {
  return (
    <div className="mb-4 mt-4 overflow-hidden border-y border-border-subtle [[data-panel-body]:has(+[data-panel-foot])_&]:mb-0 [[data-panel-body]:has(+[data-panel-foot])_&]:border-b-0">
      <div className={cn("-ml-px -mt-px grid [&>*]:border-l [&>*]:border-t [&>*]:border-border-subtle", columns === 5 ? "grid-cols-5 max-[960px]:grid-cols-2 max-[960px]:[&>*:last-child]:col-span-2 max-[760px]:grid-cols-1 max-[760px]:[&>*:last-child]:col-span-1" : "grid-cols-3 max-[760px]:grid-cols-1")}>{children}</div>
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

/** What a visitor must know about the reading of a panel: the newest input when it was read much later than the oldest, and the reasons that change how a figure is read. */
export function ReadNotes({ block }: { block: ValidatorsBlock<unknown> | null | undefined }) {
  if (!block) return null;
  const apart = block.readAt !== null && block.readTo !== null && block.readTo - block.readAt > 3_600_000;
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
export function PartsStrip({ parts, tall = false }: { parts: readonly { value: number; ink: InkId; inferred?: boolean }[]; tall?: boolean }) {
  return (
    <span aria-hidden className={cn("flex gap-0.5", tall ? "h-3" : "h-1.5")}>
      {parts.map((part, i) => (part.value > 0 ? <i key={i} style={{ flexGrow: part.value, ...(part.inferred ? { backgroundImage: HATCH } : null) }} className={cn("block min-w-px basis-0 rounded-[1px]", part.inferred ? INK[part.ink].text : INK[part.ink].bg)} /> : null))}
    </span>
  );
}

/** The bar of a row on the scale of its table. No bar for zero, and none that would be under two pixels. */
export function RowBar({ value, max, ink = "blue", inferred = false, className }: { value: number; max: number; ink?: InkId; inferred?: boolean; className?: string }) {
  const share = max > 0 ? Math.abs(value) / max : 0;
  if (share < 0.015) return <span aria-hidden className={cn("block h-1.5 w-full", className)} />;
  return (
    <span aria-hidden className={cn("block h-1.5 w-full", className)}>
      <i style={{ width: `${(share * 100).toFixed(1)}%`, ...(inferred ? { backgroundImage: HATCH } : null) }} className={cn("block h-full rounded-[1px]", inferred ? INK[ink].text : INK[ink].bg)} />
    </span>
  );
}

/** The bar of a share under its row on a phone; none when it would be too short to see, so the row keeps its height. */
export const underBar = (share: number | null) => (share !== null && share >= 0.015 ? <RowBar value={share} max={1} /> : null);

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

/** A small heading over one of the two tables or bars of a panel. */
export function SubHead({ children }: { children: ReactNode }) {
  return <h3 className="mb-2 text-[12px] font-medium leading-4 text-text-secondary">{children}</h3>;
}

/** A line under a table that says what it leaves out, or what a figure is not. */
export function Remark({ children }: { children: ReactNode }) {
  return <p className="mt-3 max-w-[90ch] text-[13px] leading-5 text-text-secondary">{children}</p>;
}
