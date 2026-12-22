import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { Hip4DeployerTableRow } from "@/services/hip4";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { walletHref } from "../../perpetuals/shared/Wallet";
import { DeployerName } from "../shared/DeployerName";

/** A dash with its reason: the full sentence in its tip and accessible name, two words written under it. */
export function Dash({ why, end = true }: { why: { reason: string; words: string }; end?: boolean }) {
  return (
    <span className={end ? "flex flex-col items-end leading-4" : "flex flex-col items-start leading-4"}>
      <NoData reason={why.reason} />
      <span className="whitespace-nowrap font-sans text-[12px] text-text-tertiary">{why.words}</span>
    </span>
  );
}

/** Words in a column of figures: the page's sans face, mono is for figures. */
export const Words = ({ children }: { children: React.ReactNode }) => <span className="font-sans">{children}</span>;

/** A figure and, under it, the words that complete it. */
export function TwoLine({ main, sub, end = true }: { main: React.ReactNode; sub?: React.ReactNode; end?: boolean }) {
  return (
    <span className={end ? "flex min-w-0 flex-col items-end leading-4" : "flex min-w-0 flex-col items-start leading-4"}>
      <span>{main}</span>
      {sub != null && <span className="whitespace-nowrap font-sans text-[12px] text-text-secondary">{sub}</span>}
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
        <DeployerName deployer={row.deployer} />
      </span>
      <DeployerAddress row={row} />
    </span>
  );
}
