"use client";

import type { ReactNode } from "react";
import { Faq, type FaqEntry } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelSize } from "@/components/socle/panel-board-layout";
import { kindInView, type PanelKind } from "@/components/socle/panel-view";
import { PanelStack, type PanelRowVariant } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { StatusLine } from "@/components/socle/StatusLine";
import { ReportOnly, ScreenOnly } from "@/components/socle/ViewMode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import type { VaultsBlock, VaultsPage } from "@/services/vaults";
import type { ReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { absentIn } from "./absent";
import { plural, stampText } from "./format";
import { OwnHeight } from "./OwnHeight";
import { reasonText } from "./labels";

const SECTION = HL_SECTIONS.find((section) => section.id === "vaults");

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
  /** The node is one line that carries its own title, or the figures of the page: a phone shows it as it is, without a fold around it. */
  isLine?: boolean;
  /** In Tables, beside a taller neighbour, it keeps its own height (see `OwnHeight`). */
  ownHeight?: boolean;
  /** Why it has nothing to draw although its block is read. It then leaves the board: one line says so, and its neighbour takes the row. */
  nothing?: string | null;
}
export interface PanelRowEntry {
  variant: PanelRowVariant;
  align?: "stretch" | "start";
  panels: readonly PanelEntry[];
}

const keyOf = (entry: PanelEntry) => entry.key ?? entry.block;
/** The title of a panel inside a sentence: a question loses its mark. */
const nameOf = (entry: PanelEntry) => entry.title.replace(/\?$/, "");

/** True when the top bar may say "updated": nothing stale, nothing missing, no failed refresh, and the oldest reading is of the current UTC day (the bar prints an hour without its day, so an older one would pass for today). */
export function mayClaimFresh(page: VaultsPage, refreshFailed: boolean, now: number): boolean {
  if (refreshFailed || page.stale || page.unavailableBlocks.length > 0 || page.oldestReadAt === null) return false;
  const day = (ms: number) => Math.floor(ms / 86_400_000);
  return day(page.oldestReadAt) === day(now);
}

/** What the page says of its freshness when the top bar stays silent: the oldest reading by name, the other old ones, and what is missing. */
function FreshnessLine({ page, refreshFailed, titles, onRetry }: { page: VaultsPage; refreshFailed: boolean; titles: Readonly<Record<string, string>>; onRetry: () => void }) {
  const name = (block: string) => titles[block] ?? block;
  const others = page.staleBlocks.filter((block) => block !== page.oldestBlock);
  const parts: string[] = [];
  if (page.oldestReadAt !== null && page.oldestBlock) parts.push(`Oldest: ${name(page.oldestBlock)}, read ${stampText(page.oldestReadAt)}.`);
  if (others.length > 0) parts.push(`Also old: ${others.map(name).join(", ")}.`);
  if (page.unavailableBlocks.length > 0) parts.push(`Not read: ${page.unavailableBlocks.map(name).join(", ")}.`);
  if (page.newestReadAt !== null) parts.push(`Newest reading: ${stampText(page.newestReadAt)}.`);
  const title = refreshFailed ? "The last refresh failed" : page.stale ? "Some figures are old" : page.unavailableBlocks.length > 0 ? "Some figures are missing" : "Readings of an earlier day";
  return (
    <div data-freshness>
      <StatusLine title={title} action={refreshFailed ? { label: "Retry", onClick: onRetry } : undefined}>
        {parts.join(" ")}
      </StatusLine>
    </div>
  );
}

/** The band of the section, on every page of it and on the page of a vault that has nothing to show. */
export function VaultsHeader({ href }: { href: string }) {
  // The credit stays on one line from 1281 px: the kit wraps it at 330 px.
  return SECTION ? <SectionHeader section={rebuiltGroup(SECTION)} title="Vaults" photo={PERPETUALS_PHOTO} activeHref={href} className="min-[1281px]:[&_p]:max-w-none" /> : null;
}

interface VaultsShellProps<A extends { page: VaultsPage }> {
  read: ReadState<A>;
  /** Address of the page's tab. */
  href: string;
  /** What the page is, in the sentence of a failed read: "The user vaults". */
  subject: string;
  rows: readonly PanelRowEntry[];
  faq: readonly FaqEntry[];
  report: (data: A) => ReactNode;
  /** The service answered that its first reading is not there yet: it is asked again by itself after the delay it gives. */
  notReady: boolean;
  /** What sits above the panels in both views (the name line of a vault). */
  lead?: ReactNode;
  /** Blocks whose absence the page says once, in `lead`: no line of their own. */
  silent?: readonly string[];
  /** Names for the freshness line of the blocks that have no panel of their own. */
  names?: Readonly<Record<string, string>>;
}

/**
 * The frame the pages of the Vaults section share: header, freshness, the board of panels in its three views, FAQ, Report. On a
 * phone the first panel is open and every other one is folded under its summary (open in Charts and in Tables). A block the back
 * could not read, or that holds nothing its panel can draw, is one line that says so, in the views the panel is in, never an
 * empty box; the board gives its room to the panels left.
 */
export function VaultsShell<A extends { page: VaultsPage }>({ read, href, subject, rows, faq, report, notReady, lead, silent = [], names }: VaultsShellProps<A>) {
  useTopOnViewSwitch();
  const view = usePanelView();
  const { data, hasError, isLoading, isStale, refetch } = read;
  const failed = data === null && hasError && !isLoading;
  const fresh = data !== null && mayClaimFresh(data.page, isStale, Date.now());
  useReportReadTime(fresh ? data.page.oldestReadAt : null);

  const entries = rows.flatMap((row) => row.panels);
  const titles = { ...names, ...Object.fromEntries(entries.filter((entry) => !entry.key).map((entry) => [entry.block, nameOf(entry)])) };
  const blockOf = (name: string) => (data ? ((data as unknown as Record<string, VaultsBlock<unknown>>)[name] ?? null) : null);
  const missing = (entry: PanelEntry) => data !== null && blockOf(entry.block)?.data === null;
  const reasonOf = (entry: PanelEntry) => {
    const [code] = blockOf(entry.block)?.reasons ?? [];
    return `${reasonText(code, "The service has no reading of it")}. It is asked again by itself.`;
  };
  const first = entries[0];
  const board: BoardRow[] = rows.map((row) => ({
    variant: row.variant,
    align: row.align,
    panels: row.panels
      .filter((entry) => !missing(entry) && !entry.nothing)
      .map((entry) => {
        const node = entry === first || entry.isLine ? entry.node : <PhoneFold title={entry.title} summary={entry.summary}>{entry.node}</PhoneFold>;
        return { key: keyOf(entry), kind: entry.kind, size: entry.size, node: entry.ownHeight ? <OwnHeight>{node}</OwnHeight> : node };
      }),
  }));
  const lines = entries
    .filter((entry) => missing(entry) && !entry.key && !silent.includes(entry.block) && kindInView(entry.kind, view))
    .map((entry) => (
      <StatusLine key={entry.block} title={`${nameOf(entry)}: not read`} action={{ label: "Retry", onClick: refetch }}>
        {reasonOf(entry)}
      </StatusLine>
    ));
  const nothings = entries
    .filter((entry) => !missing(entry) && entry.nothing && kindInView(entry.kind, view))
    .map((entry) => (
      <StatusLine key={keyOf(entry)} title={entry.title}>
        {`${entry.nothing}.`}
      </StatusLine>
    ));
  const absent = absentIn(entries, view, (entry) => missing(entry) || Boolean(entry.nothing));
  const quiet = absent.filter((entry) => missing(entry) && silent.includes(entry.block)).length;
  // Without one drawing left, the board would say that the page has none. Their lines take their place in it instead.
  const inBoard = absent.length > 0;
  if (inBoard) {
    board.push({
      variant: "full",
      panels: [
        {
          key: "absent",
          kind: "mixed",
          size: "wide",
          node: (
            <div data-absent className="flex min-w-0 flex-1 flex-col gap-[var(--page-gut)]">
              {quiet > 0 && <StatusLine title={`${plural(quiet, view === "charts" ? "chart" : "table")} to come`}>{`${quiet === 1 ? "It takes its" : "They take their"} place here when the first reading is in.`}</StatusLine>}
              {lines}
              {nothings}
            </div>
          ),
        },
      ],
    });
  }
  // A page that says itself why its panels are silent does not say it twice.
  const freshness = data !== null && !fresh && (silent.length === 0 || isStale) && <FreshnessLine page={data.page} refreshFailed={isStale} titles={titles} onRetry={refetch} />;

  const noData = (
    <StatusLine title={notReady ? `${subject}: no reading yet` : `${subject} could not be read`} action={{ label: "Retry", onClick: refetch }}>
      {notReady ? "The service is preparing its first reading. It is asked again by itself in a few seconds." : "The service did not answer. It is asked again by itself."}
    </StatusLine>
  );

  return (
    <>
      <VaultsHeader href={href} />
      <ScreenOnly>
        <PanelStack>
          {lead}
          {freshness}
          {failed ? noData : <PanelBoard rows={board} />}
          {!failed && !inBoard && lines}
          {!failed && !inBoard && nothings}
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
