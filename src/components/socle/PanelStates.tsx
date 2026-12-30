import { useStillTrying } from "@/hooks/loadingLimit";
import { cn } from "@/lib/utils";
import { EmptyIcon, ErrorIcon } from "./panel-icons";

/** Which placeholder shape stands for the drawing while a panel loads. */
export type PanelSkeletonKind = "rows" | "block" | "kpis" | "two";

/** One pale block with the shimmer passing over it. */
function Bone({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <i
      style={style}
      className={cn(
        "relative block overflow-hidden rounded-[2px] bg-surface-2",
        "before:absolute before:inset-0 before:-translate-x-full before:bg-gradient-to-r before:from-transparent before:via-text-primary/5 before:to-transparent before:animate-[socle-shimmer_1.4s_infinite] motion-reduce:before:animate-none",
        className
      )}
    />
  );
}

/**
 * The placeholder drawn over the (hidden) body of a loading panel. It sits
 * exactly where the drawing goes, so nothing moves when the data arrives.
 */
export function PanelSkeleton({ kind, rows = 8, cells = 5 }: { kind: PanelSkeletonKind; rows?: number; cells?: number }) {
  if (kind === "kpis") {
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 flex">
        {Array.from({ length: cells }, (_, i) => (
          <div key={i} className={cn("flex min-w-0 flex-1 flex-col gap-2 px-[var(--pin)] py-5", i > 0 && "border-l border-border-subtle", "max-[760px]:basis-1/2 max-[760px]:flex-wrap")}>
            <Bone className="h-3 w-[56%]" />
            <Bone className="h-7 w-[78%]" />
            <Bone className="h-3 w-[64%]" />
            <Bone className="h-3 w-[52%]" />
          </div>
        ))}
      </div>
    );
  }
  if (kind === "block") {
    return (
      <div aria-hidden className="pointer-events-none absolute inset-x-[var(--pin)] inset-y-4 flex flex-col">
        <Bone className="flex-1" />
      </div>
    );
  }
  const lines = kind === "two" ? 2 : rows;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-[var(--pin)] inset-y-4 flex flex-col justify-around">
      {Array.from({ length: lines }, (_, i) => (
        <Bone key={i} className={kind === "two" ? "h-5 w-full" : "h-2"} style={kind === "two" ? undefined : { width: `${(92 - i * (60 / lines)).toFixed(0)}%` }} />
      ))}
    </div>
  );
}

/** The three placeholders of the figures row of a loading panel. */
export function FiguresSkeleton() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-[var(--pin)] top-4 flex h-11 gap-8 max-[760px]:top-3">
      {[0, 1, 2].map((i) => (
        <Bone key={i} className="h-10 w-24" />
      ))}
    </div>
  );
}

/** The one short message that replaces the drawing of an empty panel. In the flow, so the panel is as tall as its message. */
export function PanelEmpty({ label }: { label: string }) {
  return (
    <div data-panel-message className="flex flex-1 items-center justify-center gap-3 text-center">
      <span className="text-text-tertiary">
        <EmptyIcon />
      </span>
      <b className="text-[16px] font-semibold leading-6 text-text-primary">{label}</b>
    </div>
  );
}

/** Said under a failure while the read that `retry` asks again is past the loading limit and still being asked. */
export function StillTrying({ retry }: { retry: (() => void) | undefined }) {
  return useStillTrying(retry) ? <span className="text-[13px] leading-5 text-text-secondary">The service is slow to answer. Still trying.</span> : null;
}

/**
 * The failure message of a panel whose read failed, with the way to try again.
 * A failed Report reads the same, with its own words and a second way out
 * (`children`, under the button). In the flow: its box is as tall as what it says.
 */
export function PanelFailure({ onRetry, title, retryLabel = "Retry", children }: { onRetry?: () => void; title?: string; retryLabel?: string; children?: React.ReactNode }) {
  return (
    <div role="alert" data-panel-message className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <span className="text-error">
        <ErrorIcon />
      </span>
      <b className="text-[16px] font-semibold leading-6 text-text-primary">{title ?? "Could not load"}</b>
      {title === undefined && <StillTrying retry={onRetry} />}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="focus-ring inline-flex h-9 items-center rounded-control border border-border-strong px-3 text-sm font-medium text-text-secondary hover:text-text-primary max-[760px]:h-11"
        >
          {retryLabel}
        </button>
      )}
      {children}
    </div>
  );
}
