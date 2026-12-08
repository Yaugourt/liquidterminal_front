import Link from "next/link";
import { truncateAddress } from "@/lib/formatters/numberFormatting";

/** Where a wallet's own page is today: the wallet tracker, which opens any address. */
export const walletHref = (address: string) => `/market/tracker/wallet/${encodeURIComponent(address)}`;

/** A wallet in a table: the shortened address (the full one in its title) and the door to its page in the wallet tracker (left out of a Capture image, which keeps the address). */
export function Wallet({ address }: { address: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span title={address} className="mono text-text-secondary">
        {truncateAddress(address)}
      </span>
      <Link href={walletHref(address)} data-capture-hide aria-label={`Open ${truncateAddress(address)} in the wallet tracker`} className="focus-ring inline-flex h-6 items-center rounded-control border border-border-subtle px-2 text-[12px] leading-4 text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary">
        Tracker
      </Link>
    </span>
  );
}
