import type { ReactNode } from "react";

/** A short sheet of labels and their figures, ruled like a table (a `<dl>`: there is nothing to sort or to scroll). */
export function LabelLines({ lines }: { lines: ReadonlyArray<{ label: string; value: ReactNode }> }) {
  return (
    <dl className="text-[14px] leading-5">
      {lines.map((line) => (
        <div key={line.label} className="flex items-center justify-between gap-3 border-t border-border-subtle py-2">
          <dt className="min-w-0 text-text-secondary">{line.label}</dt>
          <dd className="mono shrink-0 whitespace-nowrap">{line.value}</dd>
        </div>
      ))}
    </dl>
  );
}
