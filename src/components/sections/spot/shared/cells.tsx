import Link from "next/link";
import type { ReactNode } from "react";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { walletHref } from "../../perpetuals/shared/Wallet";
import { BRIDGED_WAIT } from "./figures";

/** A cell with no value: the dash, its reason, and the short word that says which case it is ("not read", "no pair"). */
export function Missing({ word, reason }: { word: string; reason: string }) {
  return (
    <span title={reason} className="inline-flex items-center gap-1 whitespace-nowrap text-text-tertiary max-[760px]:whitespace-normal">
      <NoData reason={reason} />
      <span>{word}</span>
    </span>
  );
}

/**
 * A ribbon line value too long to stand beside its label in a narrow cell: `className` gives the width it takes at the
 * sizes where it goes onto two lines. The kit lets only the label shrink, so it would run under the value.
 */
export function LineValue({ children, className }: { children: ReactNode; className: string }) {
  return <span className={cn("block whitespace-normal text-right", className)}>{children}</span>;
}

/** A bridged figure the API cannot give yet, in a table of a Report: the dash and why. */
export const bridgedWaiting = (
  <span>
    <NoData reason={BRIDGED_WAIT.reason} />
    {` ${BRIDGED_WAIT.words}`}
  </span>
);

/** A small mark beside a name: "bridged", "new, 41 d". */
export function Tag({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span title={title} className="shrink-0 whitespace-nowrap rounded-[2px] border border-border-subtle px-1.5 text-[12px] leading-4 text-text-secondary">
      {children}
    </span>
  );
}

/** The mark of a bridged asset beside a pair: an icon, so a quarter of a table does not repeat the word. */
export function BridgeMark() {
  return (
    <span role="img" aria-label="Bridged asset" title="Bridged asset: deployed by the deployer of a known bridge" className="inline-flex shrink-0 text-text-tertiary">
      <svg aria-hidden width={14} height={14} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 11c1.5-5 10.5-5 12 0M5 11V8M11 11V8M2 11h12" />
      </svg>
    </span>
  );
}

/**
 * A deployer or a holder: the shortened address (or the name of a known one), itself the door to the wallet's page (a
 * Capture image keeps the text).
 */
export function AddressLink({ address, name, className }: { address: string; name?: string; className?: string }) {
  return (
    <Link href={walletHref(address)} title={`${name === undefined ? "" : `${name}, `}${address}, open in the wallet tracker`} className={cn("focus-ring rounded-[2px] text-text-secondary underline-offset-2 hover:text-text-primary hover:underline", name === undefined ? "mono whitespace-nowrap" : "min-w-0 max-w-full truncate", className)}>
      {name ?? truncateAddress(address)}
    </Link>
  );
}
