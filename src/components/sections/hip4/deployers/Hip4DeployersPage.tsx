"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { HIP4_REASON, useHip4Deployers, type Block, type Hip4Deployers } from "@/services/hip4";
import { pctText } from "../../hip3/shared/labels";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { HIP4_DEPLOYERS_FAQ } from "./faq";
import { plural } from "./labels";
import { MissingLine } from "./lines";
import { largestDeployer, newestReadAt, shareOf } from "./model";
import { DelegationsPanel } from "./panels/DelegationsPanel";
import { DeployersPanel } from "./panels/DeployersPanel";
import { FeeScalesPanel } from "./panels/FeeScalesPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { SharePanel } from "./panels/SharePanel";
import { Hip4DeployersReport } from "./report/Hip4DeployersReport";

const HIP4 = HL_SECTIONS.find((section) => section.id === "hip4");

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: Hip4Deployers | null) {
  const rows = data?.table.data?.rows ?? [];
  const shares = data?.shares.data ?? null;
  const largest = largestDeployer(rows, "contracts");
  const share = largest && shares ? shareOf(shares.contracts24h, largest.row.deployer) : null;
  const g = data?.glance.data ?? null;
  const fees = data?.fees.data ?? null;
  return {
    table: g ? `${plural(g.registry.entries, "deployer", "deployers")} and Protocol` : "The deployers of the registry",
    share: share !== null ? `The largest deployer: ${pctText(share)} of contracts` : "By markets, contracts and collateral",
    delegations: g?.delegatedAddresses ? `${plural(g.delegatedAddresses.distinct, "delegated address", "delegated addresses")}` : "Who may act for each deployer",
    fees: fees ? `${plural(fees.ladder.length, "scale", "scales")} written, ${formatCount(fees.notWritten.markets)} markets with none` : "As written on the open markets",
  };
}

/**
 * The HIP-4 Deployers tab. One read (`/hip4/deployers`, every 60 s while mounted, a 304 when nothing changed) feeds every
 * panel and the Report, so the switches and the Screen / Report toggle never read again. A block the back could not read is
 * one line, never an empty box, and a failure of the whole read is one line with a Retry. On a phone the ribbon comes first
 * and every other panel is folded.
 */
function DeployersBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const hook = useHip4Deployers();
  const read = useReadState(hook);
  const data = read.data;
  const summary = summaries(data);

  useReportReadTime(data ? newestReadAt(data) : null);
  const section = HIP4 ? rebuiltGroup(HIP4) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const glanceLine = lineOf(data?.glance);
  const tableLine = lineOf(data?.table);
  const shareLine = lineOf(data?.shares);
  const delegationsLine = lineOf(data?.delegations);
  const feesLine = lineOf(data?.fees);

  const glanceNode = glanceLine ? <MissingLine name="The glance figures" plural block={data?.glance} onRetry={retry} /> : <GlancePanel read={read} />;
  const tableNode = tableLine ? <MissingLine name="The deployers" plural block={data?.table} onRetry={retry} /> : <DeployersPanel read={read} />;
  const shareNode = shareLine ? <MissingLine name="The share of the section" block={data?.shares} onRetry={retry} /> : <SharePanel read={read} />;
  // A registry entry without its delegations is not a copy that is still coming: the line says what is missing.
  const delegationsNode = !delegationsLine ? (
    <DelegationsPanel read={read} />
  ) : data?.delegations.reasons.includes(HIP4_REASON.delegationsNotInCopy) ? (
    <StatusLine title="Delegations are not read for every deployer" action={{ label: "Retry", onClick: retry }}>
      The panel is shown once every entry of the registry has its addresses. They are asked again by themselves.
    </StatusLine>
  ) : (
    <MissingLine name="The delegations" plural block={data?.delegations} onRetry={retry} />
  );
  const feesNode = feesLine ? <MissingLine name="The fee scales" plural block={data?.fees} onRetry={retry} /> : <FeeScalesPanel read={read} />;

  // Two short lists of the same deployers: side by side from 1280 px, unless one is a line or the phone folds them.
  const paired = !phone && !shareLine && !feesLine;

  /** A phone folds a panel under its summary; a line is shown as it is. */
  const panel = (title: string, summaryText: string, node: ReactNode, isLine: boolean) => {
    if (isLine) return node;
    if (!phone) return <PanelRow variant="full">{node}</PanelRow>;
    return (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  };

  return (
    <>
      <SectionHeader section={section} title="HIP-4" photo={PERPETUALS_PHOTO} activeHref="/hip4/deployers" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="The HIP-4 deployers could not be read" action={{ label: "Retry", onClick: retry }}>
              The figures did not come back. They are asked again by themselves.
            </StatusLine>
          ) : (
            <>
              {glanceLine ? glanceNode : <PanelRow variant="full">{glanceNode}</PanelRow>}
              {panel("All deployers", summary.table, tableNode, tableLine)}
              {paired ? (
                <PanelRow variant="halves" className="min-[901px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] max-[1279px]:grid-cols-1">
                  {shareNode}
                  {feesNode}
                </PanelRow>
              ) : (
                <>
                  {panel("Share of the section", summary.share, shareNode, shareLine)}
                  {panel("Fee scales", summary.fees, feesNode, feesLine)}
                </>
              )}
              {panel("Delegations", summary.delegations, delegationsNode, delegationsLine)}
            </>
          )}
          <Faq items={HIP4_DEPLOYERS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <Hip4DeployersReport data={data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip4/deployers`: the Deployers tab of the HIP-4 section, in a view mode the server read from the address. */
export function Hip4DeployersPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <DeployersBody />
    </ViewModeProvider>
  );
}
