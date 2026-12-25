"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure, formatPoints, compactHype } from "@/lib/formatters/numberFormatting";
import { useHip3DexEvents, useHip3DexHistory, useHip3DexRegistrations, useHip3DexTraders, type Hip3DexEvent, type Hip3DexMarketRow, type Hip3DexPage, type Hip3DexRegistrationRow, type Hip3DexTrader } from "@/services/hip3";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { useReportedRead } from "../../../perpetuals/market/reads";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { createSourceList, readNote, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { dateText, pctText, signedBpText } from "../../shared/labels";
import { CAUSE_TEXT, EVENT_KIND_TEXT, eventChange } from "../labels";
import { MarketLink } from "../MarketLink";
import { liveByOi, oldestReadAt, recordedSince } from "../model";
import { buildDexReport, type DexChapter } from "./model";

/** The recorded days of the figure beside the findings. */
const OPENING_DAYS = 14;

const usd = (value: number | null, reason = "This figure is not read") => (value === null ? <NoData reason={reason} /> : formatUsdFigure(value));
const chapterNote = (text: string, sources: readonly number[]) => `${text} Source${sources.length > 1 ? "s" : ""} ${sources.join(" and ")}.`;
const nameOf = (market: string) => market.slice(market.indexOf(":") + 1);
const signed = (value: number) => `${value < 0 ? "-" : ""}${formatUsdFigure(Math.abs(value))}`;

/** The top traders, written for a narrow column: the Realised column leaves first. */
function TradersTable({ rows }: { rows: readonly Hip3DexTrader[] }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = useMemo(() => {
    const list: FitColumn<Hip3DexTrader>[] = [
      { id: "rank", header: "#", width: "32px", need: 32, fold: 0, numeric: true, cell: (row) => row.rank },
      { id: "trader", header: "Trader", width: track(190, true), need: 190, fold: 0, cell: (row) => (row.zeroAddress ? <span title="The null address is not a wallet">Null address</span> : <Wallet address={row.address} />) },
      { id: "volume", header: "Volume", width: track(80), need: 80, fold: 0, numeric: true, cell: (row) => formatUsdFigure(row.volumeUsd) },
      { id: "pnl", header: "Realised", width: track(84), need: 84, fold: 1, numeric: true, cell: (row) => signed(row.realizedPnlUsd) },
    ];
    return fitColumns(list, boxWidth);
  }, [boxWidth]);
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption="The top traders by volume" columns={columns} rows={rows} rowId={(row) => `${row.rank}-${row.address}`} rowHeight={30} />
    </div>
  );
}

/** The journal of changes: three columns when the column is wide enough, else the from and to sits under the change. */
function ChangesTable({ rows }: { rows: readonly Hip3DexEvent[] }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const narrow = boxWidth > 0 && boxWidth < 560;
  const what = (row: Hip3DexEvent) => `${EVENT_KIND_TEXT[row.kind]}${row.market !== null ? `, ${nameOf(row.market)}` : ""}`;
  const fromTo = (row: Hip3DexEvent) => eventChange(row) ?? <NoData reason="The journal keeps no value for this change" />;
  const time = (row: Hip3DexEvent) => `${formatUtcDay(row.time)}, ${formatUtcClock(row.time)}`;
  const columns: DataTableColumn<Hip3DexEvent>[] = narrow
    ? [
        { id: "time", header: "First seen, UTC", width: "minmax(104px,auto)", cell: time },
        {
          id: "kind",
          header: "Change",
          width: "minmax(0,1fr)",
          cell: (row) => (
            <span className="flex min-w-0 flex-col leading-4">
              <span className="truncate">{what(row)}</span>
              <span className="text-text-secondary">{fromTo(row)}</span>
            </span>
          ),
        },
      ]
    : [
        { id: "time", header: "First seen, UTC", width: "minmax(124px,auto)", cell: time },
        { id: "kind", header: "Change", width: "minmax(0,1fr)", cell: what },
        { id: "change", header: "From and to", width: "minmax(112px,auto)", cell: fromTo },
      ];
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption="The latest changes" columns={columns} rows={rows} rowId={(row) => `${row.time}-${row.kind}-${row.market ?? ""}`} rowHeight={narrow ? 38 : 30} />
    </div>
  );
}

/**
 * The attempts to register a market, written for a column as narrow as the Report's: the gas column leaves first; on a
 * phone the result sits under the market, so a long cause is never cut.
 */
function RegistrationsTable({ rows }: { rows: readonly Hip3DexRegistrationRow[] }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const narrow = boxWidth > 0 && boxWidth < 420;
  const columns = useMemo(() => {
    const time = (row: Hip3DexRegistrationRow) => `${formatUtcDay(row.time)}, ${formatUtcClock(row.time)}`;
    const market = (row: Hip3DexRegistrationRow) => (row.dex === null ? row.market : <MarketLink id={row.market} />);
    const result = (row: Hip3DexRegistrationRow) => (row.status === "ok" ? "Registered" : row.cause === null ? "Failed" : CAUSE_TEXT[row.cause]);
    if (narrow) {
      const list: DataTableColumn<Hip3DexRegistrationRow>[] = [
        { id: "time", header: "Time, UTC", width: "minmax(104px,auto)", cell: time },
        {
          id: "market",
          header: "Market and result",
          width: "minmax(0,1fr)",
          cell: (row) => (
            <span className="flex min-w-0 flex-col leading-4">
              <span className="truncate">{market(row)}</span>
              <span className="truncate text-text-secondary">{result(row)}</span>
            </span>
          ),
        },
      ];
      return list;
    }
    const list: FitColumn<Hip3DexRegistrationRow>[] = [
      { id: "time", header: "Time, UTC", width: track(104), need: 104, fold: 0, cell: time },
      { id: "market", header: "Market", width: track(70, true), need: 70, fold: 0, cell: market },
      { id: "gas", header: "Gas, HYPE", width: track(80), need: 80, fold: 1, numeric: true, cell: (row) => (row.gasAbs === null ? <NoData reason="The feed gives no gas for this attempt" /> : compactHype(row.gasAbs, { decimals: 2 })) },
      { id: "result", header: "Result", width: track(220), need: 220, fold: 0, cell: result },
    ];
    return fitColumns(list, boxWidth);
  }, [boxWidth, narrow]);
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption="The latest attempts to register a market" columns={columns} rows={rows} rowId={(row) => `${row.hash}-${row.market}`} rowHeight={narrow ? 38 : 30} />
    </div>
  );
}

interface RoleLine {
  id: string;
  role: string;
  address: string | null;
  alsoOn: readonly string[];
}

/** Who holds each role: three columns when the column is wide enough, else the other DEXs sit under the role, so nothing is cut. */
function RolesTable({ rows }: { rows: readonly RoleLine[] }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const narrow = boxWidth > 0 && boxWidth < 420;
  const holder = (row: RoleLine) => (row.address === null ? <span className="text-text-secondary">None set</span> : <Wallet address={row.address} />);
  const alsoOn = (row: RoleLine) => (row.alsoOn.length === 0 ? row.address === null ? <NoData reason="Nobody holds this role" /> : <span className="text-text-secondary">Only this DEX</span> : row.alsoOn.join(", "));
  const columns: DataTableColumn<RoleLine>[] = narrow
    ? [
        {
          id: "role",
          header: "Role, also on",
          width: "minmax(0,1fr)",
          cell: (row) => (
            <span className="flex min-w-0 flex-col leading-4">
              <span className="truncate">{row.role}</span>
              {row.address !== null && (
                <span className="truncate text-text-secondary" title={row.alsoOn.length === 0 ? undefined : row.alsoOn.join(", ")}>
                  {row.alsoOn.length === 0 ? "Only this DEX" : row.alsoOn.join(", ")}
                </span>
              )}
            </span>
          ),
        },
        { id: "address", header: "Address", width: "max-content", cell: holder },
      ]
    : [
        { id: "role", header: "Role", width: "minmax(104px,auto)", cell: (row) => row.role },
        { id: "address", header: "Address", width: "max-content", cell: holder },
        { id: "also", header: "Also on", width: "minmax(0,1fr)", cell: alsoOn },
      ];
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption="Who holds each role" columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={narrow ? 38 : 32} />
    </div>
  );
}

/**
 * The Report of the page of one DEX: the same page written on paper, from the answer the screen holds. The four lazy
 * reads (history, traders, changes, registrations) are asked when the Report opens, because the Report has no panel to
 * come near the screen. A block that was not read leaves its chapter unwritten, and every table has the columns of its
 * chapter only, so none scrolls.
 */
export function Hip3DexReport({ page, dex, onRetry }: { page: Hip3DexPage; dex: string; onRetry: () => void }) {
  const halted = page.identity.data?.status === "halted";
  const historyHook = useHip3DexHistory(dex, halted ? "all" : "30d");
  const tradersHook = useHip3DexTraders(dex);
  const eventsHook = useHip3DexEvents(dex);
  const registrationsHook = useHip3DexRegistrations(dex, "all", 1);
  const history = historyHook.data?.history ?? null;
  const traders = tradersHook.data?.traders ?? null;
  const events = eventsHook.data?.events ?? null;
  const registrations = registrationsHook.data ?? null;
  useReportedRead("history", history?.data ? history.readAt : null);
  useReportedRead("traders", traders?.data ? traders.readAt : null);
  useReportedRead("events", events?.data ? events.readAt : null);
  useReportedRead("registrations", registrations?.data ? registrations.readAt : null);

  const historyData = history?.data && history.data.series.volumeUsd.length > 0 ? history.data : null;
  const tradersRows = traders?.data?.rows ?? [];
  const eventRows = events?.data?.rows ?? [];
  const registrationRows = registrations?.data?.rows ?? [];
  const hasNullAddress = tradersRows.some((row) => row.zeroAddress);
  const model = useMemo(
    () =>
      buildDexReport(page, {
        history: historyData ? { data: historyData, range: historyData.range } : null,
        traders: tradersRows.length > 0 ? { rows: tradersRows.length, hasNullAddress, first: null } : null,
        events: events?.data && eventRows.length > 0 ? { matching: events.data.matching, since: events.data.since } : null,
        registrations: registrations?.data && registrations.data.counts.ok + registrations.data.counts.failed > 0 ? { ok: registrations.data.counts.ok, failed: registrations.data.counts.failed, firstAt: registrations.data.firstAt } : null,
      }),
    [page, historyData, tradersRows.length, hasNullAddress, events, eventRows.length, registrations],
  );
  const readAt = oldestReadAt(page);
  if (model.chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Reading the DEX" />;

  const sources = createSourceList();
  const hlSource = () => sources.cite("page", `Hyperliquid, the markets, caps, settings and roles of the DEX${readNote(page.markets.readAt)}.`);
  const feesSource = () => sources.cite("fees", `HypeDexer, fees and trades${readNote(page.ribbon.readAt)}.`);
  const historySource = () => sources.cite("history", `Liquid Terminal, the daily table of the DEXs${readNote(history?.readAt)}.`);
  const tradersSource = () => sources.cite("traders", `HypeDexer, top traders of the DEX${readNote(traders?.readAt)}.`);
  const eventsSource = () => sources.cite("events", `Liquid Terminal, the journal of changes${readNote(events?.readAt)}.`);
  const registrationsSource = () => sources.cite("registrations", `Liquid Terminal, record of the market registrations${readNote(registrations?.readAt)}.`);
  const counters = { figure: 0, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;

  const identity = page.identity.data;
  const ribbon = page.ribbon.data;
  const caps = page.caps.data;
  const oracle = page.oracle.data;
  const roles = page.roles.data;
  const markets = page.markets.data?.rows ?? [];

  const days = historyData ? historyData.days.map((day, index) => ({ day, volume: historyData.series.volumeUsd[index] ?? null, oi: historyData.series.oiUsd[index] ?? null })).filter((row) => row.day !== historyData.incomplete?.day) : [];

  // The figure beside the findings: the volume of the latest recorded days. A DEX that traded on none of them has no figure.
  const opening = days.slice(-OPENING_DAYS);
  const highest = Math.max(0, ...opening.map((row) => row.volume ?? 0));
  const openingFigure =
    opening.length > 1 && highest > 0 ? (
      <ReportFigure label={label("figure")} caption={`Volume per day, the last ${formatCount(opening.length)} recorded days`} note={chapterNote("The rolling 24 hours at 23:00 UTC of each day; the day in progress is left out.", [historySource()])}>
        <RankBar
          caption="Volume per recorded day"
          head={["Day, UTC", "", "Volume"]}
          max={highest}
          rows={opening.map((row) => ({ id: row.day, label: <span className="whitespace-nowrap">{dateText(row.day)}</span>, segments: row.volume ? [{ value: row.volume, tone: "hip3" as const }] : [], value: usd(row.volume, "The table has no reading for this day") }))}
        />
      </ReportFigure>
    ) : undefined;

  const draw = (chapter: DexChapter): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "now": {
        if (!ribbon || !identity) return null;
        type Line = { id: string; measure: string; value: ReactNode };
        const lines: Line[] = [
          { id: "volume", measure: "Volume, 24 hours", value: usd(ribbon.volumeUsd) },
          { id: "oi", measure: "Open interest", value: usd(ribbon.oiUsd) },
          { id: "markets", measure: "Live markets", value: `${formatCount(identity.marketsLive)} of ${formatCount(identity.marketsListed)}` },
          { id: "fees", measure: "Fees, 24 hours", value: usd(ribbon.feesUsd) },
          { id: "stake", measure: "Stake, HYPE", value: ribbon.stake === null ? <NoData reason="The stake of the deployer is not read" /> : formatCount(Math.round(ribbon.stake.delegatedHype)) },
          { id: "registrations", measure: "Markets registered", value: ribbon.registrations === null ? <NoData reason="The registrations are not read" /> : formatCount(ribbon.registrations.registered) },
        ];
        const columns: DataTableColumn<Line>[] = [
          { id: "measure", header: "Measure", width: "minmax(0,1fr)", cell: (row) => row.measure },
          { id: "value", header: "Value", width: "minmax(96px,auto)", numeric: true, cell: (row) => row.value },
        ];
        return { label: label("table"), caption: "The DEX in six measures", note: chapterNote("Volume is the rolling 24 hours.", [hlSource(), feesSource()]), figure: <DataTable caption="The DEX in six measures" columns={columns} rows={lines} rowId={(row) => row.id} rowHeight={30} /> };
      }
      case "history": {
        if (!historyData) return null;
        const recent = days.slice(-10).reverse();
        const columns: DataTableColumn<(typeof recent)[number]>[] = [
          { id: "day", header: "Day, UTC", width: "minmax(0,1fr)", cell: (row) => dateText(row.day) },
          { id: "volume", header: "Volume", width: "minmax(88px,auto)", numeric: true, cell: (row) => usd(row.volume, "The table has no reading for this day") },
          { id: "oi", header: "Open interest", width: "minmax(96px,auto)", numeric: true, cell: (row) => usd(row.oi, "The table has no reading for this day") },
        ];
        const since = recordedSince(historyData);
        return {
          label: label("table"),
          caption: "The latest recorded days",
          note: chapterNote(`Volume is the rolling 24 hours at 23:00 UTC; open interest is its value then. The day in progress is left out.${since ? ` The table begins on ${dateText(since)}.` : ""}`, [historySource()]),
          figure: <DataTable caption="The latest recorded days" columns={columns} rows={recent} rowId={(row) => row.day} rowHeight={30} />,
        };
      }
      case "caps": {
        if (!caps) return null;
        const near = caps.marketCaps.nearest.slice(0, 8);
        if (near.length === 0) return null;
        return {
          label: label("figure"),
          caption: "Share of its own cap used, the nearest markets",
          note: chapterNote("Open interest of a market over its own cap.", [hlSource()]),
          figure: (
            <>
              <RankBar caption="Open interest cap used by market" head={["Market", "", "Used"]} max={100} rows={near.map((row) => ({ id: row.market, label: <MarketLink id={row.market} />, segments: [{ value: row.usedPct, tone: "hip3" as const }], value: pctText(row.usedPct / 100) }))} />
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
                <Legend items={[{ label: "HIP-3", tone: "hip3" }]} />
              </div>
            </>
          ),
        };
      }
      case "markets": {
        const rows = liveByOi(markets).slice(0, 10);
        if (rows.length === 0) return null;
        const columns: DataTableColumn<Hip3DexMarketRow>[] = [
          { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketLink id={row.id} /> },
          { id: "volume", header: "Volume", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.volumeUsd) },
          { id: "oi", header: "Open int.", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
          { id: "used", header: "Cap used", width: "minmax(64px,auto)", numeric: true, cell: (row) => (row.capUsedPct === null ? <NoData reason="This market has no cap of its own" /> : pctText(row.capUsedPct / 100)) },
        ];
        return { label: label("table"), caption: "The live markets with the most open interest", note: chapterNote("24 hour volume and open interest in dollars.", [hlSource()]), figure: <DataTable caption="The live markets with the most open interest" columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={30} /> };
      }
      case "oracle": {
        if (!oracle || oracle.widest.length === 0) return null;
        type Line = (typeof oracle.widest)[number];
        const columns: DataTableColumn<Line>[] = [
          { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketLink id={row.market} /> },
          { id: "gap", header: "Mark to oracle, bp", width: "minmax(112px,auto)", numeric: true, cell: (row) => signedBpText(row.gapBp) },
          { id: "oi", header: "Open int.", width: "minmax(80px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
        ];
        return { label: label("table"), caption: "The widest gaps between mark and oracle", note: chapterNote(`A positive gap means the mark is above its oracle. The weighted average is ${oracle.weighted.head === null ? "not read" : `${formatPoints(oracle.weighted.head)} bp`}.`, [hlSource()]), figure: <DataTable caption="The widest gaps between mark and oracle" columns={columns} rows={oracle.widest} rowId={(row) => row.market} rowHeight={30} /> };
      }
      case "roles": {
        if (!roles) return null;
        const lines: RoleLine[] = [
          { id: "deployer", role: "Deployer", address: roles.deployer?.address ?? null, alsoOn: roles.deployer?.alsoOn ?? [] },
          { id: "fee", role: "Fee recipient", address: roles.feeRecipient?.address ?? null, alsoOn: roles.feeRecipient?.alsoOn ?? [] },
          { id: "oracle", role: "Oracle updater", address: roles.oracleUpdater?.address ?? null, alsoOn: roles.oracleUpdater?.alsoOn ?? [] },
          ...roles.subDeployers.map((holder) => ({ id: `sub-${holder.address}`, role: "Sub-deployer", address: holder.address, alsoOn: holder.alsoOn })),
        ];
        return { label: label("table"), caption: "Who holds each role", note: chapterNote("A role nobody holds is None set.", [hlSource()]), figure: <RolesTable rows={lines} /> };
      }
      case "registrations": {
        const rows = registrationRows.slice(0, 10);
        if (rows.length === 0) return null;
        return { label: label("table"), caption: "The latest attempts to register a market", note: chapterNote("A failed attempt gives its cause in place of the result.", [registrationsSource()]), figure: <RegistrationsTable rows={rows} /> };
      }
      case "traders": {
        const rows = tradersRows.slice(0, 10);
        if (rows.length === 0) return null;
        return { label: label("table"), caption: "The top traders by volume", note: chapterNote("Over a rolling window the provider does not publish.", [tradersSource()]), figure: <TradersTable rows={rows} /> };
      }
      case "changes": {
        const rows = eventRows.slice(0, 10);
        if (rows.length === 0) return null;
        return { label: label("table"), caption: "The latest changes", note: chapterNote("Times are when the service first saw the change.", [eventsSource()]), figure: <ChangesTable rows={rows} /> };
      }
    }
  };

  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="HIP-3 · DEX"
        title={model.title}
        deck={model.deck}
        readAt={new Date(readAt)}
        findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
        figure={openingFigure}
        sources={sources.list()}
      >
        {drawn.map(({ chapter, figure }, index) => (
          <div key={chapter.id}>
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <section aria-label="Method" className="mt-10 grid grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
          <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Method</h3>
          <div className="col-start-2 max-w-[72ch] space-y-3 text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">
            {model.method.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
