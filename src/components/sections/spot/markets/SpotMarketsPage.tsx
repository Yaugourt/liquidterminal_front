"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import { usePanelView } from "@/components/socle/PanelView";
import type { PanelKind, PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useSpotMarkets, type Block, type SpotMarkets } from "@/services/spot";
import { MissingLine } from "../../hip4/shared/MissingLine";
import { PhoneFold } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { pairText } from "../shared/labels";
import { SPOT_REASON_TEXT } from "../shared/reasons";
import { breadthFacts } from "./breadth";
import { bookSides, MOVE_BRACKETS, movesByVolume } from "./charts-model";
import { spotMarketsFaq } from "./faq";
import { dayTotal, daysDrawable, newestReadAt } from "./model";
import { BooksPanel } from "./panels/BooksPanel";
import { BracketsPanel } from "./panels/BracketsPanel";
import { BreadthPanel } from "./panels/BreadthPanel";
import { DaysPanel } from "./panels/DaysPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { MovesPanel } from "./panels/MovesPanel";
import { PairsPanel } from "./panels/PairsPanel";
import { SidesPanel } from "./panels/SidesPanel";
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
  const moves = data?.pairs.data ? movesByVolume(data.pairs.data.rows, data.brackets.data?.rows ?? MOVE_BRACKETS) : null;
  const sides = data?.books.data ? bookSides(data.books.data) : null;
  return {
    moves: moves ? `${formatCount(moves.up)} rose, ${formatCount(moves.down)} fell over 24 hours` : "Change over 24 hours, by volume",
    sides: sides ? `${formatCount(sides.dearerBuy)} of ${formatCount(sides.both)} books are dearer to buy` : "What each side of an order costs",
    days: last ? `Last full day ${formatUsdFigure(dayTotal(last))}` : "Volume per UTC day",
    breadth: breadth && broad ? `${breadth.pairsRead < breadth.pairsTotal ? "At least " : ""}${formatCount(broad.pairsAbove)} pairs at ${formatUsdAxis(breadth.minVolumeUsd)} or more on ${formatUtcDay(broad.at)}` : "Pairs traded per day",
    brackets: typeof half === "number" ? `${formatCount(half)} ${half === 1 ? "pair makes" : "pairs make"} half of the volume` : "Where the volume sits",
    books: tightest ? `Tightest: ${pairText(tightest)}` : "Spread, depth and cost",
    pairs: pairs === undefined ? "Every spot pair" : `${formatCount(pairs)} pairs listed`,
  };
}

/**
 * The Markets tab of Spot. One read (`/spot/markets`, every 60 s while mounted, a 304 when nothing changed) feeds every
 * panel, the filters and the Report, so no switch, sort, search or Screen / Report toggle reads again. A block the back
 * could not read is one line, never an empty box, and a failure of the whole read is one line with a Retry. On a phone the
 * ribbon comes first and every other panel is folded. The rows are declared to the board, which lays them out again in
 * Charts and Tables. The body is inside the provider, so it can ask which of the views is on.
 */
function SpotMarketsBody() {
  useTopOnViewSwitch();
  const view = usePanelView();
  const hook = useSpotMarkets();
  const read = useReadState(hook);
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
  const pairsNode = pairsLine ? line("The list of pairs", data?.pairs) : <PairsPanel read={read} />;

  /** A panel of the board: folded on a phone under its summary, a line as it is. */
  const panel = (key: string, kind: PanelKind, title: string, summaryText: string, node: ReactNode, isLine: boolean, size?: BoardPanel["size"]): BoardPanel => ({
    key,
    kind,
    size,
    node: isLine ? (
      node
    ) : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    ),
  });
  /**
   * A chart drawn from a block another panel shows. Without the block, that panel's line says it in All and in Tables;
   * in Charts, where that panel is not, the chart leaves its own line.
   */
  const fromBlock = (chart: BoardPanel, isLine: boolean, words: string, block: Block<unknown> | undefined): BoardPanel[] =>
    !isLine ? [chart] : view === "charts" ? [{ ...chart, node: line(words, block) }] : [];

  const daysPanel = panel("days", "chart", "Volume by pair", summary.days, daysNode, daysLine);
  const bracketsPanel = panel("brackets", "table", "Pairs by volume", summary.brackets, bracketsNode, bracketsLine, "medium");
  const drawn: BoardPanel[] = [
    ...fromBlock(panel("moves", "chart", "Moves by volume", summary.moves, <MovesPanel read={read} />, false), pairsLine, "The moves by volume", data?.pairs),
    ...fromBlock(panel("sides", "chart", "Buy and sell cost", summary.sides, <SidesPanel read={read} />, false), booksLine, "The buy and sell cost", data?.books),
  ];

  const rows: BoardRow[] = [
    { panels: [{ key: "glance", kind: "figures", node: glanceNode }] },
    ...(daysLine || bracketsLine ? [{ panels: [daysPanel] }, { panels: [bracketsPanel] }] : [{ variant: "main-side" as const, panels: [daysPanel, bracketsPanel] }]),
    { panels: breadthSent ? [panel("breadth", "chart", "Breadth by day", summary.breadth, breadthNode, breadthLine, "wide")] : [] },
    { panels: [panel("books", "table", "Book cost", summary.books, booksNode, booksLine)] },
    { variant: drawn.length > 1 ? "halves" : "full", panels: drawn },
    { panels: [panel("pairs", "table", "All pairs", summary.pairs, pairsNode, pairsLine)] },
  ];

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
            <PanelBoard rows={rows} />
          )}
          <Faq items={spotMarketsFaq(data?.breadth !== undefined)} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <SpotMarketsReport data={data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/spot/markets`, in the views the server read from the address. */
export function SpotMarketsPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <SpotMarketsBody />
    </ViewModeProvider>
  );
}
