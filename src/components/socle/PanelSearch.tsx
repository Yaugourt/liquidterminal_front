import { cn } from "@/lib/utils";
import { SearchIcon } from "./panel-icons";

interface PanelSearchProps {
  value: string;
  onChange: (value: string) => void;
  /** What is searched, 12 px: "Search market". It is also the accessible name. */
  placeholder: string;
  className?: string;
}

/**
 * The search field of a panel head: 28 px, a magnifier at the left, the quiet surface of the other head
 * controls. It filters as the visitor types and keeps the focus while the table below redraws.
 */
export function PanelSearch({ value, onChange, placeholder, className }: PanelSearchProps) {
  return (
    <label className={cn("relative inline-flex items-center", className)}>
      <span aria-hidden className="pointer-events-none absolute left-2 text-text-tertiary">
        <SearchIcon />
      </span>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        className="focus-ring h-7 w-44 rounded-control border border-border-subtle bg-surface-2 pl-7 pr-2 text-[12px] leading-4 text-text-primary placeholder:text-text-tertiary hover:border-border-strong max-[760px]:h-11 max-[760px]:w-full"
      />
    </label>
  );
}
