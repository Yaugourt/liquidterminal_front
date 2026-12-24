import Link from "next/link";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { walletHref } from "../../perpetuals/shared/Wallet";
import { NAME_NOTE } from "./labels";

/**
 * An address of the Traders section: the shortened address is the link to the wallet tracker (no separate button on each
 * row), then a quiet "Vault" when our vault list holds it, then the name the holder set in Hyperliquid's ranking file,
 * beside the address and never instead of it. A name is the holder's own words: it sits in its own span, never in a
 * sentence of ours. To move into the kit if another section shows addresses this way.
 */
export function AddressCell({ address, name, vault, showName = true }: { address: string; name: string | null; vault: boolean | null; showName?: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Link href={walletHref(address)} title={`${address}, open in the wallet tracker`} className="focus-ring mono shrink-0 rounded-[2px] text-text-primary underline decoration-border-strong underline-offset-2 hover:text-brand">
        {truncateAddress(address)}
      </Link>
      {vault === true && <span className="shrink-0 rounded-[2px] border border-border-subtle px-1 text-[12px] leading-4 text-text-secondary">Vault</span>}
      {showName && name !== null && (
        <span title={NAME_NOTE} className="min-w-0 truncate text-text-secondary">
          {name}
        </span>
      )}
    </span>
  );
}
