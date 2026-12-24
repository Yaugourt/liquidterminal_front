import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { Hip4DeployerTableRow } from "@/services/hip4";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { walletHref } from "../../perpetuals/shared/Wallet";
import { DeployerName } from "../shared/DeployerName";

/**
 * On a table's box: in an image the table is not clipped by its scroll container, so the image sees that it is too wide
 * and draws it smaller instead of cutting its last column.
 */
export const WHOLE_IN_IMAGE = "min-w-0 [[data-capture-frame]_&_.overflow-x-auto]:!overflow-visible";

/** An image has rows of one line: what sits under a figure on screen sits beside it there. */
const ONE_LINE_IN_IMAGE = "[[data-capture-frame]_&]:flex-row [[data-capture-frame]_&]:items-baseline [[data-capture-frame]_&]:gap-1.5";
const stack = (end: boolean) => cn("flex min-w-0 flex-col leading-4", ONE_LINE_IN_IMAGE, end ? "items-end [[data-capture-frame]_&]:justify-end" : "items-start");

/** Six cells of a ribbon on two rows of three from 761 px (the kit's ribbon sets six side by side, too narrow for their lines). */
export const THREE_BY_TWO =
  "min-[761px]:[&_[data-ribbon]]:grid-cols-3 min-[761px]:[&_[data-ribbon]>:nth-child(4)]:border-l-0 min-[761px]:[&_[data-ribbon]>:nth-child(n+4)]:border-t";

/** A dash with its reason: the full sentence in its tip and accessible name, two words written under it. */
export function Dash({ why, end = true }: { why: { reason: string; words: string }; end?: boolean }) {
  return (
    <span className={stack(end)}>
      <NoData reason={why.reason} />
      <span className="whitespace-nowrap font-sans text-[12px] text-text-tertiary">{why.words}</span>
    </span>
  );
}

/** Words in a column of figures: the page's sans face, mono is for figures. */
export const Words = ({ children }: { children: React.ReactNode }) => <span className="font-sans tracking-normal">{children}</span>;

/** A figure and, under it, the words that complete it. `subOnScreen` leaves them out of an image, where the row says it already. */
export function TwoLine({ main, sub, end = true, subOnScreen = false }: { main: React.ReactNode; sub?: React.ReactNode; end?: boolean; subOnScreen?: boolean }) {
  return (
    <span className={stack(end)}>
      <span>{main}</span>
      {sub != null && (
        <span data-capture-hide={subOnScreen || undefined} className="whitespace-nowrap font-sans text-[12px] text-text-secondary">
          {sub}
        </span>
      )}
    </span>
  );
}

/**
 * Under a deployer's name: its address, shortened (whole in its title), with a small door to it in the wallet tracker,
 * or, for a name that is not a registry entry, the words that say so.
 */
export function DeployerAddress({ row }: { row: Pick<Hip4DeployerTableRow, "address" | "inRegistry"> }) {
  if (row.address === null) return <span className="text-[12px] leading-4 text-text-secondary">Not in the registry</span>;
  const short = truncateAddress(row.address);
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] leading-4 text-text-secondary">
      <span className="mono" title={row.address}>
        {short}
      </span>
      <Link href={walletHref(row.address)} data-capture-hide aria-label={`Open ${short} in the wallet tracker`} title="Wallet tracker" className="focus-ring inline-flex h-4 w-5 items-center justify-center rounded-[2px] text-text-tertiary hover:bg-surface-3 hover:text-text-primary">
        <ArrowUpRight aria-hidden size={14} />
      </Link>
    </span>
  );
}

/** The first cell of a row: the deployer's name and, under it, its address. */
export function DeployerCell({ row }: { row: Hip4DeployerTableRow }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate leading-[18px]">
        <DeployerName deployer={row.deployer} listed={row.inRegistry} />
      </span>
      {/* An image keeps the name alone: its rows hold one line, and an address is for the screen. */}
      <span data-capture-hide className="flex">
        <DeployerAddress row={row} />
      </span>
    </span>
  );
}
