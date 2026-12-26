"use client";

import { cn } from "@/lib/utils";

export interface Choice<V extends string> {
  value: V;
  label: string;
  /** False when the source cannot give this choice: the button is greyed and says why. */
  available?: boolean;
  reason?: string | null;
}

/**
 * The kit's `PanelSegment` with choices the source cannot give: such a choice stays in place, greyed, not pressable, its
 * reason in the tooltip and in the accessible name. Local to the section: the kit's segment has no disabled option.
 */
export function ChoiceSegment<V extends string>({ label, options, value, onChange }: { label: string; options: ReadonlyArray<Choice<V>>; value: V; onChange: (value: V) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap rounded-panel bg-surface-2 p-0.5">
      {options.map((option) => {
        const off = option.available === false;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            aria-disabled={off || undefined}
            title={off ? (option.reason ?? undefined) : undefined}
            onClick={() => {
              if (!off) onChange(option.value);
            }}
            className={cn(
              "focus-ring h-6 whitespace-nowrap rounded-[2px] px-2.5 text-[12px] leading-4 transition-colors max-[760px]:h-8 max-[760px]:px-3",
              option.value === value ? "bg-surface-3 font-medium text-text-primary" : off ? "cursor-not-allowed text-text-tertiary" : "text-text-secondary hover:text-text-primary"
            )}
          >
            {option.label}
            {off && option.reason ? <span className="sr-only">{`, not available: ${option.reason}`}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
