"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelKind, PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useSpotOverview, type Block, type SpotOverview } from "@/services/spot";
import { MissingLine } from "../../hip4/shared/MissingLine";
import { PhoneFold } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { hypeAmount, pairText, shareText } from "../shared/labels";
import { SPOT_REASON_TEXT } from "../shared/reasons";
import { SPOT_FAQ } from "./faq";
import { auctionPrice } from "../shared/auction";
import { bridgedState, dayTotal, daysDrawable, newestReadAt } from "./model";
import { shareDays, shareFacts, weekdayVolumes } from "./charts-model";
import { AuctionPanel } from "./panels/AuctionPanel";
import { BridgedPanel } from "./panels/BridgedPanel";
import { DaysPanel } from "./panels/DaysPanel";
import { DeploysPanel } from "./panels/DeploysPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { HypeSharePanel } from "./panels/HypeSharePanel";
import { MoversPanel } from "./panels/MoversPanel";
import { QuotesPanel } from "./panels/QuotesPanel";
import { TokensPanel } from "./panels/TokensPanel";
import { WeekdayPanel } from "./panels/WeekdayPanel";
import { SpotReport } from "./report/SpotReport";
import { BRIDGED_WAIT, bridgedReady } from "../shared/figures";

const SPOT = HL_SECTIONS.find((section) => section.id === "spot");

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: SpotOverview | null) {
  const last = data?.days.data?.points.at(-1);
  const mover = data?.movers.data?.floors[0]?.gainers[0];
  const token = data?.tokens.data?.rows[0];
  const quote = data?.quotes.data?.rows[0];
  const bridged = data?.bridged.data;
  const deploy = data?.deploys.data?.rows[0];
  const auction = data?.auction.data;
  const price = auction ? auctionPrice(auction) : null;
  const days = data?.days.data ?? null;
  const share = days ? shareFacts(shareDays(days.points)).last : null;
  const weekend = days ? weekdayVolumes(days).weekend : null;
  return {
    share: share ? `${shareText(share.share)} of volume on the last full day` : "HYPE/USDC in each day's volume",
    weekday: weekend !== null ? `Median weekend day ${formatUsdFigure(weekend)}` : "One dot per day, by weekday",
    days: last ? `Last full day ${formatUsdFigure(dayTotal(last))}` : "Volume per UTC day",
    movers: mover ? `${pairText(mover)} rose most` : "Largest rises and falls",
    tokens: token && token.share !== null ? `${token.token.name} ${shareText(token.share)} of volume` : "The most traded tokens",
    quotes: quote && quote.share !== null ? `${quote.token.name} ${shareText(quote.share)} of volume` : "What the pairs are quoted in",
    bridged: bridged && bridged.share !== null && bridgedState(bridged) !== "unread" ? `${bridgedState(bridged) === "floor" ? "At least " : ""}${shareText(bridged.share)} of volume` : bridged && !bridgedReady(bridged) ? `Share: ${BRIDGED_WAIT.words}` : "The bridged tokens",
    deploys: deploy ? `Newest: ${deploy.token.name}, ${formatCount(data?.deploys.data?.rows.length ?? 0)} listed` : "The newest tokens",
    auction: price && price.value !== null ? `${price.label} ${hypeAmount(price.value)} HYPE` : "The current slot",
  };
}

/**
 * The column beside the volume by token: two panels, the second takes what is left, so the row ends on one line. Two
 * rows of the board could not say it, so it is one panel of it, both parts tables.
 */
function SideColumn({ quotes, bridged }: { quotes: ReactNode; bridged: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-[var(--page-gut)] [&>*:last-child]:flex-1">
      {quotes}
      {bridged}
    </div>
  );
}

/**
 * The Spot Overview. One read (`/spot/overview`, every 60 s while mounted, a 304 when nothing changed) feeds every panel
 * and the Report, so the switches and the Screen / Report toggle never read again. A block the back could not read is one
 * line, never an empty box, and a failure of the whole read is one line with a Retry. On a phone the ribbon comes first
 * and every other panel is folded. The rows are declared to the board, which lays them out again in Charts and Tables.
 */
function SpotBody() {
  useTopOnViewSwitch();
  const hook = useSpotOverview();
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
  // The ribbon holds two blocks: it is a line only when both are unreadable.
  const glanceLine = lineOf(data?.glance) && lineOf(data?.fees);
  // The volume by day without a single day yet is one line too: the first fill takes a while after a start of the service.
  const days = data?.days.data ?? null;
  const daysCold = days !== null && !daysDrawable(days);
  const daysLine = lineOf(data?.days) || daysCold;
  const moversLine = lineOf(data?.movers);
  const tokensLine = lineOf(data?.tokens);
  const quotesLine = lineOf(data?.quotes);
  const bridgedLine = lineOf(data?.bridged);
  const deploysLine = lineOf(data?.deploys);
  const auctionLine = lineOf(data?.auction);

  const glanceNode = glanceLine ? line("The glance figures", data?.glance, true) : <GlancePanel read={read} />;
  const daysNode = daysCold ? (
    <StatusLine title="Volume by day is not read yet">
      {`${formatCount(days.pairsRead)} of ${formatCount(days.pairsTotal)} pairs have their daily candles. It is read again by itself.`}
    </StatusLine>
  ) : daysLine ? (
    data?.days.reasons.includes("SPOT_DAYS_OFF") ? (
      <StatusLine title="Volume by day is not read">{SPOT_REASON_TEXT.SPOT_DAYS_OFF}</StatusLine>
    ) : (
      line("Volume by day", data?.days)
    )
  ) : (
    <DaysPanel read={read} />
  );
  const moversNode = moversLine ? line("The movers", data?.movers, true) : <MoversPanel read={read} />;
  const tokensNode = tokensLine ? line("The volume by token", data?.tokens) : <TokensPanel read={read} />;
  const quotesNode = quotesLine ? line("The quote assets", data?.quotes, true) : <QuotesPanel read={read} />;
  const bridgedNode = bridgedLine ? line("The bridged assets", data?.bridged, true) : <BridgedPanel read={read} />;
  const deploysNode = deploysLine ? line("The latest deploys", data?.deploys, true) : <DeploysPanel read={read} />;
  const auctionNode = auctionLine ? line("The deploy auction", data?.auction) : <AuctionPanel read={read} />;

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
  /** Two panels side by side, or each on its own row when one of them is a line. */
  const beside = (left: BoardPanel, right: BoardPanel, isLine: boolean, variant: "main-side" | "halves" = "main-side"): BoardRow[] =>
    isLine ? [{ panels: [left] }, { panels: [right] }] : [{ variant, panels: [left, right] }];

  const daysPanel = panel("days", "chart", "Volume by day", summary.days, daysNode, daysLine);
  const moversPanel = panel("movers", "table", "Movers", summary.movers, moversNode, moversLine, "medium");
  const tokensPanel = panel("tokens", "table", "Volume by token", summary.tokens, tokensNode, tokensLine);
  const quotesPanel = panel("quotes", "table", "Quote assets", summary.quotes, quotesNode, quotesLine, "medium");
  // Facts in lines under two figures: a table among the views, as the quote assets it sits under.
  const bridgedPanel = panel("bridged", "table", "Bridged assets", summary.bridged, bridgedNode, bridgedLine);
  const sideLine = tokensLine || quotesLine || bridgedLine;

  const rows: BoardRow[] = [
    { panels: [{ key: "glance", kind: "figures", node: glanceNode }] },
    ...beside(daysPanel, moversPanel, daysLine || moversLine),
    // Both are drawn from the days: without them the line of the volume by day says it once.
    {
      variant: "halves",
      panels: daysLine
        ? []
        : [panel("share", "chart", "HYPE/USDC share", summary.share, <HypeSharePanel read={read} />, false), panel("weekday", "chart", "Volume by weekday", summary.weekday, <WeekdayPanel read={read} />, false)],
    },
    ...(sideLine
      ? [{ panels: [tokensPanel] }, { panels: [quotesPanel] }, { panels: [bridgedPanel] }]
      : [
          {
            variant: "main-side" as const,
            panels: [tokensPanel, { key: "side", kind: "table" as const, size: "medium" as const, node: <SideColumn quotes={quotesPanel.node} bridged={bridgedPanel.node} /> }],
          },
        ]),
    ...beside(panel("deploys", "table", "Latest deploys", summary.deploys, deploysNode, deploysLine), panel("auction", "chart", "Deploy auction", summary.auction, auctionNode, auctionLine), deploysLine || auctionLine),
  ];

  return (
    <>
      <SectionHeader section={section} title="Spot" photo={PERPETUALS_PHOTO} activeHref="/spot" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Spot could not be read" action={{ label: "Retry", onClick: retry }}>
              The overview did not come back. It is asked again by itself.
            </StatusLine>
          ) : (
            <PanelBoard rows={rows} />
          )}
          <Faq items={SPOT_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <SpotReport data={data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/spot`: the Overview tab of the Spot section, in the views the server read from the address. */
export function SpotOverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <SpotBody />
    </ViewModeProvider>
  );
}
