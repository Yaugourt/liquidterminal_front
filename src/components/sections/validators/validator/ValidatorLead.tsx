"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { Identity } from "@/services/validators";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { Address, PAGE, QuietButton, Tag, validatorHref } from "../shared/bits";
import { STATUS_LABEL } from "../shared/format";

/** The address of the validator, whole in its title, with a button that copies it. */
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
      <Address address={address} />
      <QuietButton onClick={copy}>
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </QuietButton>
    </span>
  );
}

/** Where the visitor is: the way back, the name as registered (withheld for some), the status and the two addresses. */
export function ValidatorLead({ identity }: { identity: Identity | null }) {
  const ref = identity?.validator;
  return (
    <>
      <div data-validator-lead className="flex flex-wrap items-center gap-x-6 gap-y-2 px-[var(--pin,20px)] py-1 max-[760px]:px-1">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          <Link href={PAGE.set} className="focus-ring inline-flex items-center gap-1 rounded-[2px] text-[13px] leading-5 text-text-secondary hover:text-text-primary max-[760px]:min-h-11">
            <ChevronDown aria-hidden size={14} className="rotate-90" />
            Validators
          </Link>
          {identity && ref && (
            <>
              <span aria-hidden className="text-text-tertiary">/</span>
              <b className="min-w-0 text-[18px] font-semibold leading-6 [overflow-wrap:anywhere]">{ref.name ?? (ref.withheld ? "Name withheld" : truncateAddress(ref.address))}</b>
              <Tag>{STATUS_LABEL[identity.status]}</Tag>
            </>
          )}
        </span>
        {identity && ref && (
          <span className="ml-auto flex flex-wrap items-center gap-x-6 gap-y-1 text-[12px] leading-4 text-text-secondary max-[760px]:ml-0">
            <span className="inline-flex items-center gap-2">Address <CopyAddress address={ref.address} /></span>
            <span className="inline-flex items-center gap-2">Signer {identity.signer === ref.address ? <span className="text-text-primary">same address</span> : <Address address={identity.signer} />}</span>
          </span>
        )}
      </div>
      {identity?.askedAs === "signer" && ref && (
        <StatusLine title="This address is a signer">
          It signs for this validator. The address of the validator is{" "}
          <Link href={validatorHref(ref.address)} className="mono focus-ring rounded-[2px] text-[12px] text-text-primary underline decoration-text-tertiary underline-offset-[3px] [overflow-wrap:anywhere]">
            {ref.address}
          </Link>
          .
        </StatusLine>
      )}
    </>
  );
}
