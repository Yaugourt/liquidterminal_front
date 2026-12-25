"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3DexIdentity } from "@/services/hip3";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { Wallet } from "../../perpetuals/shared/Wallet";
import { monthYear } from "../dexs/labels";
import { haltedSinceReasonText } from "../overview/model";
import { collateralText, dateText } from "../shared/labels";
import { DexSwitcher } from "./DexSwitcher";

/** The small outlined label of the bar (the status, the collateral): the same look as the tags of the market page. */
function Tag({ children, title, tone }: { children: string; title?: string; tone?: "live" | "halted" }) {
  return (
    <em title={title} className="inline-flex items-center gap-1.5 rounded-[3px] border border-border-subtle px-1.5 font-sans text-[12px] font-normal not-italic leading-5 text-text-secondary">
      {tone && <i aria-hidden className={`h-1.5 w-1.5 rounded-full ${tone === "live" ? "bg-up" : "bg-warning"}`} />}
      {children}
    </em>
  );
}

/**
 * The strip above the DEX's figures: the way back to the DEXs tab, the DEX's name and code, whether it trades, its
 * collateral, and the switch to another DEX; under it, who deploys it, since when, and how many of its markets trade. It
 * needs only the code, so it is drawn before any read and is the page's header when the DEX turns out to be unknown.
 */
export function DexBar({ code, identity }: { code: string; identity: Hip3DexIdentity | null }) {
  const dex = identity?.dex ?? code;
  const name = identity?.fullName && identity.fullName !== dex ? identity.fullName : null;
  const collateral = identity ? collateralText(identity.collateral) : null;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-[var(--page-px)] pt-[var(--page-gut)]">
        <Link href="/hip3/dexs" className="focus-ring inline-flex h-7 items-center gap-1 rounded-control text-[13px] text-text-secondary hover:text-text-primary max-[760px]:h-11">
          <ChevronLeft aria-hidden size={16} />
          DEXs
        </Link>
        <h2 className="flex min-w-0 items-center gap-2 text-[22px] font-semibold leading-8 tracking-[-0.02em]">
          {name !== null && <span className="min-w-0 truncate">{name}</span>}
          <em className={name !== null ? "mono rounded-[3px] border border-border-subtle px-1.5 text-[14px] font-normal not-italic leading-6 text-text-secondary" : "mono not-italic"}>{dex}</em>
        </h2>
        {identity && (identity.status === "active" ? <Tag tone="live">Trading</Tag> : <Tag tone="halted" title={identity.haltedSince === null ? haltedSinceReasonText(identity.haltedSinceReason) : `Halted since ${dateText(identity.haltedSince)}`}>{identity.haltedSince === null ? "Halted" : `Halted since ${dateText(identity.haltedSince)}`}</Tag>)}
        {collateral !== null && collateral.text !== "" && <Tag title={collateral.known ? "Collateral of the DEX" : "The symbol of the collateral token is not known"}>{collateral.text}</Tag>}
        <span className="ml-auto">
          <DexSwitcher current={dex} />
        </span>
      </div>
      {identity && (
        <dl className="flex flex-wrap items-center gap-x-6 gap-y-1 px-[var(--page-px)] pt-2 text-[13px] leading-5">
          <div className="flex items-center gap-2">
            <dt className="text-text-secondary">Deployer</dt>
            <dd>{identity.deployer === null ? <NoData reason="The deployer of this DEX is not read" /> : <Wallet address={identity.deployer} />}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="text-text-secondary">Since</dt>
            <dd className="mono" title={identity.firstRegisteredAt === null ? undefined : dateText(identity.firstRegisteredAt)}>
              {identity.firstRegisteredAt === null ? <NoData reason="No market is on record as registered" /> : monthYear(identity.firstRegisteredAt)}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="text-text-secondary">Markets</dt>
            <dd className="mono">
              {formatCount(identity.marketsLive)} of {formatCount(identity.marketsListed)} live
            </dd>
          </div>
        </dl>
      )}
    </>
  );
}
