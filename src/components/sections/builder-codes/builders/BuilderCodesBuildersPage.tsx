"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { usePanelView, useViewRows } from "@/components/socle/PanelView";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useBuilderCodesBuilders, type BuilderCodesBuilders, type BuilderCodesNames, type BuilderCodesRankedRow, type BuilderCodesRanking, type BuilderCodesSort, type BuilderCodesWindow, type Reasoned } from "@/services/builder-codes";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState, type ReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../hip3/shared/fitColumns";
import { pctText } from "../../hip3/shared/labels";
import { addressWith } from "../shared/address";
import { BuilderCell, builderLabel } from "../shared/BuilderCell";
import { CostPanel } from "../shared/CostPanel";
import { countText, fullCountText, reasonText, usdText, WINDOW_TEXT } from "../shared/labels";
import { nameLines, type NameLine } from "./model";
import { ChargePanel, FillSizePanel, PerUserPanel, useBarRows } from "./RatioPanels";
import { appBp, feesPerUser, volumePerFill } from "../shared/ratios";
import { ReachPanel } from "./ReachPanel";
import { bpText } from "../trends/rates";
import { BuilderCodesBuildersReport } from "./report/BuilderCodesBuildersReport";

const SECTION = HL_SECTIONS.find((section) => section.id === "builder-codes");
const EXPECTED = ["hypedexer"] as const;
const PAGE = 25;

export const SORTS: ReadonlyArray<{ value: BuilderCodesSort; label: string; words: string }> = [
  { value: "builderFees", label: "Builder fees", words: "builder fees" },
  { value: "volume", label: "Volume", words: "volume" },
  { value: "users", label: "Users", words: "users" },
  { value: "fills", label: "Fills", words: "fills" },
];
const WINDOWS: ReadonlyArray<{ value: BuilderCodesWindow; label: string }> = [
  { value: "1h", label: "1h" },
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
];

type BuildersRead = ReadState<BuilderCodesBuilders>;
const ofRanking = (answer: BuilderCodesBuilders) => answer.ranking;
const noRow = (data: BuilderCodesRanking) => data.rows.length === 0;
const ratio = (value: number | null, text: (n: number) => string, reason: string) => (value === null ? <NoData reason={reason} /> : text(value));
const share = (figure: Reasoned) => (figure.value === null ? <NoData reason={reasonText(figure.reason)} /> : pctText(figure.value));

/**
 * The ranking: the 100 largest builders of the window, sorted by the data source on the measure picked (every pair of
 * window and sort is its own read on the backend, so the order is the source's, never a re-sort of a shorter list). One
 * read time for the whole panel. Users are each builder's own and never added up. In Tables, where it has the page, it also
 * gives what the charts draw: the fees per user, the app's fee in basis points and the size of a fill.
 */
function RankingPanel({ read, window, sort, onWindow, onSort }: { read: BuildersRead; window: BuilderCodesWindow; sort: BuilderCodesSort; onWindow: (w: BuilderCodesWindow) => void; onSort: (s: BuilderCodesSort) => void }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, (answer: BuilderCodesBuilders) => answer.ranking, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const ranking = read.data?.ranking.data ?? null;
  const rows = useMemo(() => ranking?.rows ?? [], [ranking]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const words = SORTS.find((entry) => entry.value === sort)?.words ?? sort;

  const tables = usePanelView() === "tables";
  const page = useViewRows(PAGE, 2 * PAGE);
  const longest = useMemo(() => Math.max(1, ...rows.map((row) => row[sort] ?? 0)), [rows, sort]);

  const columns = useMemo(() => {
    const list: FitColumn<BuilderCodesRankedRow>[] = [
      { id: "rank", header: "#", width: track(32), need: 32, fold: 0, numeric: true, cell: (row) => String(row.rank) },
      { id: "builder", header: "Builder", width: track(260), need: 260, fold: 0, cell: (row) => <BuilderCell row={row} /> },
      { id: "bar", header: "", width: track(80, true), need: 80, fold: 9, captureHide: true, cell: (row) => <BarCell segments={[{ value: row[sort] ?? 0, tone: "hip3" }]} max={longest} /> },
      { id: "fees", header: "Builder fees", width: track(96), need: 96, fold: 0, numeric: true, cell: (row) => usdText(row.builderFees) },
      { id: "feeShare", header: "Share of fees", width: track(88), need: 88, fold: 2, numeric: true, cell: (row) => share(row.shareOfFees) },
      { id: "volume", header: "Volume", width: track(120), need: 120, fold: 0, numeric: true, cell: (row) => usdText(row.volume) },
      { id: "users", header: "Users", width: track(72), need: 72, fold: 1, numeric: true, cell: (row) => fullCountText(row.users) },
      { id: "fills", header: "Fills", width: track(72), need: 72, fold: 3, numeric: true, cell: (row) => countText(row.fills) },
      { id: "total", header: "Total fees", width: track(88), need: 88, fold: 4, numeric: true, cell: (row) => usdText(row.totalFees) },
      ...(tables
        ? [
            { id: "perUser", header: "Fees per user", width: track(96), need: 96, fold: 6, numeric: true, cell: (row: BuilderCodesRankedRow) => ratio(feesPerUser(row), usdText, "No user") },
            { id: "charge", header: "App fee", width: track(72), need: 72, fold: 5, numeric: true, cell: (row: BuilderCodesRankedRow) => ratio(appBp(row), bpText, "No volume") },
            { id: "perFill", header: "Per fill", width: track(72), need: 72, fold: 7, numeric: true, cell: (row: BuilderCodesRankedRow) => ratio(volumePerFill(row), usdText, "No fill") },
          ]
        : []),
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [sort, longest, phone, boxWidth, tables]);

  const tip = (row: BuilderCodesRankedRow) => (
    <>
      <TipTitle>{builderLabel(row)}</TipTitle>
      <TipLine>
        <TipFigure label="Share of fees" value={row.shareOfFees.value === null ? "" : pctText(row.shareOfFees.value)} />
        <TipFigure label="Share of volume" value={row.shareOfVolume.value === null ? "" : pctText(row.shareOfVolume.value)} />
      </TipLine>
      <TipLine>
        <TipFigure label="Markets" value={fullCountText(row.markets)} />
        <TipFigure label="Total fees" value={usdText(row.totalFees)} />
      </TipLine>
    </>
  );

  // On a phone the header holds the title and the window only: the sort sits on its own line above the cards.
  const sortSegment = <PanelSegment label="Sort by" options={SORTS.map(({ value, label }) => ({ value, label }))} value={sort} onChange={onSort} />;
  const first = rows[0] ?? null;
  const claim = first ? `${builderLabel(first)} leads Hyperliquid builders by ${words} over ${WINDOW_TEXT[window]}.` : undefined;

  // On a phone a list with no row is not drawn: it has no height, and the message of a failed read would run over the title.
  return (
    <Panel
      id="builder-codes-ranking"
      title="Builders"
      suffix={phone ? undefined : `${WINDOW_TEXT[window]}, by ${words}`}
      control={
        <span className="flex flex-wrap items-center gap-2">
          <PanelSegment label="Window" options={WINDOWS} value={window} onChange={onWindow} />
          {!phone && sortSegment}
        </span>
      }
      capture={{ filename: "builder-codes-builders", claim }}
      figures={
        ranking && (
          <Figures>
            <Figure label="Builders listed" value={fullCountText(rows.length)} sub={ranking.activeBuilders === null ? <NoData reason={reasonText("BUILDER_CODES_STATS_NOT_READ")} /> : `of ${fullCountText(ranking.activeBuilders)} active in ${WINDOW_TEXT[window]}`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Sorted by the data source" }, { label: "Name: the builder code registered for the address" }, { label: "Users are counted per builder, never added up" }, { label: "Volume: buys and sells" }, ...(tables ? [{ label: "App fee: builder fees over volume, 1 bp is $1 on $10,000" }] : [])]} />}
      emptyLabel={`No builder in the last ${WINDOW_TEXT[window]}`}
      skeletonSize={12}
      reserveHeight={phone && state.status === "error" ? 160 : 600}
      {...state}
    >
      {phone && rows.length === 0 ? null : phone ? (
        <>
          <div className="mb-3">{sortSegment}</div>
          <PhoneCards
            rows={rows}
            rowId={(row) => row.address}
            title="Builders"
            description={`The 100 largest builders by ${words} over ${WINDOW_TEXT[window]}.`}
            card={(row) => (
              <PhoneCard
                head={
                  <>
                    <span className="mono shrink-0 text-text-secondary">{row.rank}</span>
                    <BuilderCell row={row} />
                  </>
                }
                values={[
                  <CardValue key="f" label="Builder fees" value={usdText(row.builderFees)} />,
                  <CardValue key="v" label="Volume" value={usdText(row.volume)} />,
                  <CardValue key="u" label="Users" value={fullCountText(row.users)} />,
                ]}
              />
            )}
          />
        </>
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption={`The 100 largest builders by ${words} over ${WINDOW_TEXT[window]}`} columns={columns} rows={rows} rowId={(row) => row.address} rowHeight={38} rowTip={tip} pageSize={page} captureRows={10} emptyLabel="No builder" />
        </div>
      )}
    </Panel>
  );
}

/** Where the names of the listed rows come from, counted on the same read as the ranking, with their part of the window's volume. */
function NamesPanel({ read }: { read: BuildersRead }) {
  const state = useBlockPanel(read, (answer: BuilderCodesBuilders) => answer.names, { expected: EXPECTED, isEmpty: (data: BuilderCodesNames) => data.listed === 0 });
  const names = read.data?.names.data ?? null;
  const rows = useMemo(() => read.data?.ranking.data?.rows ?? [], [read.data]);
  const lines = useMemo(() => nameLines(names, rows), [names, rows]);
  const columns: DataTableColumn<NameLine>[] = [
    { id: "label", header: "Name from", width: "auto", cell: (row) => row.label },
    { id: "bar", header: "", width: "minmax(48px,1fr)", captureHide: true, cell: (row) => (row.volume === null ? <span aria-hidden /> : <BarCell segments={[{ value: row.volume, tone: "hip3" }]} max={1} />) },
    { id: "count", header: "Builders", width: "minmax(72px,auto)", numeric: true, cell: (row) => fullCountText(row.count) },
    { id: "volume", header: "Share of volume", width: "minmax(112px,auto)", numeric: true, cell: (row) => (row.volume === null ? <NoData reason={reasonText("BUILDER_CODES_READS_APART")} /> : pctText(row.volume)) },
  ];
  return (
    <Panel id="builder-codes-names" title="Names" suffix="of the builders listed" legend={<Legend items={[{ label: "A name is shown only with its source" }]} />} emptyLabel="No builder listed" skeletonSize={3} {...state}>
      <DataTable caption="Where the names of the listed builders come from" columns={columns} rows={lines} rowId={(row) => row.id} rowHeight={38} captureRows={3} />
    </Panel>
  );
}

function BuildersBody({ initialWindow, initialSort }: { initialWindow: BuilderCodesWindow; initialSort: BuilderCodesSort }) {
  const router = useRouter();
  const pathname = usePathname();
  const [window, setWindow] = useState(initialWindow);
  const [sort, setSort] = useState(initialSort);
  const hook = useBuilderCodesBuilders(window, sort);
  const base = useReadState(hook);
  // The previous answer stays on screen while a new window or sort is read: until it comes, the panels wait, so a ranking
  // is never shown under the label of another.
  const ranking = base.data?.ranking.data ?? null;
  const pending = ranking !== null && (ranking.window !== window || ranking.sort !== sort);
  const read = useMemo<BuildersRead>(() => (pending ? { ...base, data: null, isLoading: true, hasError: false } : base), [base, pending]);
  useReportReadTime(read.data?.ranking.readAt ?? null);
  const bars = useBarRows();
  // In Tables the classes of fees take the row: their table is wide, and the two short ones share the next.
  const tables = usePanelView() === "tables";
  const state = useBlockPanel(read, ofRanking, { expected: EXPECTED, isEmpty: noRow });

  const go = useCallback(
    (nextWindow: BuilderCodesWindow, nextSort: BuilderCodesSort) => {
      setWindow(nextWindow);
      setSort(nextSort);
      router.replace(addressWith(pathname, { window: nextWindow, sort: nextSort }), { scroll: false });
    },
    [router, pathname]
  );

  const section = SECTION ? rebuiltGroup(SECTION) : undefined;
  if (!section) return null;
  const failed = read.data === null && read.hasError && !read.isLoading;

  const listed = ranking && !pending ? ranking.rows : [];
  const words = SORTS.find((entry) => entry.value === sort)?.words ?? sort;
  const population = `${listed.length || 100} largest, ${WINDOW_TEXT[window]}`;
  const rows: BoardRow[] = [
    { panels: [{ key: "ranking", kind: "table", node: <RankingPanel read={read} window={window} sort={sort} onWindow={(next) => go(next, sort)} onSort={(next) => go(window, next)} /> }] },
    {
      variant: "halves",
      panels: [
        { key: "per-user", kind: "chart", node: <PhoneFold title="Which app earns most per user?" summary="Builder fees per user"><PerUserPanel rows={listed} population={population} rankedBy={words} state={state} /></PhoneFold> },
        { key: "charge", kind: "mixed", size: tables ? "wide" : "medium", node: <PhoneFold title="What do most apps charge?" summary={tables ? "Apps, volume and fees by class of fee" : "Number of apps by fee, in basis points"}><ChargePanel rows={listed} population={population} rankedBy={words} state={state} /></PhoneFold> },
      ],
    },
    { panels: [{ key: "reach", kind: "chart", size: "wide", node: <PhoneFold title="Many users or a few large ones" summary="Each app by its users and its volume"><ReachPanel read={read} window={window} /></PhoneFold> }] },
    {
      variant: "halves",
      panels: [
        { key: "cost", kind: "chart", node: <PhoneFold title="What part of my fees goes to the app?" summary="The app's fee and the exchange's, in basis points"><CostPanel id="builder-codes-cost" rows={listed.slice(0, bars)} population={`${bars} largest, ${WINDOW_TEXT[window]}`} rankedBy={words} state={state} /></PhoneFold> },
        { key: "fill-size", kind: "mixed", size: "medium", node: <PhoneFold title="Big trades or small ones?" summary="The average fill of each app"><FillSizePanel rows={listed} population={population} rankedBy={words} state={state} /></PhoneFold> },
      ],
    },
    { panels: [{ key: "names", kind: "table", size: "medium", node: <PhoneFold title="Names" summary="Where the names of the builders come from"><NamesPanel read={read} /></PhoneFold> }] },
  ];

  return (
    <>
      <SectionHeader section={section} title="Builder codes" photo={PERPETUALS_PHOTO} activeHref="/builder-codes/builders" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="The builders could not be read" action={{ label: "Retry", onClick: read.refetch }}>
              The ranking did not come back. It is asked again by itself.
            </StatusLine>
          ) : (
            <PanelBoard rows={rows} />
          )}
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{read.data ? <BuilderCodesBuildersReport data={read.data} onRetry={read.refetch} /> : <ReportWaiting failed={failed} onRetry={read.refetch} loadingText="Reading the builders" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/builder-codes/builders`, opened on the window and sort of the address (`?window=30d&sort=volume`). */
export function BuilderCodesBuildersPage({ initialView, initialShow, initialWindow, initialSort }: { initialView: ViewMode; initialShow: PanelView; initialWindow: BuilderCodesWindow; initialSort: BuilderCodesSort }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <BuildersBody initialWindow={initialWindow} initialSort={initialSort} />
    </ViewModeProvider>
  );
}
