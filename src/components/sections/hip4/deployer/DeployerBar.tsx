import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { HIP4_PROTOCOL, type Hip4DeployerHead } from "@/services/hip4";
import { DeployerAddress } from "../deployers/cells";
import { deployerLabel } from "../shared/DeployerName";

/**
 * The strip above the figures: the way back to the Deployers tab, the deployer's name, whether the registry lists it and,
 * for an entry, its address with its door to the wallet tracker. It needs only the name, so it is drawn before any read;
 * `name` is null when the address of the page says nothing that can be a name.
 */
export function DeployerBar({ name, head }: { name: string | null; head: Pick<Hip4DeployerHead, "address" | "inRegistry"> | null }) {
  return (
    <div data-deployer-bar className="flex flex-wrap items-center gap-x-3 gap-y-2 px-[var(--page-px)] pt-[var(--page-gut)]">
      <Link href="/hip4/deployers" className="focus-ring inline-flex h-7 items-center gap-1 rounded-control text-[13px] text-text-secondary hover:text-text-primary max-[760px]:h-11">
        <ChevronLeft aria-hidden size={16} />
        Deployers
      </Link>
      {name !== null && (
        <h2 className={`min-w-0 truncate pr-0.5 text-[22px] font-semibold leading-8 tracking-[-0.02em] ${name === HIP4_PROTOCOL ? "" : "mono"}`}>{deployerLabel(name)}</h2>
      )}
      {head && (
        <em className="inline-flex items-center rounded-[3px] border border-border-subtle px-1.5 text-[12px] font-normal not-italic leading-5 text-text-secondary">
          {head.inRegistry ? "In the registry" : "Not in the registry"}
        </em>
      )}
      {head && head.address !== null && (
        <span className="flex items-center gap-2 text-[13px] leading-5">
          <span className="text-text-secondary">Address</span>
          <DeployerAddress row={head} />
        </span>
      )}
    </div>
  );
}
