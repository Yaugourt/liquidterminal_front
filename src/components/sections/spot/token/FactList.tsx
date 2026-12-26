import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface Fact {
  label: string;
  value: ReactNode;
}

/** Labelled facts, one a line, a long value wrapping under itself. With `split` they take two columns on a wide panel. */
export function FactList({ facts, split = false }: { facts: readonly Fact[]; split?: boolean }) {
  return (
    <dl className={cn("grid grid-cols-1 text-[13px] leading-5", split && "min-[901px]:grid-cols-2 min-[901px]:gap-x-10")}>
      {facts.map((fact) => (
        <div key={fact.label} className="grid min-h-[32px] grid-cols-[132px_minmax(0,1fr)] items-baseline gap-x-3 border-t border-border-subtle py-1.5 max-[760px]:grid-cols-[112px_minmax(0,1fr)]">
          <dt className="text-text-secondary">{fact.label}</dt>
          <dd className="min-w-0 break-words">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
