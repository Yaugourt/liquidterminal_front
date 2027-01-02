"use client";

import { useCallback, type ReactNode } from "react";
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
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useSpotTokens, type Block, type SpotSupplyBasis, type SpotTokensAnswer } from "@/services/spot";
import { MissingLine } from "../../hip4/shared/MissingLine";
import { PhoneFold } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { shareText } from "../shared/labels";
import { ageShares, agesDrawable, vintages, volumeSpread } from "./charts-model";
import { SPOT_TOKENS_FAQ } from "./faq";
import { newestReadAt, shareWithoutCap } from "./model";
import { AgePanel } from "./panels/AgePanel";
import { BasisPanel } from "./panels/BasisPanel";
import { BridgedPanel } from "./panels/BridgedPanel";
import { DeployersPanel } from "./panels/DeployersPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { TokensPanel } from "./panels/TokensPanel";
import { VintagesPanel } from "./panels/VintagesPanel";
import { VolumeSpreadPanel } from "./panels/VolumeSpreadPanel";
import { SpotTokensReport } from "./report/SpotTokensReport";
import { useTokenList } from "./useTokenList";
import { BRIDGED_WAIT, bridgedReady } from "../shared/figures";

const SPOT = HL_SECTIONS.find((section) => section.id === "spot");
const LIST_ID = "spot-tokens-list";

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: SpotTokensAnswer | null) {
  const bridged = data?.bridged.data;
  const top = data?.deployers.data;
  const without = data?.basis.data ? shareWithoutCap(data.basis.data) : null;
  const waiting = !bridgedReady(bridged);
  const list = data?.tokens.data?.rows;
  const readAt = data?.tokens.readAt ?? data?.asOf ?? 0;
  const born = list ? vintages(list, readAt) : null;
  const ages = list ? ageShares(list, readAt) : null;
  const oldShare = ages && agesDrawable(ages) ? ages.classes.filter((entry) => entry.minDays >= 365).reduce((sum, entry) => sum + (entry.share ?? 0), 0) : null;
  const spread = list ? volumeSpread(list) : null;
  return {
    spread: spread ? `${formatCount(spread.traded)} of ${formatCount(spread.tokens)} base tokens traded in 24h` : "How many tokens still trade",
    vintages: born ? `${formatCount(born.traded)} of ${formatCount(born.dated)} dated tokens traded in 24h` : "Deploys by quarter",
    age: oldShare !== null ? `A year old or more: ${shareText(oldShare)} of the volume` : "Volume by the age of the token",
    bridged: waiting ? `Share: ${BRIDGED_WAIT.words}` : bridged && bridged.share !== null ? `${shareText(bridged.share)} of the spot volume` : "Who holds them",
    deployers: waiting ? `Shares: ${BRIDGED_WAIT.words}` : top && top.topShare !== null ? `Top ${formatCount(top.rows.length)}: ${shareText(top.topShare)} of the tokens` : "Who deployed the tokens",
    basis: without ? `No market cap: ${shareText(without.share)} of the volume` : "What a market cap stands on",
  };
}

/**
 * The Tokens tab of Spot. One read (`/spot/tokens`, every 60 s while mounted, the same object kept while the build does
 * not change) feeds every panel, the search, the filters and the Report, so no switch, sort, search, basis row or
 * Screen / Report toggle reads again. A block the back could not read is one line, never an empty box, and a failure of
 * the whole read is one line with a Retry. On a phone the ribbon and the list come first and the other panels are folded.
 * The rows are declared to the board, which lays them out again in Charts and Tables.
 */
function SpotTokensBody() {
  useTopOnViewSwitch();
  const view = usePanelView();
  const hook = useSpotTokens();
  const read = useReadState(hook);
  const data = read.data;
  const summary = summaries(data);
  // The page holds the choices of the list: a supply basis row filters it from another panel.
  const list = useTokenList();
  const { showBasis } = list;

  const onBasis = useCallback(
    (basis: SpotSupplyBasis) => {
      showBasis(basis);
      // After the list is drawn again: bring it in view and leave the focus on its filter.
      requestAnimationFrame(() => {
        const panel = document.getElementById(LIST_ID);
        panel?.scrollIntoView({ block: "start", inline: "nearest" });
        // On a phone the filter is in a sheet: its button takes the focus.
        panel?.querySelector<HTMLElement>('select[aria-label="Supply basis"], [data-list-tools] [aria-haspopup="dialog"]')?.focus({ preventScroll: true });
      });
    },
    [showBasis]
  );

  useReportReadTime(data ? newestReadAt(data) : null);
  const section = SPOT ? rebuiltGroup(SPOT) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const line = (name: string, block: Block<unknown> | undefined, plural = false) => <MissingLine name={name} plural={plural} block={block} onRetry={retry} />;

  const glanceLine = lineOf(data?.glance);
  const tokensLine = lineOf(data?.tokens);
  const bridgedLine = lineOf(data?.bridged);
  const deployersLine = lineOf(data?.deployers);
  const basisLine = lineOf(data?.basis);

  const glanceNode = glanceLine ? line("The glance figures", data?.glance, true) : <GlancePanel read={read} />;
  const tokensNode = tokensLine ? line("The list of tokens", data?.tokens) : <TokensPanel read={read} list={list} />;
  const bridgedNode = bridgedLine ? line("The bridged assets", data?.bridged, true) : <BridgedPanel read={read} />;
  const deployersNode = deployersLine ? line("The deployers", data?.deployers, true) : <DeployersPanel read={read} />;
  const basisNode = basisLine ? line("The supply bases", data?.basis, true) : <BasisPanel read={read} onBasis={tokensLine ? null : onBasis} />;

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
   * The charts are drawn from the list of tokens. Without it, the line of the list says it in All and in Tables; in
   * Charts, where the list is not, each chart leaves its own line.
   */
  const fromList = (chart: BoardPanel, words: string): BoardPanel[] => (!tokensLine ? [chart] : view === "charts" ? [{ ...chart, node: line(words, data?.tokens) }] : []);

  const charts: BoardPanel[] = [
    ...fromList(panel("vintages", "chart", "Deploy vintages", summary.vintages, <VintagesPanel read={read} />, false), "The deploy vintages"),
    ...fromList(panel("age", "chart", "Volume by token age", summary.age, <AgePanel read={read} />, false), "The volume by token age"),
  ];
  const spread = fromList(panel("spread", "chart", "Tokens by 24h volume", summary.spread, <VolumeSpreadPanel read={read} />, false, "wide"), "The tokens by volume");
  // The two lists stand side by side; with one of them a line, each takes the width.
  const paired = !deployersLine && !basisLine;
  const deployersPanel = panel("deployers", "table", "Deployers", summary.deployers, deployersNode, deployersLine, paired ? "medium" : "wide");
  const basisPanel = panel("basis", "table", "Supply basis", summary.basis, basisNode, basisLine, paired ? "medium" : "wide");

  const rows: BoardRow[] = [
    { panels: [{ key: "glance", kind: "figures", node: glanceNode }] },
    // Not folded on a phone: the list is what the page is opened for.
    { panels: [{ key: "tokens", kind: "table", node: <div className="min-w-0 [&_#spot-tokens-list]:scroll-mt-16">{tokensNode}</div> }] },
    { variant: charts.length > 1 ? "halves" : "full", panels: charts },
    { panels: spread },
    { panels: [panel("bridged", "table", "Bridged assets", summary.bridged, bridgedNode, bridgedLine)] },
    ...(paired ? [{ variant: "halves" as const, panels: [deployersPanel, basisPanel] }] : [{ panels: [deployersPanel] }, { panels: [basisPanel] }]),
  ];

  return (
    <>
      <SectionHeader section={section} title="Spot" photo={PERPETUALS_PHOTO} activeHref="/spot/tokens" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Spot tokens could not be read" action={{ label: "Retry", onClick: retry }}>
              The tokens did not come back. They are asked again by themselves.
            </StatusLine>
          ) : (
            <PanelBoard rows={rows} />
          )}
          <Faq items={SPOT_TOKENS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <SpotTokensReport data={data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/spot/tokens`, in the views the server read from the address. */
export function SpotTokensPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <SpotTokensBody />
    </ViewModeProvider>
  );
}
