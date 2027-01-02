import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import type { Hip4MarketRef } from "@/services/hip4";

/** The address of one market's own page: a question and an isolated outcome are two namespaces, `kind` says which. */
export const marketHref = ({ kind, id }: Hip4MarketRef): string => `/hip4/${kind}/${id}`;

/**
 * A market's title as the door to its page. It takes the classes of the text it replaces, so a cut or a wrap stays as it
 * was. `market` null (a market the source does not name) leaves the text as text. Never put it around a link.
 */
export function MarketLink({ market, className, children, ...rest }: Omit<ComponentProps<"span">, "ref"> & { market: Hip4MarketRef | null }) {
  if (market === null) {
    return (
      <span className={className} {...rest}>
        {children}
      </span>
    );
  }
  return (
    <Link href={marketHref(market)} data-market-link className={cn("focus-ring rounded-[2px] underline-offset-2 hover:underline", className)} {...rest}>
      {children}
    </Link>
  );
}
