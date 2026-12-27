"use client";

import Link from "next/link";
import { DoorLink } from "@/components/socle/DoorLink";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotTokenHead, SpotTokenPair } from "@/services/spot";
import { Tag } from "../shared/cells";
import { HYPE_INDEX } from "./model";

/** Above this many pairs, or this many characters of quote names, the switch is a list: a row of buttons would not fit a phone. */
const SEGMENT_PAIRS = 4;
const SEGMENT_CHARS = 24;

export interface TokenBarProps {
  index: number;
  head: SpotTokenHead | null;
  pairs: readonly SpotTokenPair[];
  shown: string | null;
  onPair: (coin: string) => void;
}

/** Who the token is: the way back to the list, its name and number, its marks, and the pair the page shows. */
export function TokenBar({ index, head, pairs, shown, onPair }: TokenBarProps) {
  return (
    <div data-token-bar className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-panel bg-surface px-5 py-3 max-[760px]:px-4">
      <Link href="/spot/tokens" className="focus-ring rounded-[2px] text-[13px] text-text-secondary hover:text-text-primary">
        <span aria-hidden>‹ </span>Tokens
      </Link>
      <h2 className="flex min-w-0 items-baseline gap-2 text-[18px] font-semibold leading-6">
        <span className="truncate" title={head?.fullName ? `${head.token.name}: ${head.fullName}` : undefined}>
          {head?.token.name ?? "Token"}
        </span>
        <span className="mono text-[13px] font-normal text-text-tertiary" title={head ? `Token number ${index}, id ${head.tokenId}` : `Token number ${index}`}>
          {`#${index}`}
        </span>
      </h2>
      {head?.bridged === true && <Tag title="A bridged asset: deployed by the deployer of a known bridge">bridged</Tag>}
      {head?.placeholderSupply && <Tag title="The supply is the technical maximum Hyperliquid writes when no limit is set">no supply limit</Tag>}
      {head?.canonical && <Tag title="A canonical token of Hyperliquid">canonical</Tag>}
      {head && head.basePairs === 0 && head.quotePairs === 0 && <Tag>no pair</Tag>}
      <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2 max-[760px]:ml-0 max-[760px]:w-full">
        {pairs.length > 1 &&
          shown !== null &&
          (pairs.length <= SEGMENT_PAIRS && pairs.reduce((sum, pair) => sum + pair.quote.name.length, 0) <= SEGMENT_CHARS ? (
            <PanelSegment label="Pair" options={pairs.map((pair) => ({ value: pair.coin, label: pair.quote.name }))} value={shown} onChange={onPair} />
          ) : (
            <select aria-label="Pair" value={shown} onChange={(event) => onPair(event.target.value)} className="focus-ring h-7 rounded-control border border-border-subtle bg-surface-2 px-2 text-[12px] text-text-primary max-[760px]:h-11">
              {pairs.map((pair) => (
                <option key={pair.coin} value={pair.coin}>
                  {`${pair.base.name}/${pair.quote.name}`}
                </option>
              ))}
            </select>
          ))}
        {index === HYPE_INDEX && <DoorLink label="HYPE" href="/hype" />}
        {head && head.quotePairs > 0 && head.basePairs > 0 && <span className="text-[12px] text-text-secondary">{`Quote of ${formatCount(head.quotePairs)} ${head.quotePairs === 1 ? "pair" : "pairs"}`}</span>}
      </div>
    </div>
  );
}
