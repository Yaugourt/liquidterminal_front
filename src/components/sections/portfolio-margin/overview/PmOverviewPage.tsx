"use client";

import type { ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { StatusLine } from "@/components/socle/StatusLine";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePmOverview, type Block, type PmOverview } from "@/services/portfolio-margin";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { OwnHeight } from "../../vaults/shared/OwnHeight";
import { countedText } from "./daily";
import { PM_FAQ } from "./faq";
import { oldestReadAt, pastNear, pastText, pctText, reservesByRole, usdText } from "./model";
import { AccountsPanel } from "./panels/AccountsPanel";
import { FundingLoanPanel } from "./panels/FundingLoanPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { AmountsPanel, RatesPanel, SupplyAndPricePanel } from "./panels/HistoryPanels";
import { CoverPanel, DaysTablePanel, InOutPanel, InterestPanel, RateCurvePanel } from "./panels/QuestionPanels";
import { ReservesPanel, TURNED_MOST } from "./panels/ReservesPanel";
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
  const accounts = data?.accounts.data ?? null;
  const token = stress?.token ?? "HYPE";
  return {
    cover: accounts ? `Largest borrowers: ${countedText(accounts.borrowers.length, accounts.stats.withDebt)}` : `${token} posted against ${token} shorts`,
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
 * read the samples of the reserve they show, and so do the drawings that ask a question. In Tables the suppliers leave their
 * switch, the reserves stand one a column and the history is one row a day. A block the back could not read is one line, never an empty box, and a
 * failure of the whole read is one line with a Retry. On a phone the glance comes first and every other panel is folded (open in Charts and in Tables). The liquidations of borrowers are
 * not stored yet: the page has no panel for them.
 */
function PmBody() {
  useTopOnViewSwitch();
  const view = usePanelView();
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

  const token = data?.stress.data?.token ?? "HYPE";
  const line = (key: string, kind: BoardPanel["kind"], name: string, block: Block<unknown> | undefined): BoardPanel => ({ key, kind, size: "wide", node: <BlockLine name={name} block={block} onRetry={retry} /> });
  /** One panel of the board, folded under its summary on a phone. */
  const panel = (key: string, kind: BoardPanel["kind"], title: string, summaryText: string, node: ReactNode, size?: BoardPanel["size"]): BoardPanel => ({ key, kind, size, node: <OwnHeight><PhoneFold title={title} summary={summaryText}>{node}</PhoneFold></OwnHeight> });
  const full = (entry: BoardPanel): BoardRow => ({ variant: "full", panels: [entry] });
  /** A pair of time charts of every 4 hours needs the width: under it each takes its row. */
  const pair = (panels: BoardPanel[], align?: BoardRow["align"]): BoardRow[] => (panels.length === 2 && paired ? [{ variant: "halves", align, panels }] : panels.map((entry) => full({ ...entry, size: "wide" })));

  const rates = lent.length > 0 ? [panel("rates", "chart", "Rates and utilization", summary.rates, <RatesPanel lent={lent} />)] : [];
  const amounts = histories ? [panel("amounts", "chart", "Amounts and caps", summary.amounts, <AmountsPanel reserves={rows} />)] : [];
  const supplyPrice = falling ? [panel("supply-price", "chart", `${falling.name} supplied and its price`, summary.supplyPrice, <SupplyAndPricePanel reserve={falling} />)] : [];
  // It is built from the accounts and the reserves: without them, their own line already says what is missing.
  const stressGone = stressLine && (accountsLine || reservesLine);
  const tables = view === "tables";
  // In Tables a few reserves take half a page, one a column, beside the first accounts to pass.
  const turned = tables && paired && !reservesLine && !stressLine && rows.length > 0 && rows.length <= TURNED_MOST;
  const stress = stressLine ? [] : [panel("stress", "mixed", tables ? `First to pass if ${token} falls` : `If ${token} falls`, summary.stress, <StressPanel read={read} shown={turned ? 6 : 20} />, "medium")];
  const suppliers = data?.accounts.data && data.accounts.data.stats.suppliers > 0;

  const board: BoardRow[] = [
    full(glanceLine ? line("glance", "figures", "The glance figures", data?.glance) : { key: "glance", kind: "figures", node: <GlancePanel read={read} /> }),
    {
      variant: "full",
      panels: [
        reservesLine ? line("reserves", "table", "The reserves", data?.reserves) : panel("reserves", "table", "Reserves", summary.reserves, <ReservesPanel read={read} turned={turned} />, turned ? "medium" : "wide"),
        ...(turned ? stress : []),
      ],
    },
    ...pair([...rates, ...amounts], "start"),
    ...(lent.length > 0
      ? [
          {
            variant: "halves" as const,
            panels: [
              panel("rate-curve", "chart", "How high can the borrow rate go?", lent[0].borrowRate === null ? "The curve and every reading" : `${lent[0].name} at ${pctText(lent[0].borrowRate)} a year now`, <RateCurvePanel lent={lent} />),
              panel("interest", "chart", "How much interest do borrowers pay each day?", "By day, an estimate", <InterestPanel lent={lent} />),
            ],
          },
        ]
      : []),
    {
      variant: "halves",
      panels: [
        ...(histories ? [panel("in-out", "chart", "Is money coming in, or leaving?", "Change by day, in units", <InOutPanel reserves={rows} />)] : []),
        ...(accountsLine ? [] : [panel("cover", "chart", `Are the borrowers betting on ${token}, or covered?`, summary.cover, <CoverPanel read={read} token={token} />)]),
      ],
    },
    ...(tables ? [] : pair([...supplyPrice, ...stress])),
    full(panel("funding-loan", "chart", "HYPE funding against the USDC loan", "Day by day, per year", <FundingLoanPanel />, "wide")),
    ...(stressLine && !stressGone ? [full(line("stress", "mixed", "The estimate of a fall of HYPE", data?.stress))] : []),
    full(accountsLine ? line("accounts", "table", "The accounts found", data?.accounts) : panel("accounts", "table", tables ? "Borrowers found" : "Accounts found", summary.accounts, <AccountsPanel key={tables ? "borrowers" : "both"} read={read} only={tables ? "borrowers" : undefined} />)),
    // The two lists that share a panel elsewhere, and the history as figures: only where the reader asked for tables.
    ...(tables
      ? [
          { variant: "halves" as const, panels: [...(suppliers ? [panel("suppliers", "table", "Suppliers found", "By what they lend", <AccountsPanel read={read} only="suppliers" />, turned ? "wide" : "medium")] : []), ...(turned ? [] : stress)] },
          ...(histories ? [full(panel("days", "table", "Day by day", "Rates, amounts and interest", <DaysTablePanel reserves={rows} />))] : []),
        ]
      : []),
  ];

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
            <PanelBoard rows={board} />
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
export function PmOverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <PmBody />
    </ViewModeProvider>
  );
}
