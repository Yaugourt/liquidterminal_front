import type { ReactNode } from "react";

/** A titled group inside a demo block. */
export function DemoGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-[13px] font-medium text-text-secondary">{title}</h3>
      {children}
    </div>
  );
}
