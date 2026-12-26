"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { VaultIdentity } from "@/services/vaults";
import { Address, LeaderText, QuietButton, Tag, USER_VAULTS_HREF } from "../shared/bits";

/** The address of the vault, whole in its title, with a button that copies it. */
function CopyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = () => {
    navigator.clipboard?.writeText(address).then(
      () => setCopied(true),
      () => setCopied(false)
    );
  };
  return (
    <span className="inline-flex items-center gap-2">
      <span title={address} className="mono text-[12px] text-text-secondary">
        {truncateAddress(address)}
      </span>
      <QuietButton onClick={copy}>
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </QuietButton>
    </span>
  );
}

/** Where the visitor is: the way back, the name the leader gave (a label, never a title of ours), the vault and its leader. */
export function VaultLead({ identity }: { identity: VaultIdentity | null }) {
  return (
    <div data-vault-lead className="flex flex-wrap items-center gap-x-6 gap-y-2 px-[var(--pin,20px)] py-1 max-[760px]:px-1">
      <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
        <Link href={USER_VAULTS_HREF} className="focus-ring inline-flex items-center gap-1 rounded-[2px] text-[13px] leading-5 text-text-secondary hover:text-text-primary max-[760px]:min-h-11">
          <ChevronDown aria-hidden size={14} className="rotate-90" />
          User vaults
        </Link>
        {identity && (
          <>
            <span aria-hidden className="text-text-tertiary">
              /
            </span>
            <b className="min-w-0 text-[18px] font-semibold leading-6 [overflow-wrap:anywhere]">
              <LeaderText>{identity.name}</LeaderText>
            </b>
            {identity.closed ? <Tag>Closed</Tag> : identity.depositsOpen === false ? <Tag>deposits off</Tag> : null}
            <span className="text-[12px] leading-4 text-text-secondary">Name written by the leader</span>
          </>
        )}
      </span>
      {identity && (
        <span className="ml-auto flex flex-wrap items-center gap-x-6 gap-y-1 text-[12px] leading-4 text-text-secondary max-[760px]:ml-0">
          <span className="inline-flex items-center gap-2">
            Address <CopyAddress address={identity.address} />
          </span>
          <span className="inline-flex items-center gap-2">
            Leader <Address address={identity.leader} />
          </span>
        </span>
      )}
    </div>
  );
}
