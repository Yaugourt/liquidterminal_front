import { cn } from "@/lib/utils";
import { BAR_TONE_CLASS, type BarTone } from "./tones";

export interface SplitPart {
  /** Size of the part. Zero or negative parts are not drawn. */
  value: number;
  tone: BarTone;
}

/**
 * Parts of one whole on a 6 px bar, a 2 px gap between them: native and HIP-3,
 * longs and shorts. The widths are the shares of the total. A whole of zero
 * draws nothing (an empty slot of the same height keeps the layout still).
 */
export function SplitBar({ parts, className }: { parts: readonly SplitPart[]; className?: string }) {
  const drawn = parts.filter((part) => part.value > 0 && Number.isFinite(part.value));
  return (
    <span aria-hidden className={cn("flex h-1.5 gap-0.5", className)}>
      {drawn.map((part, index) => part.value > 0 && (
        // A part keeps a hairline of width however small its share, so it never disappears; a zero part is not drawn.
        <i key={index} style={{ flexGrow: part.value }} className={cn("socle-grow-x block h-full min-w-px basis-0 rounded-[1px]", BAR_TONE_CLASS[part.tone])} />
      ))}
    </span>
  );
}
