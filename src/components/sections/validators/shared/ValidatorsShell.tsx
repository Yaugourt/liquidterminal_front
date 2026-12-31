"use client";

import { Fragment, type ReactNode } from "react";
import { Faq, type FaqEntry } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelSize } from "@/components/socle/panel-board-layout";
import { kindInView, type PanelKind } from "@/components/socle/panel-view";
import { PanelStack, type PanelRowVariant } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { StatusLine } from "@/components/socle/StatusLine";
import { ReportOnly, ScreenOnly } from "@/components/socle/ViewMode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import type { ValidatorsBlock, ValidatorsPageState } from "@/services/validators";
import type { ReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { stampText } from "./format";
import { isQuiet, reasonText } from "./labels";

export const HISTORY_TEXT = "Hyperliquid gives the stake of the moment only, so Liquid Terminal keeps one reading of the register a day. No earlier day is kept yet: changes and daily figures appear once there is one.";
const SECTION = HL_SECTIONS.find((section) => section.id === "validators");

export interface PanelEntry {
  /** The name of its block in the answer (and in `page.staleBlocks`). */
  block: string;
  /** Set when two panels draw one block: the second one's own key. Only the first says the block is missing. */
  key?: string;
  title: string;
  /** What it is in the three views: see `BoardPanel`. */
  kind: PanelKind;
  size?: PanelSize;
  /** The one line a phone shows while the panel is folded. */
  summary: string;
  node: ReactNode;
  /** The node is one line that carries its own title: a phone shows it as it is, without a fold around it. */
  isLine?: boolean;
  /** The panel reads its own route: the block it is named after is not in the answer of the page, and it says itself what is missing. */
  ownRead?: boolean;
  /** A panel of the same kind set under this one, in its cell: it fills the height the neighbour leaves. Used with the first in every view. */
  below?: PanelEntry;
}
export interface PanelRowEntry {
  variant: PanelRowVariant;
  align?: "stretch" | "start";
  panels: readonly PanelEntry[];
}

const keyOf = (entry: PanelEntry) => entry.key ?? entry.block;

/** True when the top bar may say "updated": nothing stale, nothing missing, no failed refresh, and the oldest reading is of the current UTC day (the bar prints an hour without its day, so an older one would pass for today). */
export function mayClaimFresh(page: ValidatorsPageState, missing: readonly string[], refreshFailed: boolean, now: number): boolean {
  if (refreshFailed || page.stale || missing.length > 0 || page.oldestReadAt === null) return false;
  const day = (ms: number) => Math.floor(ms / 86_400_000);
  return day(page.oldestReadAt) === day(now);
}

/** What the page says of its freshness when the top bar stays silent: the oldest reading by name, the other old ones, and what is missing. */
function FreshnessLine({ page, missing, refreshFailed, titles, onRetry }: { page: ValidatorsPageState; missing: readonly string[]; refreshFailed: boolean; titles: Readonly<Record<string, string>>; onRetry: () => void }) {
  const name = (block: string) => titles[block] ?? block;
  const others = page.staleBlocks.filter((block) => block !== page.oldestBlock);
  const parts: string[] = [];
  if (page.oldestReadAt !== null && page.oldestBlock) parts.push(`Oldest: ${name(page.oldestBlock)}, read ${stampText(page.oldestReadAt)}.`);
  if (others.length > 0) parts.push(`Also old: ${others.map(name).join(", ")}.`);
  if (missing.length > 0) parts.push(`Not read: ${missing.map(name).join(", ")}.`);
  if (page.newestReadAt !== null) parts.push(`Newest reading: ${stampText(page.newestReadAt)}.`);
  const title = refreshFailed ? "The last refresh failed" : page.stale ? "Some figures are old" : missing.length > 0 ? "Some figures are missing" : "Readings of an earlier day";
  return (
    <div data-freshness>
      <StatusLine title={title} action={refreshFailed ? { label: "Retry", onClick: onRetry } : undefined}>
        {parts.join(" ")}
      </StatusLine>
    </div>
  );
}

/** The band of the section, on every page of it and on the page of an address that has none. */
export function ValidatorsHeader({ href }: { href: string }) {
  // The credit stays on one line from 1281 px: the kit wraps it at 330 px.
  return SECTION ? <SectionHeader section={rebuiltGroup(SECTION)} title="Validators" photo={PERPETUALS_PHOTO} activeHref={href} className="min-[1281px]:[&_p]:max-w-none" /> : null;
}

interface ValidatorsShellProps<A extends { page: ValidatorsPageState }> {
  read: ReadState<A>;
  /** Address of the page's tab. */
  href: string;
  /** What the page is, in the sentence of a failed read: "The register". */
  subject: string;
  rows: readonly PanelRowEntry[];
  faq: readonly FaqEntry[];
  report: (data: A) => ReactNode;
  /** The service answered that its first reading is not there yet: it is asked again by itself after the delay it gives. */
  notReady: boolean;
  /** The section is switched off on the service. */
  isOff: boolean;
  /** What sits above the panels in both views (the name line of a validator). */
  lead?: ReactNode;
  /** Blocks whose absence the page says once, in `lead`: no line of their own. */
  silent?: readonly string[];
}

/**
 * The frame the pages of the Validators section share: header, freshness, the board of panels in its three views, FAQ, Report. On a
 * phone the first panel is open and every other one is folded under its summary (open in Charts and in Tables). A block the
 * back could not read is one line under the board, in the views its panel is in, never an empty box; the board gives its room
 * to the panels left.
 */
export function ValidatorsShell<A extends { page: ValidatorsPageState }>({ read, href, subject, rows, faq, report, notReady, isOff, lead, silent = [] }: ValidatorsShellProps<A>) {
  useTopOnViewSwitch();
  const view = usePanelView();
  const { data, hasError, isLoading, isStale, refetch } = read;
  const failed = data === null && hasError && !isLoading;
  const blockOf = (name: string) => (data ? ((data as unknown as Record<string, ValidatorsBlock<unknown>>)[name] ?? null) : null);
  // A history not started and words withheld are answers, not failed reads: the page is not "missing" them.
  const notRead = data === null ? [] : data.page.unavailableBlocks.filter((name) => !isQuiet(blockOf(name)));
  const fresh = data !== null && mayClaimFresh(data.page, notRead, isStale, Date.now());
  useReportReadTime(fresh ? data.page.oldestReadAt : null);

  const entries = rows.flatMap((row) => row.panels.flatMap((entry) => (entry.below ? [entry, entry.below] : [entry])));
  const titles = Object.fromEntries(entries.filter((entry) => !entry.key).map((entry) => [entry.block, entry.title]));
  const missing = (entry: PanelEntry) => data !== null && !entry.ownRead && blockOf(entry.block)?.data === null;
  const reasonOf = (entry: PanelEntry) => {
    const [code] = blockOf(entry.block)?.reasons ?? [];
    return `${reasonText(code, "The service has no reading of it")}. It is asked again by itself.`;
  };
  const drawn = (entry: PanelEntry) => (entry === entries[0] || entry.isLine ? entry.node : <PhoneFold title={entry.title} summary={entry.summary}>{entry.node}</PhoneFold>);
  const cell = (entry: PanelEntry): BoardPanel[] => {
    const column = [entry, ...(entry.below ? [entry.below] : [])].filter((one) => !missing(one));
    if (column.length === 0) return [];
    // The first panel of a column takes the height left, so a short one never leaves a hole under it.
    const node = column.length === 1 ? drawn(column[0]) : (
      <div className="flex min-w-0 flex-col gap-[var(--page-gut)] [&>*:first-child]:flex-1">
        {column.map((one) => (
          <Fragment key={keyOf(one)}>{drawn(one)}</Fragment>
        ))}
      </div>
    );
    return [{ key: keyOf(entry), kind: entry.kind, size: entry.size, node }];
  };
  const board: BoardRow[] = rows.map((row) => ({ variant: row.variant, align: row.align, panels: row.panels.flatMap(cell) }));
  const away = entries.filter((entry) => missing(entry) && !entry.key && !silent.includes(entry.block) && kindInView(entry.kind, view));
  const firstQuiet = away.find((entry) => isQuiet(blockOf(entry.block)));
  const lines = away
    // One line for the whole page: every panel built on the stored days waits for the same thing.
    .filter((entry) => entry === firstQuiet || !isQuiet(blockOf(entry.block)))
    .map((entry) =>
      entry === firstQuiet ? (
        <StatusLine key={entry.block} title="History: not started yet">{HISTORY_TEXT}</StatusLine>
      ) : (
        <StatusLine key={entry.block} title={`${entry.title}: not read`} action={{ label: "Retry", onClick: refetch }}>
          {reasonOf(entry)}
        </StatusLine>
      )
    );
  // A page that says itself why its panels are silent does not say it twice.
  const freshness = data !== null && !fresh && (silent.length === 0 || isStale) && <FreshnessLine page={data.page} missing={notRead} refreshFailed={isStale} titles={titles} onRetry={refetch} />;

  const noData = isOff ? (
    <StatusLine title="Validators: off for now">The service has switched these pages off. No figure is shown while they are off.</StatusLine>
  ) : (
    <StatusLine title={notReady ? `${subject}: no reading yet` : `${subject} could not be read`} action={{ label: "Retry", onClick: refetch }}>
      {notReady ? "The service is preparing its first reading. It is asked again by itself in a few seconds." : "The service did not answer. It is asked again by itself."}
    </StatusLine>
  );

  return (
    <>
      <ValidatorsHeader href={href} />
      <ScreenOnly>
        <PanelStack>
          {lead}
          {freshness}
          {failed ? noData : <PanelBoard rows={board} />}
          {!failed && lines}
          <Faq items={faq} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {lead}
          {freshness}
          {data ? report(data) : failed ? noData : <ReportWaiting failed={false} onRetry={refetch} />}
        </PanelStack>
      </ReportOnly>
    </>
  );
}
