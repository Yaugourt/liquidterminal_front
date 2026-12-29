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
import { usePmOverview, type Block, type PmOverview } from "@/services/portfolio-margin";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { PM_FAQ } from "./faq";
import { oldestReadAt, pastNear, pastText, pctText, reservesByRole, usdText } from "./model";
import { AccountsPanel } from "./panels/AccountsPanel";
import { FundingLoanPanel } from "./panels/FundingLoanPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { AmountsPanel, RatesPanel, SupplyAndPricePanel } from "./panels/HistoryPanels";
import { ReservesPanel } from "./panels/ReservesPanel";
import { StressPanel } from "./panels/StressPanel";
import { PmReport } from "./report/PmReport";

const SECTION = HL_SECTIONS.find((entry) => entry.id === "portfolio-margin");

/** Two charts sit side by side from this width; under it each has the whole row. */
const PAIR_FROM = 1400;

/** The summary line a phone shows on a folded panel. */
function summaries(data: PmOverview | null) {
  const reserves = data?.reserves.data?.rows ?? [];
  const { lent } = reservesByRole(reserves);
  const first = lent[0];
  const stats = data?.accounts.data?.stats ?? null;
  const stress = data?.stress.data ?? null;
  return {
    reserves: reserves.length > 0 ? `${formatCount(reserves.length)} reserves${first && first.utilization !== null ? `, ${first.name} ${pctText(first.utilization)} borrowed` : ""}` : "Every reserve",
    rates: first ? `${first.name} rates and utilization, every 4h` : "Rates and utilization, every 4h",
    amounts: "Supplied and borrowed against the caps",
    supplyPrice: "In units, on the days its price fell",
    stress: stress ? `${stress.token} -20%: ${pastText(pastNear(stress, 0.2))}, estimate` : "Debt past its liquidation line, estimate",
    accounts: stats ? `${formatCount(stats.withDebt)} borrowers found, ${usdText(stats.debtUsd)} of debt` : "The accounts found",
  };
}

/**
 * The Portfolio margin page. One read (`/portfolio-margin/overview`, every 60 s while mounted, a 304 when nothing changed)
 * feeds the glance, the reserves, the accounts, the estimate of a fall of HYPE and the Report; the three history panels
 * read the samples of the reserve they show. A block the back could not read is one line, never an empty box, and a
 * failure of the whole read is one line with a Retry. On a phone the glance comes first and every other panel is folded. The liquidations of borrowers are
 * not stored yet: the page has no panel for them.
 */
function PmBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const paired = useMinWidth(PAIR_FROM);
  const hook = usePmOverview();
  const read = useReadState(hook);
  const data = read.data;
  const summary = summaries(data);

  useReportReadTime(data ? oldestReadAt(data) : null);
  const section = SECTION ? rebuiltGroup(SECTION) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const glanceLine = lineOf(data?.glance);
  const reservesLine = lineOf(data?.reserves);
  const accountsLine = lineOf(data?.accounts);
  const stressLine = lineOf(data?.stress);
  const rows = data?.reserves.data?.rows ?? [];
  const { lent, collateral } = reservesByRole(rows);
  // The two panels on a fall of the price follow the token the estimate follows; its history needs no estimate.
  const falling = collateral.find((row) => row.name === (data?.stress.data?.token ?? "HYPE"));
  // The history panels need the list of reserves to choose from: without it they are not drawn (the reserves line says why).
  const histories = rows.length > 0;

  const glanceNode = glanceLine ? <BlockLine name="The glance figures" block={data?.glance} onRetry={retry} /> : <GlancePanel read={read} />;
  const reservesNode = reservesLine ? <BlockLine name="The reserves" block={data?.reserves} onRetry={retry} /> : <ReservesPanel read={read} />;
  const accountsNode = accountsLine ? <BlockLine name="The accounts found" block={data?.accounts} onRetry={retry} /> : <AccountsPanel read={read} />;
  const ratesNode = lent.length > 0 ? <RatesPanel lent={lent} /> : null;
  const amountsNode = histories ? <AmountsPanel reserves={rows} /> : null;
  // It is built from the accounts and the reserves: without them, their own line already says what is missing.
  const stressMissing = accountsLine || reservesLine ? null : <BlockLine name="The estimate of a fall of HYPE" block={data?.stress} onRetry={retry} />;
  const stressNode = stressLine ? stressMissing : <StressPanel read={read} />;
  const supplyPriceNode = falling ? <SupplyAndPricePanel reserve={falling} /> : null;

  const folded = (title: string, summaryText: string, node: ReactNode, isLine: boolean) =>
    isLine || node === null ? node : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  const alone = (node: ReactNode, isLine: boolean) => (isLine || node === null ? node : <PanelRow variant="full">{node}</PanelRow>);

  return (
    <>
      <SectionHeader section={section} title="Portfolio margin" photo={PERPETUALS_PHOTO} activeHref="/portfolio-margin" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Portfolio margin could not be read" action={{ label: "Retry", onClick: retry }}>
              The reserves and the accounts did not come back. The page asks again by itself.
            </StatusLine>
          ) : (
            <>
              {alone(glanceNode, glanceLine)}
              {phone ? (
                <>
                  {folded("Reserves", summary.reserves, reservesNode, reservesLine)}
                  {folded("Rates and utilization", summary.rates, ratesNode, false)}
                  {folded("Amounts and caps", summary.amounts, amountsNode, false)}
                  {folded("HYPE funding against the USDC loan", "Day by day, per year", <FundingLoanPanel />, false)}
                  {folded(`${falling?.name ?? "HYPE"} supplied and its price`, summary.supplyPrice, supplyPriceNode, false)}
                  {folded(`If ${data?.stress.data?.token ?? "HYPE"} falls`, summary.stress, stressNode, stressLine)}
                  {folded("Accounts found", summary.accounts, accountsNode, accountsLine)}
                </>
              ) : (
                <>
                  {alone(reservesNode, reservesLine)}
                  {ratesNode && amountsNode && paired ? (
                    <PanelRow variant="halves" className="items-start">
                      {ratesNode}
                      {amountsNode}
                    </PanelRow>
                  ) : (
                    <>
                      {alone(ratesNode, false)}
                      {alone(amountsNode, false)}
                    </>
                  )}
                  {alone(<FundingLoanPanel />, false)}
                  {supplyPriceNode && stressNode && !stressLine && paired ? (
                    <PanelRow variant="halves">
                      {supplyPriceNode}
                      {stressNode}
                    </PanelRow>
                  ) : (
                    <>
                      {alone(supplyPriceNode, false)}
                      {alone(stressNode, stressLine)}
                    </>
                  )}
                  {alone(accountsNode, accountsLine)}
                </>
              )}
            </>
          )}
          <Faq items={PM_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <PmReport data={data} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/portfolio-margin`, in a view mode the server read from the address. */
export function PmOverviewPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <PmBody />
    </ViewModeProvider>
  );
}
