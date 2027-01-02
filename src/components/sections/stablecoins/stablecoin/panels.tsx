"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { DoorLink } from "@/components/socle/DoorLink";
import { Panel } from "@/components/socle/Panel";
import { ChartPart, TablePart, usePanelView } from "@/components/socle/PanelView";
import { COUNTED_SYMBOLS, type CountedSymbol, type RealSupply, type Reserve, type Stablecoin, type StablecoinIdentity, type StablecoinMarket, type StablecoinRole, type TopHolders } from "@/services/stable";
import { cn } from "@/lib/utils";
import { Address, Fig, Figs, PAGE, PEG_DOOR, ReadNotes, Remark, SPOT_LABEL, spotTokenHref, stablecoinHref, SubHead, SUPPLY_DOOR, Tag, Tile, Tiles, Val, type TileLine } from "../shared/bits";
import { FoldTable, RowName, type FoldColumn } from "../shared/FoldTable";
import { costText, countText, depthText, gapText, plural, priceText, REQUIREMENT, shareText, sizeText, unitsText, usdText } from "../shared/format";
import { setAsideText, TopHoldersTable } from "../shared/holders-table";
import { Key } from "../shared/ink";
import { orderCosts } from "../shared/charts-model";
import { reasonText } from "../shared/labels";
import { OrderCostChart } from "../shared/panels/OrderCostChart";
import type { PanelOf, StablePanelProps } from "../shared/panel";
import { PROOF_TEXT, realSupplyWalk, reserveWalk, SupplyWalk } from "../shared/SupplyWalk";
import { bidAskText, depthWord, paymentsText } from "../overview/columns";
import { SYMBOL_INK } from "../supply/panels";
import { AmountBars } from "./AmountBars";
import { openInterestSplit } from "./charts-model";

/** The line above the panels: the way back, the name, how it is counted, its contract, and the other pages. */
export function Lead({ name, symbol, identity, children }: { name: string; symbol: string | null; identity: StablecoinIdentity | null; children?: ReactNode }) {
  return (
    <div data-stable-lead className="flex flex-wrap items-center gap-x-4 gap-y-2 px-[var(--pin,20px)] pt-1 [--pin:20px] max-[760px]:[--pin:16px]">
      <Link href={PAGE.overview} className="focus-ring inline-flex items-center gap-1 rounded-[2px] text-[13px] text-text-secondary hover:text-text-primary max-[760px]:h-11">
        <ChevronLeft aria-hidden size={14} />
        Stablecoins
      </Link>
      <h2 className="text-[20px] font-semibold leading-7">{name}</h2>
      {identity && <Tag>{identity.basis === "reserve" ? "counted by its reserve" : "counted by its real supply"}</Tag>}
      {identity && (
        <span className="inline-flex items-center gap-1.5 text-[12px] leading-4 text-text-secondary">
          HyperEVM contract <Address address={identity.contract} />
        </span>
      )}
      <nav aria-label="Stablecoin" className="ml-auto flex items-center rounded-control bg-surface-2 p-0.5 max-[760px]:ml-0">
        {(identity?.symbols ?? COUNTED_SYMBOLS).map((one) => (
          <Link key={one} href={stablecoinHref(one)} aria-current={one === symbol ? "page" : undefined} className={cn("focus-ring inline-flex h-6 items-center rounded-[4px] px-2.5 text-[12px] font-medium leading-4 max-[760px]:h-10 max-[760px]:px-3.5", one === symbol ? "bg-surface-3 text-text-primary" : "text-text-secondary hover:text-text-primary")}>
            {one}
          </Link>
        ))}
      </nav>
      {children}
      {symbol && <DoorLink label={SPOT_LABEL} href={spotTokenHref(symbol)} />}
    </div>
  );
}

/** What the page of a stablecoin opens on, from the blocks it has: each tile says its own absence. */
export function NowPanel({ data, state }: { data: Stablecoin | null; state: StablePanelProps }) {
  if (!data) return <Panel id="stablecoin-now" title="Now" {...state} skeleton="kpis" skeletonSize={4} reserveHeight={150} />;
  const { reserve, realSupply, market, spotBalances, holders, role } = data;
  const balances = spotBalances.data;
  const day = balances?.windows.d30 ?? balances?.windows.all ?? null;
  const m = market?.data ?? null;
  const people = holders.data?.windows.d30 ?? holders.data?.windows.all ?? null;
  const tiles: { label: string; value: ReactNode; lines: TileLine[] }[] = [];
  if (reserve) {
    const r = reserve.data;
    tiles.push({ label: "Reserve", value: <Val text={usdText(r?.usd)} reason={reasonText(reserve.reasons[0])} />, lines: r ? [{ label: "At the treasury", value: shareText(r.treasury.shareOfReserve) }, { label: "Linked contract", value: shareText(r.linkedContract.shareOfReserve) }] : [] });
  }
  if (realSupply) {
    const s = realSupply.data;
    tiles.push({ label: "Real supply", value: <Val text={usdText(s?.units)} reason={reasonText(realSupply.reasons[0])} />, lines: s ? [{ label: "On HyperEVM", value: PROOF_TEXT(s.proof) }] : [] });
  }
  if (market) tiles.push({ label: "Mid against USDC", value: <Val text={priceText(m?.mid)} reason={reasonText(m ? m.midReason : market.reasons[0])} />, lines: m ? [{ label: "vs $1", value: <Val text={gapText(m.gapBp)} reason={reasonText(m.midReason)} /> }, { label: "Traded, 24h", value: <Val text={usdText(m.volume24hUsd)} reason="Not read" /> }] : [] });
  else tiles.push({ label: "Spot pairs priced in it", value: <Val text={countText(role.data?.pairs)} reason={reasonText(role.reasons[0])} />, lines: role.data ? [{ label: "Traded, 24h", value: countText(role.data.activePairs) }, { label: "Volume, 24h", value: usdText(role.data.volumeUsd) }] : [] });
  tiles.push({ label: "In spot balances", value: <Val text={usdText(day?.to.value)} reason={reasonText(spotBalances.reasons[0])} />, lines: balances?.windows.d90 ? [{ label: "Peak day, 90 days", value: usdText(balances.windows.d90.peak.value) }] : [] });
  tiles.push({ label: "Holders", value: <Val text={countText(people?.to.value)} reason={reasonText(holders.reasons[0])} />, lines: holders.data?.windows.d30 ? [{ label: "30 days before", value: countText(holders.data.windows.d30.from.value) }] : [] });
  return (
    <Panel id="stablecoin-now" title="Now" suffix={data.identity.symbol} {...state} flush>
      <Tiles columns={4}>
        {tiles.map((tile) => (
          <Tile key={tile.label} label={tile.label} value={tile.value} lines={tile.lines} />
        ))}
      </Tiles>
    </Panel>
  );
}

export function CoinSupplyPanel({ block, state }: PanelOf<RealSupply>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="stablecoin-supply"
      title="Supply, step by step"
      suffix={d?.symbol}
      {...state}
      skeletonSize={8}
      legend={
        d && (
          <>
            <Key>{`Accepted when the two readings are within ${d.proof.toleranceUnits} units`}</Key>
            <Key>Free on HyperEVM: not in the dollars counted</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={SUPPLY_DOOR}
    >
      {d && <SupplyWalk groups={realSupplyWalk(d, SYMBOL_INK[d.symbol])} unit={d.symbol} />}
    </Panel>
  );
}
export function CoinReserveStepsPanel({ block, state }: PanelOf<Reserve>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="stablecoin-supply"
      title="Supply, step by step"
      suffix="USDC"
      {...state}
      skeletonSize={5}
      legend={
        d && (
          <>
            <Key>The check by the system address does not exist for USDC</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={SUPPLY_DOOR}
    >
      {d && <SupplyWalk groups={reserveWalk(d, "STABLE_CORE_SUPPLY_NOT_READABLE")} unit="USDC" />}
    </Panel>
  );
}

/** Each side of the book against what the documentation asks, in words and dollars. */
export function RequirementPanel({ block, state }: PanelOf<StablecoinMarket>) {
  const view = usePanelView();
  const chartsOnly = view === "charts";
  const d = block?.data ?? null;
  const rows = d
    ? ([["Bids, 0.2%", d.within20bp.bid, d.within20bp.requiredUsd], ["Asks, 0.2%", d.within20bp.ask, d.within20bp.requiredUsd], ["Bids, 1%", d.within100bp.bid, d.within100bp.requiredUsd], ["Asks, 1%", d.within100bp.ask, d.within100bp.requiredUsd]] as const).map(([label, band, required]) => ({ label, band, required }))
    : [];
  const orders = d ? d.sell.map((order, i) => ({ id: String(order.orderUsd), usd: order.orderUsd, sell: order, buy: d.buy[i] })) : [];
  const orderColumns: readonly FoldColumn<(typeof orders)[number]>[] = [
    { id: "size", header: "Cost of an order, bp", width: "minmax(0,1fr)", cell: (row) => sizeText(row.usd) },
    { id: "sell", header: "Sell", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={costText(row.sell.bp)} reason={reasonText(row.sell.reason)} /> },
    { id: "buy", header: "Buy", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={costText(row.buy?.bp)} reason={reasonText(row.buy?.reason)} /> },
  ];
  const columns: readonly FoldColumn<(typeof rows)[number]>[] = [
    { id: "label", header: "Within", width: "minmax(0,1fr)", cell: (row) => <RowName sub={`asked: ${sizeText(row.required)}`}>{row.label}</RowName> },
    { id: "usd", header: "In the book", width: "auto", numeric: true, phone: true, cell: (row) => depthText(row.band) },
    { id: "word", header: "Requirement", width: "auto", phone: true, cell: (row) => REQUIREMENT[row.band.requirement] },
  ];
  return (
    <Panel
      id="stablecoin-depth"
      title={chartsOnly ? "Is the book deep enough?" : "Depth against the rule"}
      {...state}
      skeletonSize={6}
      figures={
        d && (
          <Figs>
            <Fig label="Spread" value={<Val text={d.spreadBp === null ? "" : `${costText(d.spreadBp)} bp`} reason={reasonText("STABLE_BOOK_ONE_SIDED")} />} sub={bidAskText(d) || undefined} />
            <Fig label="Book" value={depthWord(d.within20bp)} sub="within 0.2%" />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>≥ at least: the 20 levels read stop before the edge</Key>
            {view !== "tables" && <Key>Upright tick: what the documentation asks</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
      door={PEG_DOOR}
    >
      {d && (
        <div className="flex min-w-0 flex-col gap-5">
          <ChartPart>
            <div className="min-w-0">
              <AmountBars
                caption="Dollars in the book against what the documentation asks"
                heads={{ label: "Within", value: "In the book", more: "Requirement" }}
                rows={rows.map(({ label, band, required }) => ({ id: label, label, value: band.usd, text: depthText(band), more: REQUIREMENT[band.requirement], mark: required }))}
              />
            </div>
            {/* In All the costs are the table under the bars: one telling of each, or the panel is twice its neighbour. */}
            {chartsOnly && (
              <div className="min-w-0">
                <SubHead>What an order costs</SubHead>
                <OrderCostChart rows={orderCosts([{ symbol: "", sell: d.sell, buy: d.buy }])} withSymbol={false} />
              </div>
            )}
          </ChartPart>
          <TablePart>
            <div className="min-w-0 space-y-5">
              {view === "tables" && <FoldTable caption="The book against the requirement of a quote asset" columns={columns} rows={rows} rowId={(row) => row.label} rowHeight={38} />}
              <FoldTable caption="The cost of an order against the mid" columns={orderColumns} rows={orders} rowId={(row) => row.id} />
            </div>
          </TablePart>
        </div>
      )}
    </Panel>
  );
}

type DexRow = NonNullable<StablecoinRole["dexs"]>[number];
export const dexColumns: readonly FoldColumn<DexRow>[] = [
  { id: "dex", header: "HIP-3 DEX", width: "minmax(0,1fr)", cell: (row) => <Link href={`/hip3/dexs/${encodeURIComponent(row.dex)}`} className="focus-ring rounded-[2px] hover:underline hover:underline-offset-[3px]"><bdi>{row.name ?? row.dex}</bdi></Link> },
  { id: "live", header: "Live markets", width: "auto", numeric: true, cell: (row) => `${countText(row.liveMarkets)} of ${countText(row.markets)}` },
  { id: "volume", header: "24h volume", width: "auto", numeric: true, cell: (row) => usdText(row.volumeUsd) },
  { id: "oi", header: "Open interest", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.openInterestUsd) },
];
export function RolePanel({ block, state }: PanelOf<StablecoinRole>) {
  const view = usePanelView();
  const d = block?.data ?? null;
  const split = openInterestSplit(d);
  const chartsOnly = view === "charts" && split !== null;
  return (
    <Panel
      id="stablecoin-role"
      title={chartsOnly ? "Which HIP-3 DEX holds the open interest?" : "Role on Hyperliquid"}
      suffix={chartsOnly ? `${d?.symbol} as collateral` : "quote and collateral"}
      {...state}
      skeletonSize={5}
      figures={
        chartsOnly ? (
          <Figs>
            <Fig lead label="Open interest" value={usdText(split.totalUsd)} sub={`on ${plural(split.rows.length, "DEX", "DEXs")}`} />
            <Fig label="On the largest" value={shareText(split.rows[0].openInterestUsd / split.totalUsd)} sub={<bdi>{split.rows[0].name ?? split.rows[0].dex}</bdi>} />
          </Figs>
        ) : d && (
          <Figs>
            <Fig label="Spot pairs priced in it" value={countText(d.pairs)} sub={`${countText(d.activePairs)} traded in 24h`} />
            <Fig label="Of the spot volume, 24h" value={<Val text={shareText(d.shareOfSpotVolume)} reason="No spot volume read" />} sub={usdText(d.volumeUsd)} />
            <Fig label="Live HIP-3 markets" value={<Val text={countText(d.hip3?.liveMarkets)} reason={reasonText("STABLE_HIP3_NO_DATA")} />} sub={d.hip3 ? `of ${plural(d.hip3.markets, "market")} that use it as collateral` : undefined} />
            <Fig label="Reserve yield" value={<Val text={paymentsText(d.reserveYieldPayments)} reason={reasonText("STABLE_LEDGER_NO_DATA")} />} sub="on its interest account" />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            {!chartsOnly && <Key>Whether it is an aligned stablecoin is not said: no source lists them</Key>}
            {split && view !== "tables" && <Key>Bars on one scale from zero</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d &&
        (d.dexs === null || d.dexs.length === 0 ? (
          <Remark>{d.dexs === null ? `${reasonText("STABLE_HIP3_NO_DATA")}.` : "No HIP-3 DEX uses it as collateral."}</Remark>
        ) : (
          <div className="flex min-w-0 flex-col gap-5">
            {split && (
              <ChartPart>
                <div className="min-w-0">
                  <AmountBars
                    caption="Open interest of the HIP-3 DEXs that use it as collateral"
                    heads={{ label: "HIP-3 DEX", value: "Open interest", more: "Share" }}
                    rows={split.rows.map((row) => ({ id: row.dex, label: <bdi>{row.name ?? row.dex}</bdi>, value: row.openInterestUsd, text: usdText(row.openInterestUsd), more: shareText(row.openInterestUsd / split.totalUsd) }))}
                  />
                </div>
              </ChartPart>
            )}
            <TablePart>
              <div className="min-w-0">
                <FoldTable caption="The HIP-3 DEXs that use it as collateral" columns={dexColumns} rows={d.dexs} rowId={(row) => row.dex} pageSize={8} />
              </div>
            </TablePart>
          </div>
        ))}
    </Panel>
  );
}

export function CoinTopHoldersPanel({ block, state }: PanelOf<TopHolders>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="stablecoin-top-holders"
      title="Top holders"
      {...state}
      skeletonSize={8}
      figures={d && <Fig lead label={`First ${d.rows.length} rows together`} value={<Val text={shareText(d.rowsShareOfSpotBalances)} reason="The spot balances are not read" />} sub={`of the ${d.symbol} in spot balances, ${unitsText(d.rowsUnits)}`} />}
      legend={
        d && (
          <>
            <Key>{setAsideText(d)}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && <TopHoldersTable list={d} limit={10} />}
    </Panel>
  );
}

/** Why a stablecoin has no page, and the ways on. */
export function NoPage({ listed }: { listed: { symbol: string } | null }) {
  return (
    <section className="rounded-panel bg-surface px-5 py-5 max-[760px]:px-4">
      <SubHead>Stablecoin</SubHead>
      <h2 className="text-[17px] font-semibold leading-6">{listed ? `${listed.symbol} has no page here` : "No stablecoin counted here has this symbol"}</h2>
      <p className="mt-2 max-w-[72ch] text-[14px] leading-[22px] text-text-secondary">
        {listed ? "It is listed on Hyperliquid, but no reading establishes how much of it exists, so it is not counted. A stablecoin has a page only when its amount is established." : `A page exists for ${COUNTED_SYMBOLS.join(", ")}. The other listed stablecoins have a line in the table of the Supply tab.`}
      </p>
      <p className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <DoorLink {...SUPPLY_DOOR} />
        {listed && <DoorLink label={`${listed.symbol} in Spot`} href={spotTokenHref(listed.symbol)} />}
        {!listed && COUNTED_SYMBOLS.map((symbol: CountedSymbol) => <DoorLink key={symbol} label={symbol} href={stablecoinHref(symbol)} />)}
      </p>
    </section>
  );
}
