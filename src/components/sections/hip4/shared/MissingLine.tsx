import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import type { Block } from "@/services/hip4";

/**
 * The line that stands in for a panel whose block was not read: one strip that says what is missing, never a tall empty
 * box. A block the service has nothing for yet is read again by itself and offers no Retry; any other failure offers one.
 * To move into the kit with `StatusLine`.
 */
export function MissingLine({ name, plural = false, block, onRetry }: { name: string; plural?: boolean; block: Block<unknown> | undefined; onRetry: () => void }) {
  const waiting = block?.reasons.some((reason) => reason.endsWith("_NO_COPY")) ?? false;
  return (
    <StatusLine title={`${name} ${plural ? "are" : "is"} not read`} action={waiting ? undefined : { label: "Retry", onClick: onRetry }}>
      {waiting ? "The service has nothing to show yet. It is read again by itself." : "It did not come back."}
    </StatusLine>
  );
}
