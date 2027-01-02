import { cn } from "@/lib/utils";

/**
 * An absent figure with its reason written in the cell, not only in a tooltip: a phone has no hover, so a lone dash
 * would say nothing there. Quiet ink, 12 px, an en dash then the short reason; the long reason in the title.
 * Local to the section: the kit's `NoData` shows the reason on hover only (listed as a kit gap).
 */
export function Gap({ text, title, className }: { text: string; title?: string; className?: string }) {
  return (
    <span data-no-data title={title ?? text} aria-label={`No figure: ${title ?? text}`} className={cn("whitespace-nowrap font-sans text-[12px] font-normal text-text-tertiary", className)}>
      {"– "}
      {text}
    </span>
  );
}
