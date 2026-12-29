"use client";

import { useCallback, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useSpotTokens, type Block, type SpotSupplyBasis, type SpotTokensAnswer } from "@/services/spot";
import { MissingLine } from "../../hip4/shared/MissingLine";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { shareText } from "../shared/labels";
import { SPOT_TOKENS_FAQ } from "./faq";
import { newestReadAt, shareWithoutCap } from "./model";
import { BasisPanel } from "./panels/BasisPanel";
import { BridgedPanel } from "./panels/BridgedPanel";
import { DeployersPanel } from "./panels/DeployersPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { TokensPanel } from "./panels/TokensPanel";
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
  return {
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
 */
function SpotTokensBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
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
      <SectionHeader section={section} title="Spot" photo={PERPETUALS_PHOTO} activeHref="/spot/tokens" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Spot tokens could not be read" action={{ label: "Retry", onClick: retry }}>
              The tokens did not come back. They are asked again by themselves.
            </StatusLine>
          ) : (
            <>
              {alone(glanceNode, glanceLine)}
              <div className="[&_#spot-tokens-list]:scroll-mt-16">{alone(tokensNode, tokensLine)}</div>
              {phone ? (
                <>
                  {folded("Bridged assets", summary.bridged, bridgedNode, bridgedLine)}
                  {folded("Deployers", summary.deployers, deployersNode, deployersLine)}
                  {folded("Supply basis", summary.basis, basisNode, basisLine)}
                </>
              ) : (
                <>
                  {alone(bridgedNode, bridgedLine)}
                  {deployersLine || basisLine ? (
                    <>
                      {alone(deployersNode, deployersLine)}
                      {alone(basisNode, basisLine)}
                    </>
                  ) : (
                    <PanelRow variant="halves">
                      {deployersNode}
                      {basisNode}
                    </PanelRow>
                  )}
                </>
              )}
            </>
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

/** The page of `/spot/tokens`, in a view mode the server read from the address. */
export function SpotTokensPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <SpotTokensBody />
    </ViewModeProvider>
  );
}
