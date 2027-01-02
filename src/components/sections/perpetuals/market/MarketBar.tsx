"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { MarketName } from "@/components/socle/DexTag";
import { categoryLabel } from "../shared/labels";
import { Switcher } from "./Switcher";

/** The small outlined label of the bar (the kind of market, its category): the same look as a DEX tag after a market name. */
function Tag({ children }: { children: string }) {
  return <em className="rounded-[3px] border border-border-subtle px-1.5 font-sans text-[12px] font-normal not-italic leading-5 text-text-secondary">{children}</em>;
}

/**
 * The strip above the market's figures: the way back to the Markets tab, the market's name with its kind (native, or
 * the HIP-3 DEX) and category, and the switch to another market. It needs only the id, so it is drawn before any read
 * and is the page's header when the market turns out to be unknown.
 */
export function MarketBar({ market, category }: { market: string; category: string | null }) {
  const dex = market.includes(":") ? market.slice(0, market.indexOf(":")) : null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-[var(--page-px)] pt-[var(--page-gut)]">
      <Link href="/perpetuals/markets" className="focus-ring inline-flex h-7 items-center gap-1 rounded-control text-[13px] text-text-secondary hover:text-text-primary max-[760px]:h-11">
        <ChevronLeft aria-hidden size={16} />
        Markets
      </Link>
      <h2 className="flex items-center gap-2 text-[22px] font-semibold leading-8 tracking-[-0.02em]">
        <MarketName id={market} />
      </h2>
      <Tag>{dex ? "HIP-3" : "Native"}</Tag>
      {category && <Tag>{categoryLabel(category)}</Tag>}
      <span className="ml-auto">
        <Switcher current={market} />
      </span>
    </div>
  );
}
