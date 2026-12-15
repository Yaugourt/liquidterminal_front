"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useHip3Auctions, type Block, type Hip3AuctionHistorySize, type Hip3AuctionWindow, type Hip3Auctions } from "@/services/hip3";
import { ReadsProvider, useReportedRead } from "../../perpetuals/market/reads";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { WhenVisible } from "../../perpetuals/shared/checkup/WhenVisible";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useMatchedReadState, useReadState } from "../../perpetuals/shared/read";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { BlockLine } from "../shared/BlockLine";
import { pctText } from "../shared/labels";
import { HIP3_AUCTIONS_FAQ } from "./faq";
import { hypeFigure, windowWords } from "./labels";
import { historyWords, newestReadAt, tabUnavailable } from "./model";
import { ByDexPanel } from "./panels/ByDexPanel";
import { CausesPanel } from "./panels/CausesPanel";
import { ChartPanel } from "./panels/ChartPanel";
import { HistoryPanel } from "./panels/HistoryPanel";
import { RegistrationsPanel } from "./panels/RegistrationsPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { Hip3AuctionsReport } from "./report/Hip3AuctionsReport";

const HIP3 = HL_SECTIONS.find((section) => section.id === "hip3");

/** Two panels sit side by side from this width; under it each has the whole row, as the DEXs tab does. */
const PAIR_FROM = 1400;

/** The room a lazy panel holds while it waits for the screen, so the page does not jump when it mounts. */
const REGISTRATIONS_HEIGHT = 520;

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: Hip3Auctions | null, window: Hip3AuctionWindow) {
  if (!data) return null;
  const history = data.history.data;
  const byDex = data.byDex.data;
  const causes = data.causes.data;
  const stats = history && history.rows.length > 0 ? history.stats : null;
  const top = byDex?.rows[0] ?? null;
  return {
    chart: stats ? `${formatCount(stats.closed)} of the last ${formatCount(stats.closed + stats.expired)} cleared${stats.medianClearedHype !== null ? `, median ${hypeFigure(stats.medianClearedHype)} HYPE` : ""}` : "The last auctions",
    past: history ? `${formatCount(history.rows.length)} past auctions, the latest first` : "The past auctions",
    byDex: byDex && top ? `${formatCount(byDex.total)} registered, ${top.dex ?? "no DEX named"}${top.share !== null ? ` ${pctText(top.share)}` : ""}, ${windowWords(window)}` : "Registered markets by DEX",
    causes: causes ? `${formatCount(causes.failed)} failed, ${windowWords(window)}` : "Failed attempts by cause",
    registrations: "Every attempt, newest first",
  };
}

/**
 * The HIP-3 Auctions tab. One read (`/hip3/auctions`, every 60 s while mounted, a 304 when nothing changed) feeds every
 * panel and the Report, so switching view never reads again. The window (30 days, 90 days, all time) is asked of the back
 * once per pick and moves only the registrations by DEX and the failed causes; the size of the history (20 slots, more
 * only when the visitor asks) is asked once per pick too, and the previous answer stays on screen while the new one
 * loads. The registrations table is the one lazy read: it starts when its panel nears the screen. A block the back could
 * not read is one line, never a tall empty box. On a phone the ribbon comes first and every other panel is folded.
 */
function Hip3AuctionsBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const paired = useMinWidth(PAIR_FROM);
  const [window, setWindow] = useState<Hip3AuctionWindow>("all");
  const [asked, setAsked] = useState<Hip3AuctionHistorySize>(20);
  const hook = useHip3Auctions(window, asked);
  const read = useReadState(hook);
  // The two window panels show the window that was picked, never the previous one's figures under a new label.
  const windowRead = useMatchedReadState(hook, (answer) => answer.query.window === window);
  const data = read.data;
  const summary = summaries(data, window);

  // The DEXs the registrations table can filter by: every DEX the registrations by DEX have named, kept as the window changes.
  const seen = useRef<Set<string>>(new Set());
  const [dexes, setDexes] = useState<string[]>([]);
  useEffect(() => {
    const rows = data?.byDex.data?.rows ?? [];
    const before = seen.current.size;
    for (const row of rows) if (row.dex !== null) seen.current.add(row.dex);
    if (seen.current.size !== before) setDexes([...seen.current].sort());
  }, [data]);

  useReportedRead("answer", data ? newestReadAt(data) : null);
  const section = HIP3 ? rebuiltGroup(HIP3) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const unreadable = data ? tabUnavailable(data) : null;

  const ribbonLine = lineOf(data?.ribbon);
  const history = data ? historyWords(data.history) : null;
  const byDexLine = lineOf(data?.byDex);
  const causesLine = lineOf(data?.causes);

  const ribbonNode = ribbonLine ? <BlockLine name="The deploy auction figures" block={data?.ribbon} onRetry={retry} /> : <RibbonPanel read={read} />;
  const historyNodes: ReactNode = history ? (
    <StatusLine title={history.title} action={history.retry ? { label: "Retry", onClick: retry } : undefined}>
      {history.text}
    </StatusLine>
  ) : null;
  const byDexNode = byDexLine ? <BlockLine name="The registrations by DEX" block={data?.byDex} onRetry={retry} /> : <ByDexPanel read={windowRead} window={window} onWindow={setWindow} />;
  const causesNode = causesLine ? <BlockLine name="The failed attempts" block={data?.causes} onRetry={retry} /> : <CausesPanel read={windowRead} window={window} onWindow={setWindow} />;
  const registrationsNode = <RegistrationsPanel dexes={dexes} />;

  /** A phone folds a panel under its summary; a line is shown as it is. */
  const folded = (title: string, summaryText: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  /** A panel alone on its row. A line already spans the page, so it is not wrapped. */
  const alone = (node: ReactNode, isLine: boolean) => (isLine ? node : <PanelRow variant="full">{node}</PanelRow>);

  const body = (
    <>
      {alone(ribbonNode, ribbonLine)}
      {history ? (
        historyNodes
      ) : phone ? (
        <>
          {folded("Auction history", summary?.chart ?? "The last auctions", <ChartPanel read={read} />, false)}
          {folded("Past auctions", summary?.past ?? "The past auctions", <HistoryPanel read={read} asked={asked} onMore={setAsked} />, false)}
        </>
      ) : (
        <>
          {alone(<ChartPanel read={read} />, false)}
          {alone(<HistoryPanel read={read} asked={asked} onMore={setAsked} />, false)}
        </>
      )}
      {phone ? (
        <>
          {folded("Registrations by DEX", summary?.byDex ?? "Registered markets by DEX", byDexNode, byDexLine)}
          {folded("Failed attempts", summary?.causes ?? "Failed attempts by cause", causesNode, causesLine)}
          {folded("Registrations", summary?.registrations ?? "Every attempt", registrationsNode, false)}
        </>
      ) : (
        <>
          {byDexLine || causesLine || !paired ? (
            <>
              {alone(byDexNode, byDexLine)}
              {alone(causesNode, causesLine)}
            </>
          ) : (
            <PanelRow variant="halves" className="items-start">
              {byDexNode}
              {causesNode}
            </PanelRow>
          )}
          {/* Until the answer is held the panels above are short, so the place would be near the screen: it waits for them. */}
          {alone(data === null ? <div aria-hidden style={{ minHeight: REGISTRATIONS_HEIGHT }} /> : <WhenVisible height={REGISTRATIONS_HEIGHT}>{registrationsNode}</WhenVisible>, false)}
        </>
      )}
    </>
  );

  return (
    <>
      <SectionHeader section={section} title="HIP-3" photo={PERPETUALS_PHOTO} activeHref="/hip3/auctions" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="The auctions could not be read" action={{ label: "Retry", onClick: retry }}>
              The deploy auction did not come back.
            </StatusLine>
          ) : unreadable ? (
            <StatusLine title={unreadable.disabled ? "HIP-3 is switched off" : "The auctions are not read yet"} action={unreadable.disabled ? undefined : { label: "Retry", onClick: retry }}>
              {unreadable.disabled ? "The service does not read the HIP-3 section, so the deploy auction is not shown." : "The service has no copy of the auction yet. It is read again by itself."}
            </StatusLine>
          ) : (
            body
          )}
          <Faq items={HIP3_AUCTIONS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data && !unreadable ? <Hip3AuctionsReport data={data} onRetry={read.refetch} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip3/auctions`: the Auctions tab of the HIP-3 section, in a view mode the server read from the address. */
export function Hip3AuctionsPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <ReadsProvider>
        <Hip3AuctionsBody />
      </ReadsProvider>
    </ViewModeProvider>
  );
}
