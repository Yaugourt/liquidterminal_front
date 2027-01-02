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
import { ReportOnly, ScreenOnly } from "@/components/socle/ViewMode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { CONTRACT_MISMATCH, type HypeBlock, type HypePage } from "@/services/hype";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import type { ReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { stampText } from "./format";
import { freshnessReading, mayClaimFresh, type FreshnessReading } from "./freshness";
import { OwnHeight } from "./Twin";

const SECTION = HL_SECTIONS.find((section) => section.id === "hype");

export interface PanelEntry {
  /** The name of its block in the answer (and in `page.staleBlocks`). */
  block: string;
  /** Its own key, for a second panel drawn from the same block: the page names the block after the first one. */
  id?: string;
  title: string;
  /** What it is in the three views: see `BoardPanel`. */
  kind: PanelKind;
  size?: PanelSize;
  /** The one line a phone shows while the panel is folded. */
  summary: string;
  node: ReactNode;
  /** In Tables, beside a taller neighbour, it keeps its own height (see `OwnHeight`). */
  ownHeight?: boolean;
}
export interface PanelRowEntry {
  variant: PanelRowVariant;
  align?: "stretch" | "start";
  panels: readonly PanelEntry[];
}

const keyOf = (entry: PanelEntry) => entry.id ?? entry.block;
/** The title of a panel inside a sentence: a question loses its mark. */
const nameOf = (entry: PanelEntry) => entry.title.replace(/\?$/, "");

/** What the page says of its freshness when the top bar stays silent: the oldest reading by name, the other old ones, and what is missing. */
function FreshnessLine({ page, oldest, refreshFailed, titles, onRetry }: { page: HypePage; oldest: FreshnessReading; refreshFailed: boolean; titles: Readonly<Record<string, string>>; onRetry: () => void }) {
  const name = (block: string) => titles[block] ?? block;
  const others = page.staleBlocks.filter((block) => block !== oldest.block);
  const parts: string[] = [];
  if (oldest.at !== null && oldest.block) parts.push(`Oldest: ${name(oldest.block)}, read ${stampText(oldest.at)}.`);
  if (others.length > 0) parts.push(`Also old: ${others.map(name).join(", ")}.`);
  if (page.unavailableBlocks.length > 0) parts.push(`Missing: ${page.unavailableBlocks.map(name).join(", ")}.`);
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

/** Why a block has nothing: two words after its name, then one sentence. */
function missingText(reasons: readonly string[]): { what: string; why: string } {
  if (reasons.includes(CONTRACT_MISMATCH)) return { what: "not read", why: "The answer has a shape this page cannot read." };
  if (reasons.includes("HYPE_LAUNCH_NO_DATA")) return { what: "not read", why: "Not collected yet: the wallets are checked once a day." };
  // Both sides were read, and no day has the two whole.
  if (reasons.includes("HYPE_INCOME_ORIGIN_NOT_READ")) return { what: "no day to compare", why: "At least one origin of the income was not read, so no day has its whole income." };
  if (reasons.includes("HYPE_INCOME_DAYS_INCOMPLETE")) return { what: "no day to compare", why: "No day the fund was read has its whole income." };
  if (reasons.includes("HYPE_FUND_DAYS_MISSING")) return { what: "no day to compare", why: "No day of the income shown was read for the fund." };
  return { what: "not read", why: "The service has no reading of it. It is asked again by itself." };
}

interface HypeShellProps<A extends { page: HypePage }> {
  read: ReadState<A>;
  /** Address of the page's tab. */
  href: string;
  /** What the page is, in the sentence of a failed read: "The HYPE supply". */
  subject: string;
  rows: readonly PanelRowEntry[];
  faq: readonly FaqEntry[];
  report: (data: A) => ReactNode;
}

/**
 * The frame the four HYPE pages share: header, freshness, the board of panels in its three views, FAQ, Report. On a phone the
 * first panel is open and every other one is folded under its summary (open in Charts and in Tables). A block the back could
 * not read is one line that says so, in the views its panel is in, never an empty box; the board gives its room to the panels
 * left.
 */
export function HypeShell<A extends { page: HypePage }>({ read, href, subject, rows, faq, report }: HypeShellProps<A>) {
  useTopOnViewSwitch();
  const view = usePanelView();
  const { data, hasError, isLoading, isStale, refetch } = read;
  const failed = data === null && hasError && !isLoading;
  const fresh = data !== null && mayClaimFresh(data, isStale, Date.now());
  const oldest = data ? freshnessReading(data) : null;
  useReportReadTime(fresh ? (oldest?.at ?? null) : null);
  if (!SECTION) return null;

  const entries = rows.flatMap((row) => row.panels);
  const titles = Object.fromEntries(entries.filter((entry) => entry.id === undefined).map((entry) => [entry.block, nameOf(entry)]));
  const blockOf = (name: string) => (data ? ((data as unknown as Record<string, HypeBlock<unknown>>)[name] ?? null) : null);
  const missing = (entry: PanelEntry) => data !== null && blockOf(entry.block)?.data === null;
  const first = entries[0];
  const board: BoardRow[] = rows.map((row) => ({
    variant: row.variant,
    align: row.align,
    panels: row.panels
      .filter((entry) => !missing(entry))
      .map((entry) => {
        const node = entry === first ? entry.node : <PhoneFold title={entry.title} summary={entry.summary}>{entry.node}</PhoneFold>;
        return { key: keyOf(entry), kind: entry.kind, size: entry.size, node: entry.ownHeight ? <OwnHeight>{node}</OwnHeight> : node };
      }),
  }));
  // Two panels of one missing block are one line: the block is what is missing.
  const said = new Set<string>();
  const lines = entries
    .filter((entry) => missing(entry) && kindInView(entry.kind, view) && !said.has(entry.block) && said.add(entry.block))
    .map((entry) => {
      const { what, why } = missingText(blockOf(entry.block)?.reasons ?? []);
      return (
        <StatusLine key={keyOf(entry)} title={`${nameOf(entry)}: ${what}`} action={{ label: "Retry", onClick: refetch }}>
          {why}
        </StatusLine>
      );
    });
  const freshness = data !== null && oldest !== null && !fresh && <FreshnessLine page={data.page} oldest={oldest} refreshFailed={isStale} titles={titles} onRetry={refetch} />;

  return (
    <>
      {/* The credit stays on one line from 1281 px: the kit wraps it at 330 px. */}
      <SectionHeader section={rebuiltGroup(SECTION)} title="HYPE" photo={PERPETUALS_PHOTO} activeHref={href} className="min-[1281px]:[&_p]:max-w-none" />
      <ScreenOnly>
        <PanelStack>
          {freshness}
          {failed ? (
            <StatusLine title={`${subject} could not be read`} action={{ label: "Retry", onClick: refetch }}>
              The service did not answer. It is asked again by itself.
            </StatusLine>
          ) : (
            <>
              <PanelBoard rows={board} />
              {lines}
            </>
          )}
          <Faq items={faq} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {freshness}
          {data ? report(data) : <ReportWaiting failed={failed} onRetry={refetch} />}
        </PanelStack>
      </ReportOnly>
    </>
  );
}
