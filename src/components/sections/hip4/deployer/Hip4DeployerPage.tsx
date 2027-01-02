"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelKind, PanelView } from "@/components/socle/panel-view";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { HIP4_PROTOCOL, HIP4_REASON, useHip4Deployer, type Block, type Hip4DeployerPage as DeployerPage } from "@/services/hip4";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { MissingLine } from "../shared/MissingLine";
import { deployerScale, plural } from "../deployers/labels";
import { closesText } from "../shared/labels";
import { chartsOf } from "./charts-model";
import { DeployerBar } from "./DeployerBar";
import { HIP4_DEPLOYER_FAQ } from "./faq";
import { isDeployerName, newestReadAt, nextToClose } from "./model";
import { ClosingCalendarPanel } from "./panels/ClosingCalendarPanel";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { DelegationsPanel } from "./panels/DelegationsPanel";
import { FeeScalePanel } from "./panels/FeeScalePanel";
import { OpenMarketsPanel } from "./panels/OpenMarketsPanel";
import { ThisDeployerPanel } from "./panels/ThisDeployerPanel";
import { TurnoverPanel } from "./panels/TurnoverPanel";
import { Hip4DeployerReport } from "./report/Hip4DeployerReport";

const HIP4 = HL_SECTIONS.find((section) => section.id === "hip4");

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(page: DeployerPage | null) {
  const markets = page?.markets.data ?? null;
  const next = markets ? nextToClose(markets.rows) : null;
  const delegations = page?.delegations.data ?? null;
  const head = page?.head.data ?? null;
  const scale = head ? deployerScale(head.feeScale, head.marketsOpen) : null;
  return {
    markets: markets ? (next === null ? plural(markets.total, "open market", "open markets") : `${formatCount(markets.total)} open, next closes ${closesText(next, page?.markets.readAt ?? null)}`) : "What it runs",
    delegations: delegations ? plural(delegations.addresses.length, "delegated address", "delegated addresses") : "Who may act for it",
    // "1.0 and 18 not written", as everywhere; "Not written" says it all on its own.
    fees: scale ? (head?.feeScale?.min === null ? scale.main : [scale.main, scale.sub].filter(Boolean).join(" ")) : "As written on its open markets",
  };
}

/** The one line of a name that has no page, with the door back to the tab. */
function NoPage({ why, name }: { why: "unknown" | "not-a-name"; name: string }) {
  return (
    <StatusLine title={why === "unknown" ? "No deployer with this name in the registry" : "This is not a deployer name"}>
      {why === "unknown" ? `Name asked: ${name}. ` : "A name holds up to 32 letters, digits, _ or -. "}
      <Link href="/hip4/deployers" className="focus-ring inline-flex min-h-6 items-center rounded-[2px] text-text-primary underline underline-offset-2">
        Open the Deployers tab
      </Link>
    </StatusLine>
  );
}

/**
 * The page of one HIP-4 deployer. One read (`/hip4/deployers/<name>`, every 60 s while mounted, a 304 when nothing
 * changed) feeds every panel and the Report, so the switches and the Screen / Report toggle never read again. A block the
 * back could not read is one line, never an empty box; a name the registry does not list is one line and the door back. A
 * deployer with no open market says so once instead of showing empty panels. The results its markets have held are not
 * drawn: the service does not follow them yet, and the Report says it.
 */
function Hip4DeployerBody({ venue }: { venue: string }) {
  useTopOnViewSwitch();
  const hook = useHip4Deployer(venue);
  const raw = useReadState(hook);
  const page = raw.data?.known ? raw.data.page : null;
  const unknown = raw.data !== null && !raw.data.known ? raw.data.why : null;
  const read = useMemo(() => ({ ...raw, data: page }), [raw, page]);
  const summary = summaries(page);

  useReportReadTime(page ? newestReadAt(page) : null);
  const section = HIP4 ? rebuiltGroup(HIP4) : undefined;
  if (!section) return null;

  const head = page?.head.data ?? null;
  // The registry's spelling once it is read; before that, what the address says, when it can be a name.
  const name = page?.deployer ?? (isDeployerName(venue) ? venue : null);
  // A name with no page is not set as a heading: the line under it says what was asked.
  const top = (
    <>
      <SectionHeader section={section} title="HIP-4" photo={PERPETUALS_PHOTO} activeHref="/hip4/deployers" />
      <DeployerBar name={unknown === null ? name : null} head={head} />
    </>
  );

  if (unknown !== null) {
    return (
      <>
        {top}
        <PanelStack>
          <NoPage why={unknown} name={venue} />
        </PanelStack>
      </>
    );
  }

  const retry = raw.refetch;
  if (page === null) {
    const failed = raw.hasError && !raw.isLoading;
    return (
      <>
        {top}
        <ScreenOnly>
          <PanelStack>
            {failed ? (
              <StatusLine title="This deployer could not be read" action={{ label: "Retry", onClick: retry }}>
                The figures did not come back. They are asked again by themselves.
              </StatusLine>
            ) : (
              <PanelRow variant="full">
                <OpenMarketsPanel read={read} />
              </PanelRow>
            )}
          </PanelStack>
        </ScreenOnly>
        <ReportOnly>
          <PanelStack>
            <ReportWaiting failed={failed} onRetry={retry} loadingText="Reading the figures" />
          </PanelStack>
        </ReportOnly>
      </>
    );
  }

  const lineOf = (block: Block<unknown>) => block.data === null;
  const headLine = lineOf(page.head);
  const marketsLine = lineOf(page.markets);
  const delegationsLine = lineOf(page.delegations) || page.delegations.data?.addresses.length === 0;
  const feesLine = lineOf(page.fees);
  const idle = head?.marketsOpen === 0;

  const headNode = headLine ? <MissingLine name="This deployer's figures" plural block={page.head} onRetry={retry} /> : <ThisDeployerPanel read={read} />;
  const marketsNode = idle ? (
    <StatusLine title="No open market">Nothing is listed under this name at the read, so there is no price, no closing time and no fee scale.</StatusLine>
  ) : marketsLine ? (
    <MissingLine name="The open markets" plural block={page.markets} onRetry={retry} />
  ) : (
    <OpenMarketsPanel read={read} />
  );
  // Protocol has no delegation by its nature; an entry without its addresses is a gap of the read: two different lines.
  const delegationsNode = !delegationsLine ? (
    <DelegationsPanel read={read} />
  ) : page.delegations.reasons.includes(HIP4_REASON.notARegistryEntry) || page.deployer === HIP4_PROTOCOL ? (
    <StatusLine title="No delegation">Protocol is not an entry of the registry: no address holds a permission for it.</StatusLine>
  ) : page.delegations.data ? (
    <StatusLine title="No delegated address">No address holds a permission for this deployer.</StatusLine>
  ) : page.delegations.reasons.includes(HIP4_REASON.delegationsNotInCopy) ? (
    <StatusLine title="Delegations are not read" action={{ label: "Retry", onClick: retry }}>
      The addresses of this deployer are not read yet. They are asked again by themselves.
    </StatusLine>
  ) : (
    <MissingLine name="The delegations" plural block={page.delegations} onRetry={retry} />
  );
  const feesNode = idle ? null : feesLine ? <MissingLine name="The fee scales" plural block={page.fees} onRetry={retry} /> : <FeeScalePanel read={read} />;

  /** A phone folds a panel under its summary. */
  const fold = (title: string, summaryText: string, node: ReactNode) => (
    <PhoneFold title={title} summary={summaryText}>
      {node}
    </PhoneFold>
  );
  /** A panel, or the line that stands in for it, shown as it is. */
  const panel = (key: string, kind: PanelKind, title: string, summaryText: string, node: ReactNode, isLine: boolean): BoardPanel[] =>
    node === null ? [] : [{ key, kind, node: isLine ? node : fold(title, summaryText, node) }];

  // A chart under its floor of points is left out.
  const rowsRead = page.markets.data?.rows ?? [];
  const drawn = chartsOf(rowsRead, page.markets.readAt);
  const chart = (key: string, title: string, summaryText: string, node: ReactNode): BoardPanel => ({ key, kind: "chart", node: fold(title, summaryText, node) });
  const pair: BoardPanel[] = [
    ...(drawn.calendar ? [chart("calendar", "Closing calendar", "Its live markets, by the UTC day they close", <ClosingCalendarPanel read={read} />)] : []),
    ...(drawn.concentration ? [chart("concentration", "Contract concentration", "What its most traded markets hold", <ConcentrationPanel read={read} />)] : []),
  ];

  const one = (panels: BoardPanel[]): BoardRow[] => panels.map((entry) => ({ panels: [entry] }));
  const rows: BoardRow[] = [
    { panels: [{ key: "head", kind: "figures", node: headNode }] },
    // The line that stands in for the markets stands for their table and their charts: it is in every view.
    ...one(panel("markets", idle || marketsLine ? "mixed" : "table", "Open markets", summary.markets, marketsNode, idle || marketsLine)),
    { variant: "halves", panels: pair },
    ...(drawn.turnover ? [{ panels: [{ ...chart("turnover", "Contracts per USDC locked", "Which markets turn over", <TurnoverPanel read={read} />), size: "wide" as const }] }] : []),
    ...one(panel("delegations", "table", "Delegations", summary.delegations, delegationsNode, delegationsLine)),
    ...one(panel("fees", "table", "Fee scale", summary.fees, feesNode, feesLine).map((entry) => ({ ...entry, size: feesLine ? undefined : ("medium" as const) }))),
  ];

  return (
    <>
      {top}
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
          <Faq items={HIP4_DEPLOYER_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          <Hip4DeployerReport page={page} onRetry={retry} />
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip4/deployers/<name>`, under the Deployers tab, in the view the server read from the address. */
export function Hip4DeployerPage({ venue, initialView, initialShow }: { venue: string; initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      {/* Keyed by the name: another deployer starts from its own loading state, not from the last one's figures. */}
      <Hip4DeployerBody key={venue} venue={venue} />
    </ViewModeProvider>
  );
}
