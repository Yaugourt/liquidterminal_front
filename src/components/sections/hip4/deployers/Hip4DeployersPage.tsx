"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import { usePanelView } from "@/components/socle/PanelView";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { HIP4_REASON, useHip4Deployers, type Block, type Hip4Deployers } from "@/services/hip4";
import { pctText } from "../../hip3/shared/labels";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { listedByDeployer } from "./charts-model";
import { HIP4_DEPLOYERS_FAQ } from "./faq";
import { plural } from "./labels";
import { deployerLabel } from "../shared/DeployerName";
import { MissingLine } from "../shared/MissingLine";
import { largestDeployer, newestReadAt, shareOf } from "./model";
import { DelegationsPanel } from "./panels/DelegationsPanel";
import { DeployersPanel } from "./panels/DeployersPanel";
import { FeeScalesPanel } from "./panels/FeeScalesPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { ListedPanel } from "./panels/ListedPanel";
import { LockedPanel } from "./panels/LockedPanel";
import { SharePanel } from "./panels/SharePanel";
import { TradedPanel } from "./panels/TradedPanel";
import { Hip4DeployersReport } from "./report/Hip4DeployersReport";

const HIP4 = HL_SECTIONS.find((section) => section.id === "hip4");

/** Share of the section and Fee scales sit side by side from this width. */
const PAIR_FROM = 1280;

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: Hip4Deployers | null) {
  const rows = data?.table.data?.rows ?? [];
  const shares = data?.shares.data ?? null;
  const largest = largestDeployer(rows, "contracts");
  const share = largest && shares ? shareOf(shares.contracts24h, largest.row.deployer) : null;
  const g = data?.glance.data ?? null;
  const fees = data?.fees.data ?? null;
  const listed = data?.shares.data ? listedByDeployer(data.shares.data) : null;
  const lead = listed?.verdict === "ok" ? listed.rows[0] : null;
  return {
    listed: lead && lead.contractsShare !== null ? `${deployerLabel(lead.id)}: ${pctText(lead.marketsShare)} of markets, ${pctText(lead.contractsShare)} of contracts` : "Open markets against contracts traded",
    table: g ? `${plural(g.registry.entries, "deployer", "deployers")} and Protocol` : "The deployers of the registry",
    share: share !== null ? `The largest deployer: ${pctText(share)} of contracts` : "By markets, contracts and collateral",
    delegations: g?.delegatedAddresses ? `${plural(g.delegatedAddresses.distinct, "delegated address", "delegated addresses")}` : "Who may act for each deployer",
    fees: fees ? `${plural(fees.ladder.length, "scale", "scales")} written, ${formatCount(fees.notWritten.markets)} markets with none` : "As written on the open markets",
  };
}

/**
 * The HIP-4 Deployers tab. One read (`/hip4/deployers`, every 60 s while mounted, a 304 when nothing changed) feeds the
 * panels and the Report, so the switches and the Screen / Report toggle never read again. One chart, the open markets that
 * traded, has the Activity tab's read, asked only while it is on screen. A block the back could not read is
 * one line, never an empty box, and a failure of the whole read is one line with a Retry. On a phone the ribbon comes first
 * and every other panel is folded.
 */
function DeployersBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const view = usePanelView();
  const wideEnough = useMinWidth(PAIR_FROM);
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

  // The chart reads the block the share table reads. Unread, that panel says it; in Charts, where it is not shown, the chart does.
  const listedNode = shareLine ? <MissingLine name="The listed and traded shares" plural block={data?.shares} onRetry={retry} /> : <ListedPanel read={read} />;

  // Two short lists of the same deployers: side by side from 1280 px, unless one is a line or the phone folds them.
  const paired = wideEnough && !phone && !shareLine && !feesLine;

  /** A phone folds a panel under its summary; a line is shown as it is. */
  const folded = (title: string, summaryText: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );

  // The same pattern for the ratio, which reads the table's block. The markets that traded have their own read.
  const lockedNode = tableLine ? <MissingLine name="The contracts per USDC locked" plural block={data?.table} onRetry={retry} /> : <LockedPanel read={read} />;
  const locked = { key: "locked", kind: "chart", node: folded("Contracts per USDC locked", "How much each deployer's collateral trades", lockedNode, tableLine) } as const;
  const traded = { key: "traded", kind: "chart", node: folded("Open markets that traded", "Which deployers' markets find a trade", <TradedPanel />, false) } as const;

  const share = { key: "share", kind: "table", node: folded("Share of the section", summary.share, shareNode, shareLine) } as const;
  const scales = { key: "fees", kind: "table", node: folded("Fee scales", summary.fees, feesNode, feesLine) } as const;
  const rows: BoardRow[] = [
    { panels: [{ key: "glance", kind: "figures", node: glanceNode }] },
    { panels: [{ key: "table", kind: "table", node: folded("All deployers", summary.table, tableNode, tableLine) }] },
    ...(paired ? [{ variant: "halves", panels: [share, scales] } as const] : [{ panels: [share] }, { panels: [scales] }]),
    { panels: shareLine && view !== "charts" ? [] : [{ key: "listed", kind: "chart", size: "wide", node: folded("Listed against traded", summary.listed, listedNode, shareLine) }] },
    { variant: "halves", panels: tableLine && view !== "charts" ? [traded] : [locked, traded] },
    { panels: [{ key: "delegations", kind: "table", node: folded("Delegations", summary.delegations, delegationsNode, delegationsLine) }] },
  ];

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
            <PanelBoard rows={rows} />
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

/** The page of `/hip4/deployers`: the Deployers tab of the HIP-4 section, in the view the server read from the address. */
export function Hip4DeployersPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <DeployersBody />
    </ViewModeProvider>
  );
}
