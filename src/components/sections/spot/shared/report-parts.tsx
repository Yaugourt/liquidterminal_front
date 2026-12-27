import { SOURCES, type SourceId } from "@/components/socle/sources";
import type { Block } from "@/services/spot";
import { readNote } from "../../perpetuals/shared/report-parts";
import { blockNote } from "./reasons";

/** What the Reports of the Spot tabs write the same way. */

/** The sources of a block, by their printed names, with its read time. */
export function sourceText(what: string, block: Block<unknown>): string {
  const names = block.source.flatMap((id) => (id in SOURCES ? [SOURCES[id as SourceId].label] : []));
  return `${names.length > 0 ? `${names.join(" and ")}, ` : ""}${what}, through Liquid Terminal${readNote(block.readAt)}.`;
}

/** The note under a figure: what it says, what its block lacks, and the numbers of its sources. */
export const noted = (text: string, block: Block<unknown>, sources: readonly number[]) =>
  [text, blockNote(block) ? `${blockNote(block)}.` : "", `Source${sources.length > 1 ? "s" : ""} ${sources.join(" and ")}.`].filter(Boolean).join(" ");

/** The method, at the end of the sheet and before its sources. */
export function ReportMethod({ paragraphs }: { paragraphs: readonly string[] }) {
  return (
    <section aria-label="Method" className="mt-10 grid grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
      <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Method</h3>
      <div className="col-start-2 max-w-[72ch] space-y-3 text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">
        {paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
    </section>
  );
}
