import { cn } from "@/lib/utils";

interface PanelSegmentProps<V extends string> {
  /** Accessible name of the group: "Measure", "Scope". */
  label: string;
  options: ReadonlyArray<{ value: V; label: string }>;
  value: V;
  onChange: (value: V) => void;
}

/**
 * The segmented switch of a panel head ("Volume | OI", "All | Native | HIP-3"):
 * two to four buttons in one quiet track, the chosen one pressed. For choosing
 * what the panel shows, not for moving between pages.
 */
export function PanelSegment<V extends string>({ label, options, value, onChange }: PanelSegmentProps<V>) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-panel bg-surface-2 p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            "focus-ring h-6 whitespace-nowrap rounded-[2px] px-2.5 text-[12px] leading-4 transition-colors max-[760px]:h-8 max-[760px]:px-3",
            option.value === value ? "bg-surface-3 font-medium text-text-primary" : "text-text-secondary hover:text-text-primary"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
