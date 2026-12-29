"use client";

import type { ReactNode } from "react";
import { Faq, type FaqEntry } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack, type PanelRowVariant } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly } from "@/components/socle/ViewMode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { CONTRACT_MISMATCH, type HypeBlock, type HypePage } from "@/services/hype";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import type { ReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { stampText } from "./format";

const SECTION = HL_SECTIONS.find((section) => section.id === "hype");

export interface PanelEntry {
  /** The name of its block in the answer (and in `page.staleBlocks`). */
  block: string;
  /** Its own key, for a second panel drawn from the same block: the page names the block after the first one. */
  id?: string;
  title: string;
  /** The one line a phone shows while the panel is folded. */
  summary: string;
  node: ReactNode;
}
export interface PanelRowEntry {
  variant: PanelRowVariant;
  panels: readonly PanelEntry[];
}

/** True when the top bar may say "updated": nothing stale, nothing missing, no failed refresh, and the oldest reading is of the current UTC day (the bar prints an hour without its day, so an older one would pass for today). */
export function mayClaimFresh(page: HypePage, refreshFailed: boolean, now: number): boolean {
  if (refreshFailed || page.stale || page.unavailableBlocks.length > 0 || page.oldestReadAt === null) return false;
  const day = (ms: number) => Math.floor(ms / 86_400_000);
  return day(page.oldestReadAt) === day(now);
}

/** What the page says of its freshness when the top bar stays silent: the oldest reading by name, the other old ones, and what is missing. */
function FreshnessLine({ page, refreshFailed, titles, onRetry }: { page: HypePage; refreshFailed: boolean; titles: Readonly<Record<string, string>>; onRetry: () => void }) {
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
 * The frame the four HYPE pages share: header, freshness, rows of panels, FAQ, Report. On a phone the first panel is open
 * and every other one is folded under its summary. A block the back could not read is one line that says so, never an empty
 * box, and the panels left in its row take the width.
 */
export function HypeShell<A extends { page: HypePage }>({ read, href, subject, rows, faq, report }: HypeShellProps<A>) {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const { data, hasError, isLoading, isStale, refetch } = read;
  const failed = data === null && hasError && !isLoading;
  const fresh = data !== null && mayClaimFresh(data.page, isStale, Date.now());
  useReportReadTime(fresh ? data.page.oldestReadAt : null);
  if (!SECTION) return null;

  const entries = rows.flatMap((row) => row.panels);
  const titles = Object.fromEntries(entries.filter((entry) => entry.id === undefined).map((entry) => [entry.block, entry.title]));
  const keyOf = (entry: PanelEntry) => entry.id ?? entry.block;
  const blockOf = (name: string) => (data ? ((data as unknown as Record<string, HypeBlock<unknown>>)[name] ?? null) : null);
  const missing = (entry: PanelEntry) => data !== null && blockOf(entry.block)?.data === null;
  const line = (entry: PanelEntry) => (
    <StatusLine key={keyOf(entry)} title={`${entry.title}: not read`} action={{ label: "Retry", onClick: refetch }}>
      {blockOf(entry.block)?.reasons.includes(CONTRACT_MISMATCH) ? "The answer has a shape this page cannot read." : "The service has no reading of it. It is asked again by itself."}
    </StatusLine>
  );

  const screen = phone
    ? entries.map((entry, index) => (missing(entry) ? line(entry) : index === 0 ? <PanelRow key={keyOf(entry)}>{entry.node}</PanelRow> : <PhoneFold key={keyOf(entry)} title={entry.title} summary={entry.summary}>{entry.node}</PhoneFold>))
    : rows.flatMap((row) => {
        const kept = row.panels.filter((entry) => !missing(entry));
        const lines = row.panels.filter(missing).map(line);
        if (kept.length === 0) return lines;
        return [
          <PanelRow key={keyOf(kept[0])} variant={kept.length === row.panels.length ? row.variant : "full"} className="[&>*]:min-w-0">
            {kept.map((entry) => (
              <div key={keyOf(entry)} className="flex min-w-0 [&>section]:flex-1">
                {entry.node}
              </div>
            ))}
          </PanelRow>,
          ...lines,
        ];
      });
  const freshness = data !== null && !fresh && <FreshnessLine page={data.page} refreshFailed={isStale} titles={titles} onRetry={refetch} />;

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
            screen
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
