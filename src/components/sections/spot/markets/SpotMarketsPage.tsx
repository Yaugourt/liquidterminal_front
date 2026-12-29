"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useSpotMarkets, type Block, type SpotMarkets } from "@/services/spot";
import { SPOT_BOOK_HOURS_REASON, useSpotBookHours } from "@/services/spot/book-hours";
import { MissingLine } from "../../hip4/shared/MissingLine";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { pairText } from "../shared/labels";
import { SPOT_REASON_TEXT } from "../shared/reasons";
import { breadthFacts } from "./breadth";
import { spotMarketsFaq } from "./faq";
import { hoursSummary } from "./hours-model";
import { dayTotal, daysDrawable, newestReadAt } from "./model";
import { BooksPanel } from "./panels/BooksPanel";
import { BracketsPanel } from "./panels/BracketsPanel";
import { BreadthPanel } from "./panels/BreadthPanel";
import { DaysPanel } from "./panels/DaysPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { HoursPanel } from "./panels/HoursPanel";
import { PairsPanel } from "./panels/PairsPanel";
import { SpotMarketsReport } from "./report/SpotMarketsReport";

const SPOT = HL_SECTIONS.find((section) => section.id === "spot");

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: SpotMarkets | null) {
  const last = data?.days.data?.points.at(-1);
  const breadth = data?.breadth?.data;
  const broad = breadth ? breadthFacts(breadth).last : null;
  const half = data?.brackets.data?.halfPairs;
  const tightest = data?.books.data?.summary.tightest;
  const pairs = data?.pairs.data?.rows.length;
  return {
    days: last ? `Last full day ${formatUsdFigure(dayTotal(last))}` : "Volume per UTC day",
    breadth: breadth && broad ? `${breadth.pairsRead < breadth.pairsTotal ? "At least " : ""}${formatCount(broad.pairsAbove)} pairs at ${formatUsdAxis(breadth.minVolumeUsd)} or more on ${formatUtcDay(broad.at)}` : "Pairs traded per day",
    brackets: typeof half === "number" ? `${formatCount(half)} ${half === 1 ? "pair makes" : "pairs make"} half of the volume` : "Where the volume sits",
    books: tightest ? `Tightest: ${pairText(tightest)}` : "Spread, depth and cost",
    pairs: pairs === undefined ? "Every spot pair" : `${formatCount(pairs)} pairs listed`,
  };
}

/**
 * The Markets tab of Spot. One read (`/spot/markets`, every 60 s while mounted, a 304 when nothing changed) feeds every
 * panel, the filters and the Report, so no switch, sort, search or Screen / Report toggle reads again. The cost by hour of
 * the day has its own read, every 10 minutes, and is not drawn with a back that has no such route. A block the back
 * could not read is one line, never an empty box, and a failure of the whole read is one line with a Retry. On a phone the
 * ribbon comes first and every other panel is folded.
 */
function SpotMarketsBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const hook = useSpotMarkets();
  const read = useReadState(hook);
  const hoursRead = useReadState(useSpotBookHours());
  const hoursBlock = hoursRead.data?.block;
  const hasHours = hoursBlock !== null;
  const data = read.data;
  const summary = summaries(data);

  useReportReadTime(data ? newestReadAt(data) : null);
  const section = SPOT ? rebuiltGroup(SPOT) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;

  const line = (name: string, block: Block<unknown> | undefined, plural = false) => <MissingLine name={name} plural={plural} block={block} onRetry={retry} />;
  /** A part switched off says so: asking again would not bring it. */
  const offOr = (title: string, block: Block<unknown> | undefined, code: string, otherwise: ReactNode) =>
    block?.reasons.includes(code) ? <StatusLine title={title}>{SPOT_REASON_TEXT[code]}</StatusLine> : otherwise;

  // The ribbon holds two blocks: it is a line only when both are unreadable.
  const glanceLine = lineOf(data?.glance) && lineOf(data?.books);
  // The volume by day without a single day yet is one line too: the first fill takes a while after a start of the service.
  const days = data?.days.data ?? null;
  const daysCold = days !== null && !daysDrawable(days);
  const daysLine = lineOf(data?.days) || daysCold;
  // An older back does not send the breadth: the page is then as it was.
  const breadthSent = data === null || data.breadth !== undefined;
  const breadthLine = lineOf(data?.breadth);
  const bracketsLine = lineOf(data?.brackets);
  const booksLine = lineOf(data?.books);
  const pairsLine = lineOf(data?.pairs);

  const glanceNode = glanceLine ? line("The glance figures", data?.glance, true) : <GlancePanel read={read} />;
  const daysNode = daysCold ? (
    <StatusLine title="Volume by pair is not read yet">{`${formatCount(days.pairsRead)} of ${formatCount(days.pairsTotal)} pairs have their daily candles. It is read again by itself.`}</StatusLine>
  ) : daysLine ? (
    offOr("Volume by pair is not read", data?.days, "SPOT_DAYS_OFF", line("Volume by pair", data?.days))
  ) : (
    <DaysPanel read={read} />
  );
  const breadthNode = breadthLine ? offOr("Breadth by day is not read", data?.breadth, "SPOT_DAYS_OFF", line("Breadth by day", data?.breadth)) : <BreadthPanel read={read} />;
  const bracketsNode = bracketsLine ? line("The pairs by volume", data?.brackets, true) : <BracketsPanel read={read} />;
  const booksNode = booksLine ? offOr("Book cost is not read", data?.books, "SPOT_BOOKS_OFF", line("Book cost", data?.books)) : <BooksPanel read={read} />;
  const hoursNode = <HoursPanel read={hoursRead} />;
  const hoursText = hoursSummary(hoursBlock?.data ?? null, hoursBlock?.reasons[0] === SPOT_BOOK_HOURS_REASON.OFF);
  const pairsNode = pairsLine ? line("The list of pairs", data?.pairs) : <PairsPanel read={read} />;

  /** A phone folds a panel under its summary; a line is shown as it is. */
  const folded = (title: string, summaryText: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  /** A panel alone on its row. A line already spans the page, so it is not wrapped. */
  const alone = (node: ReactNode, isLine: boolean) => (isLine ? node : <PanelRow variant="full">{node}</PanelRow>);

  return (
    <>
      <SectionHeader section={section} title="Spot" photo={PERPETUALS_PHOTO} activeHref="/spot/markets" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Spot markets could not be read" action={{ label: "Retry", onClick: retry }}>
              The pairs did not come back. They are asked again by themselves.
            </StatusLine>
          ) : (
            <>
              {alone(glanceNode, glanceLine)}
              {phone ? (
                <>
                  {folded("Volume by pair", summary.days, daysNode, daysLine)}
                  {breadthSent && folded("Breadth by day", summary.breadth, breadthNode, breadthLine)}
                  {folded("Pairs by volume", summary.brackets, bracketsNode, bracketsLine)}
                  {folded("Book cost", summary.books, booksNode, booksLine)}
                  {hasHours && folded("Cheapest hour to trade", hoursText, hoursNode, false)}
                  {folded("All pairs", summary.pairs, pairsNode, pairsLine)}
                </>
              ) : (
                <>
                  {daysLine || bracketsLine ? (
                    <>
                      {alone(daysNode, daysLine)}
                      {alone(bracketsNode, bracketsLine)}
                    </>
                  ) : (
                    <PanelRow variant="main-side">
                      {daysNode}
                      {bracketsNode}
                    </PanelRow>
                  )}
                  {breadthSent && alone(breadthNode, breadthLine)}
                  {alone(booksNode, booksLine)}
                  {hasHours && alone(hoursNode, false)}
                  {alone(pairsNode, pairsLine)}
                </>
              )}
            </>
          )}
          <Faq items={spotMarketsFaq({ breadth: data?.breadth !== undefined, hours: hoursBlock?.data?.pairs.some((pair) => pair.hours.length > 0) ?? false })} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <SpotMarketsReport data={data} hours={hoursBlock ?? null} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/spot/markets`, in a view mode the server read from the address. */
export function SpotMarketsPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <SpotMarketsBody />
    </ViewModeProvider>
  );
}
