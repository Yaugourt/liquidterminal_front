"use client";

import Link from "next/link";
import { Children, type ReactNode } from "react";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { TrackButton } from "@/components/socle/TrackButton";
import { formatCount, truncateAddress } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, menuHref } from "@/lib/sidebar-config";
import { cn } from "@/lib/utils";
import type { HypeBlock } from "@/services/hype";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { stampText } from "./format";
import { HATCH, INK, Key, type InkId } from "./ink";
import { blockNotes } from "./labels";

/** The door to a page of this section, by its exact name. */
export function hypeDoor(label: "Overview" | "Supply" | "Buybacks" | "Revenue"): DoorTarget {
  const tab = HL_SECTIONS.find((section) => section.id === "hype")?.v2Tabs?.find((candidate) => candidate.label === label);
  return { label, href: tab?.href ?? "/hype" };
}
/** The door to another section, at the address its menu row has today. */
export function sectionDoor(id: "validators" | "spot" | "perpetuals"): DoorTarget {
  const section = HL_SECTIONS.find((candidate) => candidate.id === id);
  return { label: section?.name ?? id, href: section ? menuHref(section) : "/" };
}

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
      {/* A tool of the page: an image has no use for it. */}
      <span data-capture-hide className="inline-flex">
        <TrackButton address={address} variant="icon" />
      </span>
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

/**
 * A grid of tiles separated by hairlines, for any number of them (the kit's `Ribbon` holds one row of cells). It carries the
 * marks of the kit's ribbon, so that a Capture lays it out the same way: three to a row, with the room the image takes off.
 */
export function Tiles({ columns, children }: { columns: 3 | 5; children: ReactNode }) {
  return (
    <div className="mb-4 mt-4 overflow-hidden border-y border-border-subtle">
      <div data-ribbon data-cells={Children.toArray(children).length} className={cn("-ml-px -mt-px grid [&>*]:border-l [&>*]:border-t [&>*]:border-border-subtle max-[760px]:grid-cols-2 max-[760px]:[&>:last-child:nth-child(odd)]:col-span-2", columns === 5 ? "min-[1181px]:grid-cols-5 min-[761px]:max-[1180px]:grid-cols-6 min-[761px]:max-[1180px]:[&>*]:col-span-2 min-[761px]:max-[1180px]:[&>:nth-child(n+4)]:col-span-3" : "grid-cols-3")}>
        {children}
      </div>
    </div>
  );
}
export interface TileLine {
  label: string;
  value: ReactNode;
  share?: ReactNode;
}
export function Tile({ label, value, bar, lines }: { label: string; value: ReactNode; bar?: ReactNode; lines: readonly TileLine[] }) {
  return (
    <div className="min-w-0 px-[var(--pin)] pb-4 pt-3 max-[760px]:px-4">
      <span className="block text-[12px] leading-4 text-text-secondary">{label}</span>
      <b className="mono mt-1.5 flex h-9 items-center whitespace-nowrap text-[26px] font-medium tracking-[-0.02em] max-[1180px]:text-[24px] max-[760px]:h-8 max-[760px]:text-[21px]">{value}</b>
      {bar && <div className="mt-2">{bar}</div>}
      <dl className="mt-2 grid gap-y-0.5 text-[12px] leading-5">
        {lines.map((line) => (
          <div key={line.label} className="flex min-w-0 flex-wrap min-[761px]:max-w-[260px] items-baseline gap-x-2">
            <dt className="min-w-0 text-text-secondary">{line.label}</dt>
            <dd className="mono ml-auto whitespace-nowrap text-text-primary">{line.value}</dd>
            {line.share !== undefined && <dd className="mono w-[42px] whitespace-nowrap text-right text-text-secondary max-[760px]:hidden">{line.share}</dd>}
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Two inputs read further apart than this are said to be: the foot gives the time of the oldest one only. */
const APART_MS = 600_000;
/** What the income takes from a public block explorer: the foot of a panel has no name for it. */
const INCOME_FROM_EXPLORER = "Perp fees, spot fees and spot auctions: from a public block explorer";

/**
 * What a visitor must know about the reading of a panel, in its legend: the newest input when it was read well after the
 * oldest one the foot gives, where an `income` comes from, and the reasons of the block that change how a figure is read.
 */
export function ReadNotes({ block, income = false }: { block: HypeBlock<unknown> | null | undefined; income?: boolean }) {
  if (!block) return null;
  const apart = block.readAt !== null && block.readTo !== null && block.readTo - block.readAt > APART_MS;
  return (
    <>
      {apart && <Key>{`Oldest input read ${stampText(block.readAt as number)}, newest ${stampText(block.readTo as number)}`}</Key>}
      {income && block.source.includes("explorer") && <Key>{INCOME_FROM_EXPLORER}</Key>}
      {blockNotes(block).map((note) => (
        <Key key={note}>{note}</Key>
      ))}
    </>
  );
}

/** Parts of one whole on a 6 px bar, in the section's colours; an estimate is hatched. */
export function PartsStrip({ parts, tall = false }: { parts: readonly { value: number; ink: InkId; estimated?: boolean }[]; tall?: boolean }) {
  return (
    <span aria-hidden className={cn("flex gap-0.5", tall ? "h-3" : "h-1.5")}>
      {parts.map((part, i) =>
        part.value > 0 ? <i key={i} style={{ flexGrow: part.value, ...(part.estimated && { backgroundImage: HATCH }) }} className={cn("block min-w-px basis-0 rounded-[1px]", part.estimated ? INK[part.ink].text : INK[part.ink].bg)} /> : null
      )}
    </span>
  );
}

/** A bar of two parts, each named at its end. */
export function PartsBar({ left, right, share, ink }: { left: ReactNode; right: ReactNode; share: number; ink: InkId }) {
  return (
    <div className="text-[12px] leading-4 text-text-secondary">
      <div className="flex justify-between gap-3 pb-1.5">
        <span>{left}</span>
        <span className="text-right">{right}</span>
      </div>
      <PartsStrip parts={[{ value: share, ink }, { value: 1 - share, ink: "dim" }]} />
    </div>
  );
}

/** Under a long table: how many rows are left, and the button that shows some more of them. Nothing when none is left. */
export function MoreRows({ left, step, onMore }: { left: number; step: number; onMore: () => void }) {
  if (left <= 0) return null;
  return (
    <button type="button" data-capture-hide onClick={onMore} className="focus-ring mt-3 inline-flex min-h-8 items-center self-start rounded-control text-[12px] text-text-secondary hover:text-text-primary max-[760px]:min-h-11">
      {left <= step ? `Show the other ${formatCount(left)}` : `Show ${formatCount(step)} more of ${formatCount(left)}`}
    </button>
  );
}
