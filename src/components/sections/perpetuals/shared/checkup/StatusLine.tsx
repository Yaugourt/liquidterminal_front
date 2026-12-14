import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One line that says what is missing and when it comes, in place of a panel that has nothing to draw yet (a history
 * that is still being recorded, a read that is switched off). It is a strip of one line, never a tall box that says
 * "off" or "building". To move into the kit.
 */
export function StatusLine({ title, children, action, control, className }: { title: string; children: ReactNode; action?: { label: string; onClick: () => void }; control?: ReactNode; className?: string }) {
  return (
    <div role="status" className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 rounded-panel bg-surface px-[var(--pin,20px)] py-3 text-[13px] leading-5 text-text-secondary [--pin:20px] max-[760px]:[--pin:16px]", className)}>
      <b className="text-[14px] font-semibold text-text-primary">{title}</b>
      <span className="min-w-0">{children}</span>
      {control && <span className="ml-auto shrink-0">{control}</span>}
      {action && (
        <button type="button" onClick={action.onClick} className={cn("focus-ring inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary hover:bg-surface-2 max-[760px]:h-11", !control && "ml-auto")}>
          {action.label}
        </button>
      )}
    </div>
  );
}
