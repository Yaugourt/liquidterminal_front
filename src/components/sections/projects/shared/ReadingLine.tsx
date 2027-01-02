import { StatusLine } from "@/components/socle/StatusLine";
import { PROJECTS_REASON, type Block } from "@/services/projects";
import { BlockLine } from "../../hip3/shared/BlockLine";

const OFF: readonly string[] = [PROJECTS_REASON.movesOff, PROJECTS_REASON.historyOff];

/** `BlockLine`, for a block whose reading can be switched off: nothing will read it, so the line promises no next read and offers no Retry. */
export function ReadingLine({ name, block, onRetry }: { name: string; block: Block<unknown> | undefined; onRetry: () => void }) {
  if (!block?.reasons.some((reason) => OFF.includes(reason))) return <BlockLine name={name} block={block} onRetry={onRetry} />;
  return <StatusLine title={`${name} ${name.endsWith("s") ? "are" : "is"} not read`}>This reading is switched off for now: there is no figure to show.</StatusLine>;
}
