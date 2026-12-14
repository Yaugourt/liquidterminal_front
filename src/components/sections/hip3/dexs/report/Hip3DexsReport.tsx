"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3DexRow, Hip3Dexs } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { createSourceList, readNote, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { DexTags } from "../../shared/DexTags";
import { collateralText, dateText, pctText } from "../../shared/labels";
import { feeScaleText, hypeText, monthYear, rolesText } from "../labels";
import { activeDexes, dexTitle, deployerRows, growthFigures, growthTable, sharedRows, sinceOf, statusByDex, type DeployerRow, type GrowthTableLine, type SharedRow } from "../model";
import { buildDexsReport, capRanking, reportReadAt, type DexsChapter } from "./model";

const usd = (value: number | null) => (value === null ? <NoData reason="This figure is not read" /> : formatUsdFigure(value));
const HIP3_LEGEND = (
  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
    <Legend items={[{ label: "HIP-3", tone: "hip3" }]} />
  </div>
);

/** The DEX of a row of a table on paper: its code, and its full name under it. */
function DexCell({ row }: { row: Hip3DexRow }) {
  return (
    <span className="flex min-w-0 flex-col" title={dexTitle(row)}>
      <span className="mono truncate leading-[18px]">{row.dex}</span>
      {row.fullName !== null && row.fullName !== row.dex && <span className="truncate text-[12px] leading-4 text-text-secondary">{row.fullName}</span>}
    </span>
  );
}

const chapterNote = (text: string, sources: readonly number[]) => `${text} Source${sources.length > 1 ? "s" : ""} ${sources.join(" and ")}.`;

/**
 * The Report of the HIP-3 DEXs tab: the same page written on paper, from the answer the screen already holds (no second
 * read). The title is the strongest finding, the contents list the findings, each chapter has its table, then the method
 * and the numbered sources with their read times. A block that was not read leaves its chapter unwritten. Every table
 * has the columns of its chapter only, so none scrolls: the status, the collateral and the first market of a DEX are
 * said under its name.
 */
export function Hip3DexsReport({ data, onRetry }: { data: Hip3Dexs; onRetry: () => void }) {
  const model = useMemo(() => buildDexsReport(data), [data]);
  const readAt = reportReadAt(data);
  if (model.chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No HIP-3 DEX to report" />;

  const sources = createSourceList();
  const registrySource = () => sources.cite("registry", `Hyperliquid, perpetual contexts, settings and caps of each HIP-3 DEX${readNote(data.registry.readAt)}.`);
  const registrationsSource = () => sources.cite("registrations", "Liquid Terminal, record of the market registrations, for the date of the first market of each DEX.");
  const growthSource = () => sources.cite("growth", `Hyperliquid, growth mode and fee scale of every market${readNote(data.growth.readAt)}.`);
  const stakeSource = () => sources.cite("stake", `Hyperliquid, HYPE delegated by each deployer address${readNote(data.stake.readAt)}.`);
  const addressesSource = () => sources.cite("addresses", `Hyperliquid, the roles of each DEX${readNote(data.addresses.readAt)}.`);
  const counters = { figure: 1, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;

  const rows = data.registry.data?.rows ?? [];
  const active = activeDexes(rows);
  const caps = capRanking(data);
  const growth = data.growth.data;
  const growthTotal = growth ? growthFigures(growth) : null;
  const deployers: DeployerRow[] = data.stake.data ? deployerRows(data.stake.data, statusByDex(rows)) : [];
  const shared: SharedRow[] = data.addresses.data ? sharedRows(data.addresses.data) : [];

  const draw = (chapter: DexsChapter): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "registry": {
        const who: DataTableColumn<Hip3DexRow>[] = [
          { id: "dex", header: "DEX", width: "minmax(124px,1fr)", cell: (row) => <DexCell row={row} /> },
          { id: "status", header: "Status", width: "minmax(56px,auto)", cell: (row) => (row.status === "active" ? "Active" : <span className="text-text-secondary">Halted</span>) },
          { id: "collateral", header: "Collateral", width: "minmax(70px,auto)", cell: (row) => (row.collateral === null ? <NoData reason="The collateral of this DEX is not read" /> : collateralText(row.collateral).text) },
          { id: "since", header: "Since", width: "minmax(64px,auto)", numeric: true, cell: (row) => { const since = sinceOf(row); return since === null ? <NoData reason="No market of this DEX is on record as registered" /> : <span title={dateText(since)}>{monthYear(since)}</span>; } },
        ];
        const trade: DataTableColumn<Hip3DexRow>[] = [
          { id: "dex", header: "DEX", width: "minmax(124px,1fr)", cell: (row) => <DexCell row={row} /> },
          { id: "markets", header: "Live markets", width: "minmax(84px,auto)", numeric: true, cell: (row) => `${formatCount(row.markets.live)} of ${formatCount(row.markets.listed)}` },
          { id: "volume", header: "24h volume", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.volumeUsd) },
          { id: "oi", header: "Open int.", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
        ];
        return {
          label: label("table"),
          caption: "The DEXs of the registry, and what each trades",
          note: chapterNote("An active DEX has a tradable market. Since: month of the first market registered on the DEX. Live markets of the markets listed.", [registrySource(), registrationsSource()]),
          figure: (
            <div className="space-y-6">
              <DataTable caption="The DEXs of the registry" columns={who} rows={rows} rowId={(row) => row.dex} rowHeight={38} isDimmed={(row) => row.status === "halted"} />
              <DataTable caption="What each DEX trades" columns={trade} rows={rows} rowId={(row) => `trade:${row.dex}`} rowHeight={38} isDimmed={(row) => row.status === "halted"} />
            </div>
          ),
        };
      }
      case "cap": {
        const columns: DataTableColumn<Hip3DexRow>[] = [
          { id: "dex", header: "DEX", width: "minmax(40px,1fr)", cell: (row) => <span className="mono">{row.dex}</span> },
          { id: "cap", header: "Cap", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.cap?.totalUsd ?? null) },
          { id: "oi", header: "Open int.", width: "minmax(72px,auto)", numeric: true, cell: (row) => usd(row.oiUsd) },
          { id: "used", header: "Used", width: "minmax(56px,auto)", numeric: true, cell: (row) => (row.cap?.usedPct == null ? <NoData reason="This DEX has no open interest cap" /> : pctText(row.cap.usedPct / 100)) },
          {
            id: "fullest",
            header: "Fullest market",
            width: "minmax(100px,auto)",
            cell: (row) =>
              row.fullestMarket === null ? (
                <NoData reason="No live market of this DEX has a cap of its own" />
              ) : (
                <span className="flex flex-col">
                  <span className="whitespace-nowrap leading-[18px]">{`${row.fullestMarket.market.slice(row.fullestMarket.market.indexOf(":") + 1)} ${pctText(row.fullestMarket.usedPct / 100)}`}</span>
                  <span className="whitespace-nowrap text-[12px] leading-4 text-text-secondary">{`${formatCount(row.marketsOverHalf ?? 0)} above half`}</span>
                </span>
              ),
          },
        ];
        return {
          label: label("table"),
          caption: "Open interest against the cap of each active DEX",
          note: chapterNote("Used: open interest of the DEX over its total cap. Fullest market: open interest over the cap of that market, among the live markets that have a cap of their own; above half counts the live markets that have used at least half of theirs.", [registrySource()]),
          figure: <DataTable caption="Open interest against the cap of each active DEX" columns={columns} rows={caps} rowId={(row) => row.dex} rowHeight={38} />,
        };
      }
      case "growth": {
        if (!growth || !growthTotal) return null;
        type Line = GrowthTableLine;
        const lines: Line[] = growthTable(growth);
        const count = (value: number | null) => (value === null ? <NoData reason="The growth mode of this DEX's markets is not read" /> : formatCount(value));
        const columns: DataTableColumn<Line>[] = [
          { id: "dex", header: "DEX", width: "minmax(56px,1fr)", cell: (row) => (row.total ? <b className="font-semibold">{row.dex}</b> : <span className="mono">{row.dex}</span>) },
          { id: "growth", header: "Growth", width: "minmax(56px,auto)", numeric: true, cell: (row) => count(row.growth) },
          { id: "standard", header: "Standard", width: "minmax(64px,auto)", numeric: true, cell: (row) => count(row.standard) },
          { id: "volume", header: "Growth volume", width: "minmax(100px,auto)", numeric: true, cell: (row) => (row.volumeShare === null ? <NoData reason="This DEX has no volume to share" /> : pctText(row.volumeShare)) },
          { id: "fee", header: "Fee scale", width: "minmax(84px,auto)", numeric: true, cell: (row) => (feeScaleText(row.feeScale) ?? <NoData reason="The fee scale of this DEX is not read" />) },
        ];
        return {
          label: label("table"),
          caption: "Growth mode and fee scale, live markets of the active DEXs",
          note: chapterNote("Growth volume: share of the 24 hour volume of the DEX in growth mode. Fee scale: the lowest and highest scale among the listed markets of the DEX.", [growthSource()]),
          figure: <DataTable caption="Growth mode and fee scale of the active DEXs" columns={columns} rows={lines} rowId={(row) => row.dex} rowHeight={30} />,
        };
      }
      case "stake": {
        const columns: DataTableColumn<DeployerRow>[] = [
          { id: "address", header: "Deployer", width: "max-content", cell: (row) => <Wallet address={row.address} /> },
          { id: "dexes", header: "DEXs", width: "minmax(88px,1fr)", cell: (row) => <DexTags dexes={row.dexes} /> },
          { id: "stake", header: "Delegated", width: "minmax(72px,auto)", numeric: true, cell: (row) => (row.stake === null ? <NoData reason="The stake of this deployer is not read yet" /> : hypeText(row.stake.delegatedHype, 2)) },
          { id: "leaving", header: "Leaving", width: "minmax(60px,auto)", numeric: true, cell: (row) => (row.stake === null ? <NoData reason="The stake of this deployer is not read yet" /> : hypeText(row.stake.pendingWithdrawalHype)) },
        ];
        return {
          label: label("table"),
          caption: "Delegated stake by deployer address",
          note: chapterNote("Delegated: HYPE delegated by the deployer address, the undelegated balance is not counted. Leaving: HYPE in pending withdrawals. What a halted DEX is required to keep staked is not documented.", [stakeSource()]),
          figure: <DataTable caption="Delegated stake by deployer address" columns={columns} rows={deployers} rowId={(row) => row.address} rowHeight={30} />,
        };
      }
      case "addresses": {
        const columns: DataTableColumn<SharedRow>[] = [
          { id: "address", header: "Address", width: "max-content", cell: (row) => <Wallet address={row.address} /> },
          { id: "role", header: "Role and permissions", width: "minmax(104px,1fr)", cell: (row) => <span className="block whitespace-normal leading-[18px]">{row.permissions ? `${rolesText(row.roles)}: ${row.permissions}` : rolesText(row.roles)}</span> },
          { id: "dexes", header: "DEXs", width: "minmax(72px,auto)", cell: (row) => <DexTags dexes={row.dexes} /> },
        ];
        return {
          label: label("table"),
          caption: "Addresses that serve more than one DEX",
          note: chapterNote(`All roles of the registry: deployer, fee recipient, oracle updater and sub-deployer; after the colon, what a sub-deployer may do. ${formatCount(data.addresses.data?.distinct ?? 0)} addresses in all.`, [addressesSource()]),
          figure: <DataTable caption="Addresses that serve more than one DEX" columns={columns} rows={shared} rowId={(row) => row.address} rowHeight={38} />,
        };
      }
    }
  };

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  const titleFigure =
    caps.length > 0 ? (
      <ReportFigure label="Figure 1" caption="Share of the open interest cap used, active DEXs" note={chapterNote("Open interest of the DEX over its total open interest cap.", [registrySource()])}>
        <RankBar
          caption="Open interest cap used by active DEX"
          head={["DEX", "", "Used"]}
          max={100}
          rows={caps.map((row) => ({ id: row.dex, label: <span className="mono">{row.dex}</span>, segments: [{ value: row.cap?.usedPct ?? 0, tone: "hip3" as const }], value: pctText((row.cap?.usedPct ?? 0) / 100) }))}
        />
        {HIP3_LEGEND}
      </ReportFigure>
    ) : active.length > 0 ? (
      <ReportFigure label="Figure 1" caption="The active DEXs by 24 hour volume" note={chapterNote("Live markets only.", [registrySource()])}>
        <RankBar
          caption="Active HIP-3 DEXs by 24 hour volume"
          head={["DEX", "", "24h volume", "Share"]}
          rows={active.map((row) => ({ id: row.dex, label: <span className="mono">{row.dex}</span>, segments: [{ value: row.volumeUsd ?? 0, tone: "hip3" as const }], value: usd(row.volumeUsd), share: row.volumeShare === null ? undefined : pctText(row.volumeShare) }))}
        />
        {HIP3_LEGEND}
      </ReportFigure>
    ) : undefined;

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="HIP-3 · DEXs"
        title={model.title}
        deck={model.deck}
        readAt={new Date(readAt)}
        findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
        figure={titleFigure}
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
