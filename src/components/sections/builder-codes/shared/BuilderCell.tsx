import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { BuilderRow } from "@/services/builder-codes";
import { walletHref } from "../../perpetuals/shared/Wallet";

/**
 * A builder in a table: the code it registered (the data source's own words, in a cell of its own and never in a sentence
 * of ours) with where it comes from in its title, then the short address, which tells two equal codes apart, and one icon
 * to the address in the wallet tracker (one gesture per row, no labelled button repeated on every line). A builder with no
 * code shows the address alone. The name and address open the builder's page (`page`, off for a wallet that is not a builder); a code the site does not display is replaced by a neutral "name withheld" note.
 */
export const builderHref = (address: string) => `/builder-codes/builders/${address}`;

export function BuilderCell({ row, page = true }: { row: Pick<BuilderRow, "address" | "name">; page?: boolean }) {
  const { text, withheld } = row.name;
  const short = truncateAddress(row.address);
  const label = (
    <>
      {text !== null && (
        <span className="min-w-0 truncate font-medium text-text-primary" title={`${text}: the builder code registered for this address`}>
          {text}
        </span>
      )}
      <span title={row.address} className="mono shrink-0 text-text-secondary">
        {short}
      </span>
    </>
  );
  return (
    <span className="flex min-w-0 items-center gap-2">
      {page ? (
        <Link href={builderHref(row.address)} className="focus-ring flex min-w-0 items-center gap-2 rounded-control hover:underline">
          {label}
        </Link>
      ) : (
        label
      )}
      {withheld && (
        <span className="shrink-0 text-[12px] leading-4 text-text-tertiary" title="This builder registered a code the site does not show">
          name withheld
        </span>
      )}
      <Link href={walletHref(row.address)} data-capture-hide aria-label={`Open ${short} in the wallet tracker`} title="Open in the wallet tracker" className="focus-ring inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-control text-text-tertiary transition-colors hover:text-text-primary">
        <ArrowUpRight aria-hidden className="h-3.5 w-3.5" />
      </Link>
    </span>
  );
}

/** The builder's name in one line of text, for a phone summary or a Report: the code, or the short address. */
export const builderLabel = (row: Pick<BuilderRow, "address" | "name">) => row.name.text ?? truncateAddress(row.address);
