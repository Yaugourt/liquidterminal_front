import { cn } from "@/lib/utils";
import { NoData } from "../../perpetuals/shared/checkup/NoData";

/**
 * On a table's box: in an image the table is not clipped by its scroll container, so the image sees that it is too wide
 * and draws it smaller instead of cutting its last column.
 */
export const WHOLE_IN_IMAGE = "min-w-0 [[data-capture-frame]_&_.overflow-x-auto]:!overflow-visible";

/** An image has rows of one line: what sits under a figure on screen sits beside it there. */
const ONE_LINE_IN_IMAGE = "[[data-capture-frame]_&]:flex-row [[data-capture-frame]_&]:items-baseline [[data-capture-frame]_&]:gap-1.5";
export const stack = (end: boolean) => cn("flex min-w-0 flex-col leading-4", ONE_LINE_IN_IMAGE, end ? "items-end [[data-capture-frame]_&]:justify-end" : "items-start");

/** Six cells of a ribbon on two rows of three from 761 px (the kit's ribbon sets six side by side, too narrow for their lines). */
export const THREE_BY_TWO =
  "min-[761px]:[&_[data-ribbon]]:grid-cols-3 min-[761px]:[&_[data-ribbon]>:nth-child(4)]:border-l-0 min-[761px]:[&_[data-ribbon]>:nth-child(n+4)]:border-t";

/** A dash with its reason: the full sentence in its tip and accessible name, two words written under it. */
export function Dash({ why, end = true }: { why: { reason: string; words: string }; end?: boolean }) {
  return (
    <span className={stack(end)}>
      <NoData reason={why.reason} />
      <span className="whitespace-nowrap font-sans text-[12px] text-text-tertiary">{why.words}</span>
    </span>
  );
}

/** Words in a column of figures: the page's sans face, mono is for figures. */
export const Words = ({ children }: { children: React.ReactNode }) => <span className="font-sans tracking-normal">{children}</span>;
