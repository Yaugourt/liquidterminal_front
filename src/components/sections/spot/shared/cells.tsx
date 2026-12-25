import Link from "next/link";
import type { ReactNode } from "react";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { walletHref } from "../../perpetuals/shared/Wallet";

/** A cell with no value: the dash, its reason, and the short word that says which case it is ("not read", "no pair"). */
export function Missing({ word, reason }: { word: string; reason: string }) {
  return (
    <span title={reason} className="inline-flex items-center gap-1 whitespace-nowrap text-text-tertiary max-[760px]:whitespace-normal">
      <NoData reason={reason} />
      <span>{word}</span>
    </span>
  );
}

/** A small mark beside a name: "bridged", "new, 41 d". */
export function Tag({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span title={title} className="shrink-0 whitespace-nowrap rounded-[2px] border border-border-subtle px-1.5 text-[12px] leading-4 text-text-secondary">
      {children}
    </span>
  );
}

/** A deployer: the shortened address, which is itself the door to the wallet's page (a Capture image keeps the text). */
export function DeployerAddress({ address, className }: { address: string; className?: string }) {
  return (
    <Link href={walletHref(address)} title={`${address}, open in the wallet tracker`} className={cn("mono focus-ring rounded-[2px] text-text-secondary underline-offset-2 hover:text-text-primary hover:underline", className)}>
      {truncateAddress(address)}
    </Link>
  );
}
