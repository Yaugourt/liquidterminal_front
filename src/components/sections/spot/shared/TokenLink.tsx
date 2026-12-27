import Link from "next/link";
import { cn } from "@/lib/utils";
import type { SpotTokenRef } from "@/services/spot";
import { isUsdc } from "./labels";

/** The page of one Spot token. By its index, never by its name: two tokens may carry one name. */
export const tokenHref = (index: number): string => `/spot/token/${index}`;

/**
 * A token name, itself the door to the page of the token: every name of the section is written with it (a Capture image
 * keeps the text). No prefetch: a list holds hundreds of them.
 */
export function TokenLink({ token, className, title }: { token: SpotTokenRef; className?: string; title?: string }) {
  return (
    <Link href={tokenHref(token.index)} prefetch={false} title={title ?? `${token.name}, open the page of the token`} className={cn("focus-ring rounded-[2px] underline-offset-2 hover:underline", className)}>
      {token.name}
    </Link>
  );
}

/** A pair written as `pairText` writes it, each of its names the door to that token. */
export function PairLinks({ pair, className }: { pair: { base: SpotTokenRef; quote: SpotTokenRef }; className?: string }) {
  return (
    <span className={className}>
      <TokenLink token={pair.base} />
      {!isUsdc(pair.quote) && (
        <>
          /<TokenLink token={pair.quote} />
        </>
      )}
    </span>
  );
}
