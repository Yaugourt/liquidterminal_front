"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { RankBar } from "@/components/socle/RankBar";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useBuilderCodesBuilder, type BuilderCodesBuilder, type BuilderCodesMarketRow, type BuilderCodesUserRow, type BuilderCodesWindow, type Reasoned } from "@/services/builder-codes";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState, type ReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../hip3/shared/fitColumns";
import { changeText, pctText } from "../../hip3/shared/labels";
import { addressWith } from "../shared/address";
import { BuilderCell } from "../shared/BuilderCell";
import { BAR_ROW } from "../shared/CostPanel";
import { walletHref } from "../../perpetuals/shared/Wallet";
import { countText, fullCountText, reasonText, usdText, WINDOW_TEXT } from "../shared/labels";
import { MonthsPanel, NewUsersPanel, PerUserDayPanel, PriceDayPanel } from "./DayPanels";
import { userParts } from "./days";
import { HISTORY_TITLE, HistoryPanel, historySummary } from "./HistoryPanel";
import { BuilderCodesBuilderReport } from "./report/BuilderCodesBuilderReport";

const SECTION = HL_SECTIONS.find((section) => section.id === "builder-codes");
const EXPECTED = ["hypedexer"] as const;
const WINDOWS: ReadonlyArray<{ value: BuilderCodesWindow; label: string }> = [
  { value: "1h", label: "1h" },
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
];

type BuilderRead = ReadState<BuilderCodesBuilder>;
const reasoned = (figure: Reasoned, text: (value: number) => string) => (figure.value === null ? <NoData reason={reasonText(figure.reason)} /> : text(figure.value));

/** The builder over one window in one ribbon: fees, volume, fills, users, markets and its part of all builders. */
function ProfilePanel({ read, window, onWindow }: { read: BuilderRead; window: BuilderCodesWindow; onWindow: (w: BuilderCodesWindow) => void }) {
  const state = useBlockPanel(read, (answer: BuilderCodesBuilder) => answer.profile, { expected: EXPECTED, isEmpty: (data) => data.fills === 0 });
  const p = read.data?.profile.data ?? null;
  // On a phone the window switch already shows the window: the suffix would only be cut.
  const phone = useIsPhone();
  const claim = p ? `This builder earned ${usdText(p.builderFees)} in builder fees over ${WINDOW_TEXT[window]}.` : undefined;
  return (
    <Panel
      id="builder-codes-profile"
      title="Builder"
      suffix={phone ? undefined : `last ${WINDOW_TEXT[window]}`}
      control={<PanelSegment label="Window" options={WINDOWS} value={window} onChange={onWindow} />}
      flush
      skeleton="kpis"
      skeletonSize={6}
      capture={{ filename: "builder-codes-builder", claim }}
      emptyLabel={`No fill went through this address in the last ${WINDOW_TEXT[window]}`}
      legend={<Legend items={[{ label: "Volume: buys and sells" }, { label: "Total fees: builder and protocol fees on its fills" }, { label: "Shares: part of all builders, read the same minute" }, ...(window === "7d" ? [{ label: "No change over 7 days: the previous week is not verified" }] : [])]} />}
      {...state}
    >
      {p && (
        <Ribbon count={6}>
          <RibbonCell
            label="Builder fees"
            value={usdText(p.builderFees)}
            lines={[
              { label: "Change", value: reasoned(p.builderFeesChange, changeText) },
              { label: "Previous", value: p.builderFeesPrevious === null ? <NoData reason={reasonText(p.builderFeesChange.reason)} /> : usdText(p.builderFeesPrevious) },
              { label: "Total fees", value: usdText(p.totalFees) },
            ]}
          />
          <RibbonCell label="Volume" value={usdText(p.volume)} lines={[{ label: "Change", value: reasoned(p.volumeChange, changeText) }]} />
          <RibbonCell label="Fills" value={countText(p.fills)} />
          <RibbonCell label="Users" value={fullCountText(p.users)} lines={[{ label: "Change", value: reasoned(p.usersChange, changeText) }]} />
          <RibbonCell label="Markets" value={fullCountText(p.markets)} />
          <RibbonCell label="Share of builder fees" value={reasoned(p.shareOfFees, pctText)} lines={[{ label: "Of volume", value: reasoned(p.shareOfVolume, pctText) }]} />
        </Ribbon>
      )}
    </Panel>
  );
}

// On a phone a list with no row is not drawn at all: it has no height, and the message of a failed read would run over the
// title. Without it the panel keeps the height it reserves.

/** The bars of the two panels under: ten of them, then everything else in one. */
const BARS = 10;
const OTHERS = <span className="text-text-secondary">All the others</span>;

/** The builder's markets as the data source lists them, each with its part of the builder's own fees. Bars alone in Charts, the table everywhere else. */
function MarketsPanel({ read, window }: { read: BuilderRead; window: BuilderCodesWindow }) {
  const phone = useIsPhone();
  const charts = usePanelView() === "charts";
  const state = useBlockPanel(read, (answer: BuilderCodesBuilder) => answer.markets, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const data = read.data?.markets.data ?? null;
  const rows = useMemo(() => data?.rows ?? [], [data]);
  // The markets and the total are one read, so what the bars leave out is known to the dollar.
  const drawn = rows.slice(0, BARS);
  const rest = (read.data?.profile.data?.builderFees ?? 0) - drawn.reduce((sum, row) => sum + row.builderFees, 0);
  const whole = read.data?.profile.data?.builderFees ?? 0;
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = useMemo(() => {
    const list: FitColumn<BuilderCodesMarketRow>[] = [
      { id: "coin", header: "Market", width: track(120, true), need: 120, fold: 0, cell: (row) => <span className="mono">{row.coin}</span> },
      { id: "fees", header: "Builder fees", width: track(96), need: 96, fold: 0, numeric: true, cell: (row) => usdText(row.builderFees) },
      { id: "share", header: "Share", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => reasoned(row.shareOfBuilderFees, pctText) },
      { id: "volume", header: "Volume", width: track(120), need: 120, fold: 1, numeric: true, cell: (row) => usdText(row.volume) },
      { id: "fills", header: "Fills", width: track(72), need: 72, fold: 3, numeric: true, cell: (row) => countText(row.fills) },
      { id: "users", header: "Users", width: track(72), need: 72, fold: 2, numeric: true, cell: (row) => fullCountText(row.users) },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [phone, boxWidth]);
  return (
    <Panel
      id="builder-codes-builder-markets"
      title="What do its users trade?"
      suffix={data ? `${fullCountText(rows.length)} of ${fullCountText(data.total)} listed` : `last ${WINDOW_TEXT[window]}`}
      legend={<Legend items={[{ label: "Listed by the data source, by builder fees" }, { label: "Share: part of this builder's fees" }]} />}
      emptyLabel="No market"
      skeletonSize={8}
      {...state}
    >
      {charts && rows.length > 0 ? (
        <RankBar
          caption="Builder fees of this builder by market"
          head={["Market", "", "Builder fees", "Share"]}
          rowHeight={BAR_ROW}
          rows={[
            ...drawn.map((row) => ({ id: row.coin, label: <span className="mono">{row.coin}</span>, segments: [{ value: row.builderFees, tone: "hip3" as const }], value: usdText(row.builderFees), share: row.shareOfBuilderFees.value === null ? "" : pctText(row.shareOfBuilderFees.value) })),
            ...(data && data.total > drawn.length && rest > 0 ? [{ id: "others", label: OTHERS, segments: [{ value: rest, tone: "muted" as const }], value: usdText(rest), share: pctText(rest / whole) }] : []),
          ]}
        />
      ) : phone && rows.length === 0 ? null : phone ? (
        <PhoneCards rows={rows} rowId={(row) => row.coin} title="Markets" description="The markets of this builder." card={(row) => <PhoneCard head={<span className="mono">{row.coin}</span>} values={[<CardValue key="f" label="Builder fees" value={usdText(row.builderFees)} />, <CardValue key="s" label="Share" value={reasoned(row.shareOfBuilderFees, pctText)} />, <CardValue key="v" label="Volume" value={usdText(row.volume)} />]} />} />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="The markets of this builder" columns={columns} rows={rows} rowId={(row) => row.coin} rowHeight={32} pageSize={BARS} captureRows={BARS} />
        </div>
      )}
    </Panel>
  );
}

/** One whale or many users: its largest users by builder fees, as the data source ranks them, beside everybody else in Charts. */
function UsersPanel({ read }: { read: BuilderRead }) {
  const phone = useIsPhone();
  const charts = usePanelView() === "charts";
  const parts = useMemo(() => (read.data ? userParts(read.data) : null), [read.data]);
  const state = useBlockPanel(read, (answer: BuilderCodesBuilder) => answer.users, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const data = read.data?.users.data ?? null;
  const rows = useMemo(() => data?.rows ?? [], [data]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = useMemo(() => {
    const list: FitColumn<BuilderCodesUserRow>[] = [
      { id: "wallet", header: "Wallet", width: track(150, true), need: 150, fold: 0, cell: (row) => <BuilderCell row={{ address: row.address, name: { text: null, source: null, withheld: false } }} page={false} /> },
      { id: "fees", header: "Builder fees", width: track(96), need: 96, fold: 0, numeric: true, cell: (row) => usdText(row.builderFees) },
      { id: "volume", header: "Volume", width: track(120), need: 120, fold: 1, numeric: true, cell: (row) => usdText(row.volume) },
      { id: "fills", header: "Fills", width: track(72), need: 72, fold: 2, numeric: true, cell: (row) => countText(row.fills) },
      { id: "markets", header: "Markets", width: track(68), need: 68, fold: 3, numeric: true, cell: (row) => fullCountText(row.markets) },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [phone, boxWidth]);
  return (
    <Panel
      id="builder-codes-builder-users"
      title="One whale or many users?"
      suffix={parts?.top != null ? `its ${fullCountText(rows.length)} largest: ${pctText(parts.top)}` : data ? `top ${fullCountText(data.limit)} by builder fees` : "by builder fees"}
      legend={<Legend items={[{ label: "Ranked by the data source, by builder fees" }, ...(data && parts?.total === null ? [{ label: "The total was not read in the same minute: no share is given" }] : [])]} />}
      emptyLabel="No user"
      skeletonSize={10}
      {...state}
    >
      {charts && rows.length > 0 ? (
        <RankBar
          caption="Builder fees of the largest users of this builder, and of all the others"
          head={["Wallet", "", "Builder fees", "Share"]}
          rowHeight={BAR_ROW}
          rows={[
            ...rows.map((row) => ({
              id: row.address,
              label: (
                <Link href={walletHref(row.address)} title={row.address} className="mono focus-ring rounded-control text-text-secondary hover:underline">
                  {truncateAddress(row.address)}
                </Link>
              ),
              segments: [{ value: row.builderFees, tone: "hip3" as const }],
              value: usdText(row.builderFees),
              share: parts?.total ? pctText(row.builderFees / parts.total) : undefined,
            })),
            ...(parts?.others && parts.total && parts.others.count > 0 ? [{ id: "others", label: <span className="text-text-secondary">{`${fullCountText(parts.others.count)} others`}</span>, segments: [{ value: parts.others.fees, tone: "muted" as const }], value: usdText(parts.others.fees), share: pctText(parts.others.fees / parts.total) }] : []),
          ]}
        />
      ) : phone && rows.length === 0 ? null : phone ? (
        <PhoneCards rows={rows} rowId={(row) => row.address} title="Largest users" description="The largest users of this builder by builder fees." card={(row) => <PhoneCard head={<span className="mono">{truncateAddress(row.address)}</span>} values={[<CardValue key="f" label="Builder fees" value={usdText(row.builderFees)} />, <CardValue key="v" label="Volume" value={usdText(row.volume)} />, <CardValue key="m" label="Markets" value={fullCountText(row.markets)} />]} />} />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="The largest users of this builder" columns={columns} rows={rows} rowId={(row) => row.address} rowHeight={32} captureRows={10} />
        </div>
      )}
    </Panel>
  );
}

function BuilderBody({ address, initialWindow }: { address: string; initialWindow: BuilderCodesWindow }) {
  const router = useRouter();
  const pathname = usePathname();
  const [window, setWindow] = useState(initialWindow);
  const hook = useBuilderCodesBuilder(address, window);
  const base = useReadState(hook);
  const profile = base.data?.profile.data ?? null;
  const pending = profile !== null && profile.window !== window;
  const read = useMemo<BuilderRead>(() => (pending ? { ...base, data: null, isLoading: true, hasError: false } : base), [base, pending]);
  useReportReadTime(read.data?.profile.readAt ?? null);
  const go = useCallback(
    (next: BuilderCodesWindow) => {
      setWindow(next);
      router.replace(addressWith(pathname, { window: next }), { scroll: false });
    },
    [router, pathname]
  );

  const section = SECTION ? rebuiltGroup(SECTION) : undefined;
  if (!section) return null;
  const failed = read.data === null && read.hasError && !read.isLoading;
  const name = read.data?.profile.data?.name ?? null;

  // The five weeks do not depend on the window: a switch of window keeps them on screen.
  const history = base.data?.history ?? null;
  const followed = history === null || history.status !== "unavailable";
  const days = history?.data ?? null;
  const months = days?.months ?? [];
  const daily: BoardPanel[] = !followed
    ? []
    : [
        ...(days && !days.newUsers ? [] : [{ key: "new-users", kind: "mixed" as const, size: "medium" as const, node: <PhoneFold title="Is it still finding new people?" summary="New and returning users, by day"><NewUsersPanel read={base} /></PhoneFold> }]),
        // Two months are not a curve: the days above say more.
        ...(days && months.length < 3 ? [] : [{ key: "months", kind: "mixed" as const, size: "medium" as const, node: <PhoneFold title="When was its best month?" summary="Builder fees by month since its first day"><MonthsPanel read={base} /></PhoneFold> }]),
        { key: "per-user", kind: "chart", node: <PhoneFold title="How much does it make per user?" summary="Builder fees per user, by day"><PerUserDayPanel read={base} /></PhoneFold> },
        ...(days && !days.volume ? [] : [{ key: "price", kind: "chart" as const, node: <PhoneFold title="Did it change its price?" summary="Builder fees over volume, by day"><PriceDayPanel read={base} /></PhoneFold> }]),
      ];
  const rows: BoardRow[] = [
    { panels: [{ key: "profile", kind: "figures", node: <ProfilePanel read={read} window={window} onWindow={go} /> }] },
    // An address whose files are not read is one line in every view.
    { panels: [{ key: "history", kind: "mixed", size: "wide", node: followed ? <PhoneFold title={HISTORY_TITLE} summary={historySummary(days)}><HistoryPanel read={base} /></PhoneFold> : <HistoryPanel read={base} /> }] },
    { variant: "halves", panels: daily },
    {
      variant: "halves",
      align: "start",
      panels: [
        { key: "markets", kind: "mixed", size: "medium", node: <PhoneFold title="What do its users trade?" summary="Its markets by builder fees"><MarketsPanel read={read} window={window} /></PhoneFold> },
        { key: "users", kind: "mixed", size: "medium", node: <PhoneFold title="One whale or many users?" summary="Its largest users by builder fees"><UsersPanel read={read} /></PhoneFold> },
      ],
    },
  ];

  const crumb = (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[14px] leading-5">
      <Link href="/builder-codes/builders" className="focus-ring rounded-control text-text-secondary hover:text-text-primary">
        Builders
      </Link>
      <span aria-hidden className="text-text-tertiary">/</span>
      {name ? <BuilderCell row={{ address, name }} page={false} /> : <span className="mono text-text-secondary">{truncateAddress(address)}</span>}
      {name?.text && <span className="text-[12px] text-text-tertiary">name: the builder code registered for this address</span>}
    </div>
  );

  return (
    <>
      <SectionHeader section={section} title="Builder codes" photo={PERPETUALS_PHOTO} activeHref="/builder-codes/builders" />
      <ScreenOnly>
        <PanelStack>
          {crumb}
          {failed ? (
            <StatusLine title="This builder could not be read" action={{ label: "Retry", onClick: read.refetch }}>
              The builder did not come back. It is asked again by itself.
            </StatusLine>
          ) : (
            <PanelBoard rows={rows} />
          )}
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {crumb}
          {read.data ? <BuilderCodesBuilderReport data={read.data} onRetry={read.refetch} /> : <ReportWaiting failed={failed} onRetry={read.refetch} loadingText="Reading the builder" />}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of one builder, `/builder-codes/builders/<address>`, opened on the window of the address (`?window=30d`). */
export function BuilderCodesBuilderPage({ initialView, initialShow, address, initialWindow }: { initialView: ViewMode; initialShow: PanelView; address: string; initialWindow: BuilderCodesWindow }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <BuilderBody address={address} initialWindow={initialWindow} />
    </ViewModeProvider>
  );
}
