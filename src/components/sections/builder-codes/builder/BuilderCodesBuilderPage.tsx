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
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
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
import { BuilderCell } from "../shared/BuilderCell";
import { countText, fullCountText, reasonText, usdText, WINDOW_TEXT } from "../shared/labels";
import { HistoryPanel } from "./HistoryPanel";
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

/** The builder's markets as the data source lists them, each with its part of the builder's own fees. */
function MarketsPanel({ read, window }: { read: BuilderRead; window: BuilderCodesWindow }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, (answer: BuilderCodesBuilder) => answer.markets, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const data = read.data?.markets.data ?? null;
  const rows = useMemo(() => data?.rows ?? [], [data]);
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
      title="Markets"
      suffix={data ? `${fullCountText(rows.length)} of ${fullCountText(data.total)} listed` : `last ${WINDOW_TEXT[window]}`}
      legend={<Legend items={[{ label: "Listed by the data source, by builder fees" }, { label: "Share: part of this builder's fees" }]} />}
      emptyLabel="No market"
      skeletonSize={8}
      {...state}
    >
      {phone && rows.length === 0 ? null : phone ? (
        <PhoneCards rows={rows} rowId={(row) => row.coin} title="Markets" description="The markets of this builder." card={(row) => <PhoneCard head={<span className="mono">{row.coin}</span>} values={[<CardValue key="f" label="Builder fees" value={usdText(row.builderFees)} />, <CardValue key="s" label="Share" value={reasoned(row.shareOfBuilderFees, pctText)} />, <CardValue key="v" label="Volume" value={usdText(row.volume)} />]} />} />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="The markets of this builder" columns={columns} rows={rows} rowId={(row) => row.coin} rowHeight={32} pageSize={12} captureRows={12} />
        </div>
      )}
    </Panel>
  );
}

/** The builder's largest users by builder fees, as the data source ranks them. */
function UsersPanel({ read }: { read: BuilderRead }) {
  const phone = useIsPhone();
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
    <Panel id="builder-codes-builder-users" title="Largest users" suffix={data ? `top ${fullCountText(data.limit)} by builder fees` : "by builder fees"} legend={<Legend items={[{ label: "Ranked by the data source" }]} />} emptyLabel="No user" skeletonSize={10} {...state}>
      {phone && rows.length === 0 ? null : phone ? (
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
      router.replace(`${pathname}?window=${next}`, { scroll: false });
    },
    [router, pathname]
  );

  const section = SECTION ? rebuiltGroup(SECTION) : undefined;
  if (!section) return null;
  const failed = read.data === null && read.hasError && !read.isLoading;
  const name = read.data?.profile.data?.name ?? null;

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
            <>
              <PanelRow variant="full">
                <ProfilePanel read={read} window={window} onWindow={go} />
              </PanelRow>
              {/* The five weeks do not depend on the window: a switch of window keeps them on screen. */}
              <HistoryPanel read={base} />
              <PanelRow variant="halves" className="items-start">
                <MarketsPanel read={read} window={window} />
                <UsersPanel read={read} />
              </PanelRow>
            </>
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
export function BuilderCodesBuilderPage({ initialView, address, initialWindow }: { initialView: ViewMode; address: string; initialWindow: BuilderCodesWindow }) {
  return (
    <ViewModeProvider initial={initialView}>
      <BuilderBody address={address} initialWindow={initialWindow} />
    </ViewModeProvider>
  );
}
