import type { Block } from "@/services/hip3";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";

/** Reasons that say the back has nothing to read yet and will read it by itself: asking again would change nothing. */
const WAITING = (reason: string) => reason.endsWith("_NO_COPY") || reason === "HIP3_ROLES_NOT_READ";

/**
 * The line that stands in for a panel whose block the back could not read: one strip that says what is missing, never
 * a tall empty box. A block the back has no copy of yet says it is read again by itself and offers no Retry; any other
 * failure offers one. To move into the kit with `StatusLine` (the Overview writes the same line in its own file).
 */
export function BlockLine({ name, block, onRetry }: { name: string; block: Block<unknown> | undefined; onRetry: () => void }) {
  const waiting = block?.reasons.some(WAITING) ?? false;
  return (
    <StatusLine title={`${name} ${name.endsWith("s") ? "are" : "is"} not read`} action={waiting ? undefined : { label: "Retry", onClick: onRetry }}>
      {waiting ? "The service has no copy of it yet. It is read again by itself." : "It did not come back."}
    </StatusLine>
  );
}
