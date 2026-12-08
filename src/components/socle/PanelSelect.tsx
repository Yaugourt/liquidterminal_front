import { cn } from "@/lib/utils";

interface PanelSelectProps {
  /** Accessible name: "DEX", "Category". */
  label: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * The drop-down of a panel head: a native select (so the phone gets its own picker), 28 px, in the
 * quiet surface of the other head controls. For a filter with more choices than `PanelSegment` holds.
 */
export function PanelSelect({ label, options, value, onChange, disabled, className }: PanelSelectProps) {
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        "focus-ring h-7 rounded-control border border-border-subtle bg-surface-2 px-2 text-[12px] leading-4 text-text-primary hover:border-border-strong disabled:cursor-default disabled:opacity-45 disabled:hover:border-border-subtle max-[760px]:h-11",
        className
      )}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
