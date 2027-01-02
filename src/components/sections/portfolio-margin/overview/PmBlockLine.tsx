import { StatusLine } from "@/components/socle/StatusLine";
import { PM_REASON, type Block } from "@/services/portfolio-margin";
import { BlockLine } from "../../hip3/shared/BlockLine";

/**
 * The line that stands in for a block of this page. When the scan that finds the accounts is switched off, nothing will read
 * it by itself: the line says so and offers no Retry. Every other case is the line the sections share.
 */
export function PmBlockLine({ name, block, onRetry }: { name: string; block: Block<unknown> | undefined; onRetry: () => void }) {
  if (block?.reasons.includes(PM_REASON.accountsOff)) return <StatusLine title={`${name} ${name.endsWith("s") || name.endsWith("found") ? "are" : "is"} not read`}>The scan that looks for accounts in portfolio margin is switched off.</StatusLine>;
  return <BlockLine name={name} block={block} onRetry={onRetry} />;
}
