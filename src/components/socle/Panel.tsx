"use client";

import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { cn } from "@/lib/utils";
import { CaptureButton, type CaptureOptions } from "./capture/CaptureButton";
import { DoorLink, type DoorTarget } from "./DoorLink";
import { WarnIcon } from "./panel-icons";
import type { PanelStatus } from "./panel-state";
import { useFoldSlot } from "./PhoneFold";
import { FiguresSkeleton, PanelEmpty, PanelFailure, PanelSkeleton, type PanelSkeletonKind } from "./PanelStates";
import { sourceLabels, type SourceId } from "./sources";

export interface PanelProps {
  /** Stable id: the anchor of the panel, the name of its Capture file. */
  id: string;
  /** Short noun label, never a sentence: "Price moves", "Funding". */
  title: string;
  /** Quiet word after the title: "24h", "annualized", "bp". */
  suffix?: string;
  /** Control of the head (period or scope switch, filters). Dimmed while loading. */
  control?: ReactNode;
  /**
   * The control is a set of filters too wide for the head on a narrow screen: under 1360 px it drops to its
   * own row under the title (the head wraps) and takes the whole width, from 1360 px it stays at the right.
   */
  controlWraps?: boolean;
  /** The alert bell of the head (a later change fills it). Omit when nothing here can be alerted. */
  bell?: ReactNode;
  /**
   * The Capture button of the head: on by default, `false` removes it. The options name the
   * download file, give the sentence that goes in the image (never on screen), and an optional
   * server tile (`/api/tile/*`) used when the browser cannot draw the image.
   */
  capture?: false | CaptureOptions;
  /** The key figures under the head: a `Figures` row. */
  figures?: ReactNode;
  /** The drawing: a table, a chart, a list. Rendered hidden while the panel loads, to keep its final height. */
  children?: ReactNode;
  /** Drop the body padding: the drawing runs edge to edge (the ribbon). */
  flush?: boolean;
  /** Colours, unit, floor ("$1M+ volume"): the left of the legend row. */
  legend?: ReactNode;
  /** The way to the detail tab, last item of the legend row, right aligned. */
  door?: DoorTarget;
  /** Where the figures come from, named in the foot. Required: a panel without a source is a defect. */
  source: SourceId | readonly SourceId[];
  /** When the data was read upstream (the block's `readAt`), never the time of the page. Required, null when unknown. */
  readAt: number | Date | null;
  /** `ready` by default is not assumed: the page says it. */
  status: PanelStatus;
  /** Run again after a failed read; the failure message shows a Retry button when it is given. */
  onRetry?: () => void;
  /** A live stream: "Live" with a cyan dot replaces the read time. */
  live?: boolean;
  /** The one short label of an empty panel. */
  emptyLabel?: string;
  /** Placeholder shape while loading (default `rows`). */
  skeleton?: PanelSkeletonKind;
  /** Number of lines of the `rows` placeholder, or cells of the `kpis` one. */
  skeletonSize?: number;
  /**
   * Height in px of the body when `children` are not rendered yet (the data is not there), so the panel does not jump on
   * arrival. Held for as long as the data loads. An empty or failed panel takes the height of its message.
   */
  reserveHeight?: number;
  className?: string;
}

/** What a tool of the head needs to know about the panel it sits in (the Capture reads it). */
export interface PanelContextValue {
  id: string;
  title: string;
  suffix?: string;
  status: PanelStatus;
  /** True when the figures and the drawing are on screen (not loading, empty or failed). */
  showsData: boolean;
  source: SourceId | readonly SourceId[];
  readAt: number | Date | null;
}

const PanelContext = createContext<PanelContextValue | null>(null);

/** The panel the caller is inside, or null outside any panel. */
export function usePanelContext(): PanelContextValue | null {
  return useContext(PanelContext);
}

/** Body height of a panel that is asked again after a failure or an empty answer. */
const RETRY_BODY = 120;

const MESSAGE_STATES: ReadonlySet<PanelStatus> = new Set(["loading", "empty", "error"]);

/** The right of the foot: the read time, or what is wrong with it. */
function ReadStamp({ status, readAt, live }: { status: PanelStatus; readAt: number | Date | null; live?: boolean }) {
  const stamp = readAt == null ? null : formatReadTime(readAt, "stamp");
  if (status === "loading") return <span>Loading</span>;
  if (status === "error") return <span>Read failed</span>;
  if (status === "stale" || status === "partial") {
    const word = status === "stale" ? "Stale" : "Partial";
    const title = status === "stale" ? "The last refresh failed: these figures are from the previous read" : "Some inputs of this panel could not be read";
    return (
      <span title={title} className="inline-flex h-4 items-center gap-1.5 text-warning">
        <WarnIcon />
        {stamp ? `${word} · read ${stamp}` : word}
      </span>
    );
  }
  if (live) {
    return (
      <span className="inline-flex h-4 items-center gap-1.5">
        <span aria-hidden className="h-2 w-2 rounded-full bg-brand" />
        Live
      </span>
    );
  }
  return stamp ? <span>Read {stamp}</span> : null;
}

/**
 * The standard data panel: head (title, quiet suffix, control, bell, Capture),
 * figures, drawing, legend with the door, and the foot that says where the
 * data comes from and when it was read, and nothing else.
 *
 * One `status` drives every state: `loading` hides the drawing under a
 * placeholder of its final height, for as long as it lasts; `empty` and
 * `error` replace the drawing, its figures and its legend with one short
 * message, and take no more room than it; `stale` dims the drawing and dates
 * the foot, `partial` keeps it and says so in the foot. A backend block maps
 * to the props with `blockToPanelState`.
 */
export function Panel({
  id,
  title,
  suffix,
  control,
  controlWraps = false,
  bell,
  capture = {},
  figures,
  children,
  flush = false,
  legend,
  door,
  source,
  readAt,
  status,
  onRetry,
  live,
  emptyLabel = "No data",
  skeleton = "rows",
  skeletonSize,
  reserveHeight,
  className,
}: PanelProps) {
  const covered = MESSAGE_STATES.has(status);
  const loading = status === "loading";
  const showsData = !covered;
  // What a message replaces leaves the flow but stays mounted: a control keeps its choice for the next good read.
  const replaced = covered && !loading;
  const away = replaced ? "hidden" : cn("contents", loading && "invisible");
  const context = useMemo<PanelContextValue>(() => ({ id, title, suffix, status, showsData, source, readAt }), [id, title, suffix, status, showsData, source, readAt]);
  const sources = sourceLabels(source);
  // In a phone fold the tools go to the fold's header: the head of the panel is left to its control.
  const section = useRef<HTMLElement>(null);
  const foldSlot = useFoldSlot(section);
  const tools = (
    <>
      {bell}
      {capture !== false && <CaptureButton {...capture} />}
    </>
  );
  // Without children the body still has a height, or a loading panel would be a head and a foot.
  const reserve = reserveHeight ?? 160;
  // `answer && rows.length > 0 && <Chart />` gives null or false: neither draws anything.
  const drawn = children != null && children !== false;
  // After a failure or an empty answer, a new try starts at a short height: the panel does not grow for the time of a Retry.
  const [missed, setMissed] = useState(false);
  if (!loading && missed !== replaced) setMissed(replaced);
  const waiting = missed ? Math.min(reserve, RETRY_BODY) : reserve;
  // A panel that shows its data takes the height of what it draws, and nothing for a child that is false.
  const bodyMinHeight = loading ? (drawn ? undefined : waiting) : !covered && children == null ? reserve : undefined;

  return (
    <PanelContext.Provider value={context}>
      <section
        ref={section}
        id={id}
        data-panel
        data-state={status}
        // Only a message to show, or a new try after it: the row does not stretch it to its neighbour (`SHORT_PANEL`).
        data-short={replaced || (loading && missed) || undefined}
        aria-labelledby={`${id}-title`}
        aria-busy={loading || undefined}
        className={cn("relative flex min-w-0 flex-col rounded-panel bg-surface [--pin:20px] max-[760px]:[--pin:16px]", className)}
      >
        {/*
          The title is never cut to make room: the tools (control, bell, Capture) sit in one group that goes under the
          title, whole, when the row is too short. On a phone, and under 1360 px for a wide control (`controlWraps`),
          the group opens up: the bell and Capture stay beside the title and the control takes its own line.
        */}
        <header className="flex flex-wrap items-center gap-x-2 gap-y-2 pl-[var(--pin)] pr-4 pt-4 max-[760px]:pb-0 max-[760px]:pr-1 max-[760px]:pt-2">
          <h2 id={`${id}-title`} className="mr-auto min-w-0 max-w-full shrink-0 truncate text-[15px] font-semibold leading-5 tracking-[-0.005em]">
            {title}
            {suffix && <small className="ml-2 text-[13px] font-normal text-text-secondary">{suffix}</small>}
          </h2>
          <div className={cn("ml-auto flex shrink-0 items-center gap-2 max-[760px]:contents", controlWraps && "max-[1359px]:contents")}>
            {control && (
              <div className={cn("shrink-0 max-[760px]:order-3 max-[760px]:basis-full max-[760px]:pr-3", controlWraps && "max-[1359px]:order-3 max-[1359px]:basis-full", loading && "pointer-events-none opacity-45")} inert={loading}>
                {control}
              </div>
            )}
            {foldSlot ? createPortal(tools, foldSlot) : tools}
          </div>
        </header>

        {figures && (
          <div data-panel-figures className={cn("relative px-[var(--pin)] pt-4 max-[760px]:pt-3", replaced && "hidden", status === "stale" && "opacity-70")}>
            <div className={away} inert={covered} aria-hidden={covered || undefined}>
              {figures}
            </div>
            {loading && <FiguresSkeleton />}
          </div>
        )}

        <div
          data-panel-body
          data-flush={flush || undefined}
          className={cn("relative flex min-w-0 flex-1 flex-col", flush && !replaced ? "p-0" : "px-[var(--pin)] py-4", status === "stale" && "opacity-70")}
          style={bodyMinHeight ? { minHeight: bodyMinHeight } : undefined}
        >
          <div className={away} inert={covered} aria-hidden={covered || undefined}>
            {children}
          </div>
          {loading && <PanelSkeleton kind={skeleton} rows={skeletonSize} cells={skeletonSize} />}
          {status === "empty" && <PanelEmpty label={emptyLabel} />}
          {status === "error" && <PanelFailure onRetry={onRetry} />}
        </div>

        {(legend || door) && (
          <div data-panel-legend className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 px-[var(--pin)] pb-4 text-[12px] leading-4 text-text-secondary", loading && "invisible", replaced && "hidden", status === "stale" && "opacity-70")}>
            {legend}
            {door && <DoorLink {...door} className="ml-auto" />}
          </div>
        )}

        <footer data-panel-foot className="mt-auto flex items-center justify-between gap-4 border-t border-border-subtle px-[var(--pin)] py-3 text-[12px] leading-4 text-text-tertiary max-[760px]:flex-col max-[760px]:items-start max-[760px]:gap-0">
          <span>{sources && <>Source: {sources}</>}</span>
          <span className="flex h-4 shrink-0 items-center">
            <ReadStamp status={status} readAt={readAt} live={live} />
          </span>
        </footer>
      </section>
    </PanelContext.Provider>
  );
}
