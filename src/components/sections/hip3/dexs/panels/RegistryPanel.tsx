"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { BAR_TONE_CLASS } from "@/components/socle/tones";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdFigure, truncateAddress } from "@/lib/formatters/numberFormatting";
import type { Hip3DexRow, Hip3Dexs } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { DexSwatch } from "../../shared/DexSwatch";
import { perpetualsDoor } from "../../shared/doors";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { collateralText, dateText, pctText } from "../../shared/labels";
import { CollateralValue } from "../../shared/CollateralValue";
import type { DexPalette } from "../../shared/palette";
import { dexPath } from "../../dex/model";
import { feeScaleText, hypeText, monthYear } from "../labels";
import { activeDexes, columnEmpty, dexTitle, fullestCap, sinceOf } from "../model";
import type { Hip3DexsRead } from "../read";

const pick = (answer: Hip3Dexs) => answer.registry;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
const isEmpty = (data: { rows: readonly Hip3DexRow[] }) => data.rows.length === 0;

/** A DEX in a row: its colour (the one of the Overview), its code, and its full name under it; a link to the page of the DEX. */
function DexName({ row, palette, withName = true }: { row: Hip3DexRow; palette: DexPalette; withName?: boolean }) {
  return (
    <Link href={dexPath(row.dex)} className="focus-ring group/dx inline-flex min-w-0 items-center gap-2 rounded-[2px] text-inherit" title={dexTitle(row)}>
      <DexSwatch className={palette.of(row.dex).swatch} />
      <span className="flex min-w-0 flex-col">
        <span className="mono truncate leading-[18px] group-hover/dx:underline group-hover/dx:decoration-text-tertiary group-hover/dx:underline-offset-[3px]">{row.dex}</span>
        {withName && row.fullName !== null && row.fullName !== row.dex && <span data-capture-hide className="truncate text-[12px] leading-4 text-text-secondary">{row.fullName}</span>}
      </span>
    </Link>
  );
}

const usdCell = (value: number | null) => (value === null ? <NoData reason="This figure is not read" /> : formatUsdFigure(value));

/** How much of its cap a DEX has used: a short gauge and the share. A DEX with no cap read has a dash and no bar, never an empty gauge. */
function CapCell({ row }: { row: Hip3DexRow }) {
  const used = row.cap?.usedPct;
  if (used == null) return <NoData reason={row.cap === null ? "The open interest cap of this DEX is not read" : "This DEX has no open interest cap"} />;
  return (
    <span className="inline-flex items-center gap-2" title={`Open interest cap of ${row.fullName ?? row.dex}: ${formatUsdFigure(row.cap?.totalUsd)}`}>
      <span aria-hidden className="relative h-1.5 w-14 shrink-0 overflow-hidden rounded-[1px] bg-surface-3">
        <i data-bar data-value={used} className={`absolute inset-y-0 left-0 block rounded-[1px] ${BAR_TONE_CLASS.hip3}`} style={{ width: `${used > 0 ? Math.max(2, Math.min(100, used)) : 0}%` }} />
      </span>
      {pctText(used / 100)}
    </span>
  );
}

const stakeCell = (row: Hip3DexRow) => (row.stakeHype === null ? <NoData reason="The stake of this deployer is not read" /> : hypeText(row.stakeHype));

/** Why a DEX has no fee scale or no growth figure: the metas copy gave none. */
const NO_METAS = "The settings of this DEX's markets are not read";

/**
 * Every DEX of the registry in one table, the heart of the tab: who it is, whether it trades, how much, how full its
 * cap is, how it is set and who stands behind it. The halted DEXs are hidden until asked for (they sink to the bottom
 * of every sort). The table never scrolls sideways on a desktop width: where the box is too narrow the least important
 * column is folded (the deployer first, then the date, the collateral, the fee scale, the status, the stake, the growth
 * share), and what it said stays in the row's tip, in the panels below and in the Report. A column that is unknown on
 * every row shown is folded too, instead of a dash on each line.
 */
export function RegistryPanel({ read, palette }: { read: Hip3DexsRead; palette: DexPalette }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const all = useMemo(() => read.data?.registry.data?.rows ?? [], [read.data]);
  const active = useMemo(() => activeDexes(all), [all]);
  const [choice, setChoice] = useState<"active" | "all">("active");
  // A registry where nothing trades has no active DEX to show: it shows them all.
  const shown = choice === "all" || active.length === 0 ? "all" : "active";
  const rows = shown === "all" ? all : active;
  const halted = all.length - active.length;
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const columns = useMemo(() => {
    const some = (value: (row: Hip3DexRow) => unknown) => !columnEmpty(rows, value);
    const list: Array<FitColumn<Hip3DexRow> | false> = [
      { id: "dex", header: "DEX", width: track(112, true), need: 112, fold: 0, sortValue: (row) => row.dex, firstDirection: "asc", cell: (row) => <DexName row={row} palette={palette} /> },
      shown === "all" && { id: "status", header: "Status", width: track(70), need: 70, fold: 5, sortValue: (row) => row.status, firstDirection: "asc", cell: (row) => (row.status === "active" ? "Active" : <span className="text-text-tertiary">Halted</span>) },
      some((row) => row.collateral) && { id: "collateral", header: "Collateral", width: track(80), need: 80, fold: 9, sortValue: (row) => collateralText(row.collateral).text || null, firstDirection: "asc", cell: (row) => <CollateralValue collateral={row.collateral} /> },
      { id: "markets", header: "Markets", width: track(88), need: 88, fold: 2, numeric: true, sortValue: (row) => row.markets.live, cell: (row) => <span>{formatCount(row.markets.live)} <span className="text-text-tertiary">of {formatCount(row.markets.listed)}</span></span> },
      { id: "volume", header: "24h volume", width: track(92), need: 92, fold: 0, numeric: true, sortValue: (row) => row.volumeUsd, cell: (row) => usdCell(row.volumeUsd) },
      { id: "oi", header: "Open interest", width: track(100), need: 100, fold: 0, numeric: true, sortValue: (row) => row.oiUsd, cell: (row) => usdCell(row.oiUsd) },
      some((row) => row.cap) && { id: "cap", header: "Cap used", width: track(116), need: 116, fold: 0, numeric: true, sortValue: (row) => row.cap?.usedPct ?? null, cell: (row) => <CapCell row={row} /> },
      some((row) => row.growth) && { id: "growth", header: "Growth", width: track(74), need: 74, fold: 3, numeric: true, sortValue: (row) => row.growth?.share ?? null, cell: (row) => (row.growth === null || row.growth.share === null ? <NoData reason={NO_METAS} /> : <span title={row.growth.basis === "live" ? "Share of the live markets in growth mode" : "Share of the listed markets in growth mode (no market is live)"}>{pctText(row.growth.share)}</span>) },
      some((row) => feeScaleText(row.feeScale)) && { id: "fee", header: "Fee scale", width: track(88), need: 88, fold: 6, numeric: true, sortValue: (row) => row.feeScale?.min ?? null, cell: (row) => feeScaleText(row.feeScale) ?? <NoData reason={NO_METAS} /> },
      some((row) => row.stakeHype) && { id: "stake", header: "Stake", width: track(70), need: 70, fold: 4, numeric: true, sortValue: (row) => row.stakeHype, cell: stakeCell },
      some(sinceOf) && { id: "since", header: "Since", width: track(80), need: 80, fold: 7, numeric: true, sortValue: (row) => sinceOf(row), cell: (row) => { const since = sinceOf(row); return since === null ? <NoData reason="No market of this DEX is on record as registered" /> : <span title={dateText(since)}>{monthYear(since)}</span>; } },
      some((row) => row.deployer) && { id: "deployer", header: "Deployer", width: track(168), need: 168, fold: 8, cell: (row) => (row.deployer === null ? <NoData reason="The deployer of this DEX is not read" /> : <Wallet address={row.deployer} />) },
    ];
    return fitColumns(list.filter((column): column is FitColumn<Hip3DexRow> => column !== false), phone ? 0 : boxWidth);
  }, [rows, shown, palette, phone, boxWidth]);

  const tip = (row: Hip3DexRow) => {
    const permissions = row.subDeployers?.reduce((sum, entry) => sum + entry.addresses.length, 0) ?? null;
    return (
      <>
        <TipTitle>{dexTitle(row)}</TipTitle>
        <TipLine>
          {collateralText(row.collateral).text !== "" && <TipFigure label="Collateral" value={collateralText(row.collateral).text} />}
          {sinceOf(row) !== null && <TipFigure label="Since" value={dateText(sinceOf(row) as number)} />}
          {row.stakeHype !== null && <TipFigure label="Stake" value={`${hypeText(row.stakeHype)} HYPE`} />}
        </TipLine>
        {row.cap !== null && (
          <TipLine>
            <TipFigure label="Cap" value={formatUsdFigure(row.cap.totalUsd)} />
            {row.cap.roomUsd !== null && <TipFigure label="Room" value={formatUsdFigure(row.cap.roomUsd)} />}
          </TipLine>
        )}
        {row.fullestMarket !== null && (
          <TipLine>
            <TipFigure label="Fullest market" value={`${row.fullestMarket.market.slice(row.fullestMarket.market.indexOf(":") + 1)} ${pctText(row.fullestMarket.usedPct / 100)}`} />
            {row.marketsOverHalf !== null && <TipFigure label="Over half" value={formatCount(row.marketsOverHalf)} />}
          </TipLine>
        )}
        <TipLine>
          {row.registrations !== null && <TipFigure label="Registered" value={formatCount(row.registrations.registered)} />}
          <TipFigure label="Halted" value={`${formatCount(row.markets.halted)} markets`} />
          {permissions !== null && <TipFigure label="Sub-deployers" value={`${formatCount(permissions)} permissions`} />}
        </TipLine>
        {row.deployer !== null && (
          <TipLine>
            <TipFigure label="Deployer" value={truncateAddress(row.deployer)} />
          </TipLine>
        )}
      </>
    );
  };

  const top = fullestCap(active);
  const notes = [
    shown === "all" ? `${formatCount(all.length)} DEXs: ${formatCount(active.length)} active, ${formatCount(halted)} halted` : `${formatCount(active.length)} active DEXs shown, ${formatCount(halted)} halted hidden`,
    ...(columns.some((column) => column.id === "cap") ? ["Cap used: open interest over the DEX cap"] : all.length > 0 ? ["The DEX caps are not read"] : []),
    ...(columns.some((column) => column.id === "growth") ? ["Growth: share of live markets in growth mode"] : []),
  ];

  return (
    <Panel
      id="hip3-dexs"
      title="All DEXs"
      suffix="24h"
      control={halted > 0 ? <PanelSegment label="DEXs shown" value={shown} onChange={setChoice} options={[{ value: "active", label: `Active ${active.length}` }, { value: "all", label: `All ${all.length}` }]} /> : undefined}
      legend={<Legend items={notes.map((label) => ({ label }))} />}
      door={perpetualsDoor("Open interest")}
      capture={{
        filename: "hip3-all-dexs",
        claim: active[0] && active[0].volumeShare !== null ? `${formatCount(active.length)} of the ${formatCount(all.length)} HIP-3 DEXs are active. ${active[0].dex} holds ${pctText(active[0].volumeShare)} of the volume${top ? ` and ${top.dex} has used ${pctText(top.usedPct / 100)} of its open interest cap` : ""}.` : undefined,
      }}
      emptyLabel="No DEX in the registry"
      skeletonSize={5}
      reserveHeight={220}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.dex}
          title="All DEXs"
          description="The HIP-3 DEXs with their 24 hour volume, open interest and cap used."
          card={(row) => <PhoneCard head={<DexName row={row} palette={palette} />} values={[<CardValue key="v" label="24h volume" value={usdCell(row.volumeUsd)} />, <CardValue key="o" label="Open interest" value={usdCell(row.oiUsd)} />, <CardValue key="c" label="Cap used" value={row.cap?.usedPct == null ? <NoData reason="The open interest cap of this DEX is not read" /> : pctText(row.cap.usedPct / 100)} />]} />}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="HIP-3 DEXs" columns={columns} rows={rows} rowId={(row) => row.dex} rowHeight={38} rowTip={tip} isDimmed={(row) => row.status === "halted"} defaultSort={{ column: "volume", direction: "desc" }} captureRows={10} emptyLabel="No DEX" />
        </div>
      )}
    </Panel>
  );
}

