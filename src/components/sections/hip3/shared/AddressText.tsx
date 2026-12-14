import { truncateAddress } from "@/lib/formatters/numberFormatting";

/**
 * An address on paper: the shortened form in mono, the whole one in its title. It never wraps and never overflows its
 * cell. A screen table uses `Wallet` (the same form plus the door to the wallet tracker); a Report has no button.
 * To move into the kit: the one address component, with a paper variant.
 */
export function AddressText({ address }: { address: string }) {
  return (
    <span title={address} className="mono whitespace-nowrap">
      {truncateAddress(address)}
    </span>
  );
}
