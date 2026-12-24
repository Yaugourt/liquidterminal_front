import { BAR_TONE_CLASS } from "@/components/socle/tones";
import { cn } from "@/lib/utils";
import { BAR_FLOOR } from "./model";

/**
 * A figure with a thin bar under it, on the scale of the largest of its column: no bar under half a percent of it, where
 * it could not be told from nothing. The bar is for the screen; an image keeps the figure.
 */
export function BarValue({ text, value, max }: { text: string; value: number; max: number }) {
  const part = max > 0 ? value / max : 0;
  return (
    <span className="flex w-full min-w-0 flex-col items-end gap-[3px]">
      <span className="leading-4">{text}</span>
      <span aria-hidden data-capture-hide className="flex h-[3px] w-full justify-end">
        {part >= BAR_FLOOR && <i data-bar style={{ width: `${(part * 100).toFixed(2)}%` }} className={cn("socle-grow-x block h-full min-w-px rounded-[1px]", BAR_TONE_CLASS.hip3)} />}
      </span>
    </span>
  );
}
