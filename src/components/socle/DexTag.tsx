import Link from "next/link";
import { cn } from "@/lib/utils";

/** The small outlined label after a HIP-3 market name: the DEX it trades on ("xyz"). */
export function DexTag({ children, className }: { children: string; className?: string }) {
  return (
    <em className={cn("ml-1.5 rounded-[3px] border border-border-subtle px-1 font-sans text-[12px] font-normal not-italic leading-4 text-text-secondary", className)}>{children}</em>
  );
}

/** A market id as the backend writes it: "BTC" (native) or "xyz:SP500" (HIP-3, DEX first). */
export function splitMarketId(id: string): { name: string; dex: string | null } {
  const colon = id.indexOf(":");
  return colon < 0 ? { name: id, dex: null } : { name: id.slice(colon + 1), dex: id.slice(0, colon) };
}

/**
 * A market's name as the tables write it: its name, then its DEX tag when it
 * is a HIP-3 market, never "xyz:SP500" in a text. With `href` it is the door
 * of the row, a link to the market page (underlined on hover).
 */
export function MarketName({ id, href }: { id: string; href?: string }) {
  const { name, dex } = splitMarketId(id);
  const content = (
    <>
      <span className="min-w-0 truncate group-hover/mk:underline group-hover/mk:decoration-text-tertiary group-hover/mk:underline-offset-[3px]">{name}</span>
      {dex && <DexTag>{dex}</DexTag>}
    </>
  );
  if (!href) return <span className="inline-flex min-w-0 max-w-full items-center">{content}</span>;
  return (
    <Link href={href} className="focus-ring group/mk inline-flex min-w-0 max-w-full items-center rounded-[2px] text-inherit">
      {content}
    </Link>
  );
}
