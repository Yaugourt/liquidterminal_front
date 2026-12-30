"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartPart, TablePart, usePanelShows, usePanelView, useViewRows } from "@/components/socle/PanelView";
import { COUNTED_SYMBOLS, type Counted, type CountedSymbol, type HistoryBySymbol, type Listed, type Mints, type RealSupplies, type StableBlock, type SupplyReserve, type SupplySymbol, type TopHolderLists } from "@/services/stable";
import { Fig, Figs, FLOWS_DOOR, PartsStrip, ReadNotes, Remark, SubHead, Tile, Tiles, YIELD_DOOR } from "../shared/bits";
import { erc20Split } from "../shared/erc20-model";
import { FoldTable } from "../shared/FoldTable";
import { clockText, countText, dayText, plural, shareText, stampText, symbolOptions, usdText } from "../shared/format";
import { setAsideText, TopHoldersTable } from "../shared/holders-table";
import { Key, type InkId } from "../shared/ink";
import { reasonText } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { Erc20SplitBars } from "../shared/panels/Erc20SplitBars";
import { HistoryPanel } from "../shared/panels/HistoryPanel";
import { AccountsTable, PlacesTable } from "../shared/reserve-table";
import { realSupplyWalk, reserveWalk, SupplyWalk } from "../shared/SupplyWalk";
import { othersName } from "../overview/panels";
import { listedColumns, mintColumns, mintRows } from "./columns";
import { currentHref } from "@/lib/moved-pages";

export const SYMBOL_INK: Record<CountedSymbol, InkId> = { USDC: "blue", USDT0: "indigo", USDE: "violet" };

export function SupplyGlancePanel({ block, state }: PanelOf<Counted>) {
  const d = block?.data ?? null;
  const usdc = d?.parts.find((part) => part.symbol === "USDC");
  const others = d ? d.parts.filter((part) => part.symbol !== "USDC") : [];
  return (
    <Panel id="supply-glance" title="Supply at a glance" suffix={d ? `${countText(d.stablecoins.counted)} of ${countText(d.stablecoins.listed)} stablecoins` : undefined} {...state} flush skeleton="kpis" skeletonSize={3} reserveHeight={150} legend={d && block?.reasons.length ? <ReadNotes block={block} /> : undefined}>
      {d && (
        <Tiles columns={3}>
          <Tile label="Dollars counted" value={usdText(d.totalUsd)} note="One unit of each counted stablecoin for one dollar" />
          <Tile label="USDC, its reserve" value={usdText(usdc?.usd)} note={`${shareText(usdc?.shareOfTotal)} of the dollars counted, held on HyperEVM`} />
          <Tile label={`${othersName(d)}, their real supply`} value={usdText(d.others.usd)} bar={<PartsStrip parts={others.map((part) => ({ value: part.usd, ink: SYMBOL_INK[part.symbol] }))} />} lines={others.map((part) => ({ label: part.symbol, value: usdText(part.usd) }))} />
        </Tiles>
      )}
    </Panel>
  );
}

interface StepsPanelProps {
  supplies: PanelOf<RealSupplies>;
  reserve: PanelOf<SupplyReserve>;
}
/**
 * Each stablecoin from its maximum to what is counted, one at a time in the table; the chart gives the last step, the
 * ERC-20 supply held or free, for all of them. The state of the panel is the one of the block shown.
 */
export function StepsPanel({ supplies, reserve }: StepsPanelProps) {
  const [picked, setPicked] = useState<CountedSymbol>("USDC");
  const view = usePanelView();
  const tabled = usePanelShows("table");
  const rows = supplies.block?.data?.rows ?? [];
  const r = reserve.block?.data ?? null;
  const symbols = COUNTED_SYMBOLS.filter((symbol) => (symbol === "USDC" ? r !== null : rows.some((row) => row.symbol === symbol)));
  const symbol = symbols.includes(picked) ? picked : (symbols[0] ?? picked);
  const supply = rows.find((row) => row.symbol === symbol);
  const { block, state } = symbol === "USDC" && r ? reserve : supplies;
  const groups = symbol === "USDC" ? (r ? reserveWalk(r, supplies.block?.data?.usdcReason ?? "") : null) : supply ? realSupplyWalk(supply, SYMBOL_INK[symbol]) : null;
  const split = erc20Split(r, rows);
  return (
    <Panel
      id="supply-steps"
      title={view === "charts" ? "ERC-20 supply: held for HyperCore or free" : "Supply, step by step"}
      suffix={view !== "charts" && symbols.length > 0 ? symbol : undefined}
      {...state}
      control={tabled && symbols.length > 1 ? <PanelSegment label="Stablecoin" options={symbolOptions(symbols)} value={symbol} onChange={setPicked} /> : undefined}
      skeletonSize={8}
      legend={
        groups && (
          <>
            {!tabled && <Key ink="dim">Grey: on HyperEVM, not in the dollars counted</Key>}
            {tabled && <Key>{symbol === "USDC" ? "The check by the system address does not exist for USDC" : `Accepted when the two readings are within ${supply?.proof.toleranceUnits ?? 0} units`}</Key>}
            {tabled && <Key>Free or outside: on HyperEVM, not in the dollars counted</Key>}
            <ReadNotes block={block as StableBlock<unknown>} />
          </>
        )
      }
    >
      {groups && (
        <>
          <ChartPart>
            <div className={view === "both" ? "mb-5 border-b border-border-subtle pb-4" : undefined}>
              {view === "both" && <SubHead>The last step for each: the ERC-20 supply on HyperEVM, held for HyperCore or free</SubHead>}
              <Erc20SplitBars rows={split} inks={SYMBOL_INK} bar={view === "charts" ? 20 : 10} />
            </div>
          </ChartPart>
          <TablePart>
            <SupplyWalk groups={groups} unit={symbol} />
          </TablePart>
        </>
      )}
    </Panel>
  );
}

const choicesOf = (d: HistoryBySymbol | null) => COUNTED_SYMBOLS.filter((symbol) => d === null || d[symbol] !== null).map((symbol) => ({ id: symbol, label: symbol, history: d?.[symbol] ?? null, ink: SYMBOL_INK[symbol] }));

/**
 * The daily spot balances, one stablecoin at a time. With `only`, the chart of that one with no switch: in Charts the
 * three stand side by side, each on its own scale.
 */
export function BalancesPanel({ block, state, only }: PanelOf<HistoryBySymbol> & { only?: CountedSymbol }) {
  const choices = choicesOf(block?.data ?? null);
  return (
    <HistoryPanel
      block={block}
      state={state}
      id={only && only !== "USDC" ? `supply-balances-${only.toLowerCase()}` : "supply-balances"}
      title={only ? `${only} in spot balances` : "Spot balances"}
      choices={only ? choices.filter((one) => one.id === only) : choices}
      start={only ?? "USDC"}
      startWindow="d90"
      kind="line"
      unit="usd"
      measure={(choice) => `${choice.label} in spot balances`}
      legend={only ? <Key>Its own scale</Key> : undefined}
      height={only ? 280 : undefined}
    />
  );
}

export function DepthPanel({ block, state }: PanelOf<SupplyReserve>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="supply-reserve"
      title="USDC in depth"
      suffix="the reserve"
      {...state}
      skeletonSize={6}
      figures={d && d.ratio !== null && <Fig lead label="Treasury to linked contract" value={`${d.ratio.toFixed(1)} to 1`} sub="the documentation sets 9 to 1" />}
      legend={
        d && (
          <>
            {d.outsideSpot && <Key ink="grey" fill="estimated">Inferred: perp margin, vaults, HIP-3 collateral and transit are in it, none is read apart</Key>}
            {!d.outsideSpot && <Key>{`Outside spot is not shown: ${reasonText(d.outsideSpotReason).toLowerCase()}`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
      door={YIELD_DOOR}
    >
      {d && (
        <div className={d.outsideSpot ? "grid grid-cols-2 gap-x-10 gap-y-6 max-[900px]:grid-cols-1" : undefined}>
          <div>
            <SubHead>{`By account, ${stampText(d.block.at)}`}</SubHead>
            <div className="mb-2">
              <PartsStrip tall parts={[{ value: d.treasury.usd, ink: "blue" }, { value: d.linkedContract.usd, ink: "amber" }]} />
            </div>
            <AccountsTable reserve={d} narrow />
          </div>
          {d.outsideSpot && (
            <div>
              <SubHead>{`By place, ${stampText(d.outsideSpot.spotReadAt)}`}</SubHead>
              <div className="mb-2">
                <PartsStrip tall parts={[{ value: d.outsideSpot.spotUsd, ink: "blue" }, { value: d.outsideSpot.usd, ink: "grey", inferred: true }]} />
              </div>
              <PlacesTable outside={d.outsideSpot} />
              {d.hip2Usd !== null && <Remark>{`HIP-2 strategies hold ${usdText(d.hip2Usd)} of USDC. Whether the spot balances already include it is not established, so it is not added.`}</Remark>}
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

export const minutesOf = (d: Mints) => Math.max(1, Math.round((d.to - d.from) / 60_000));
export function MintsPanel({ block, state }: PanelOf<Mints>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="supply-mints"
      title="Mints and burns"
      suffix={d ? `USDC on HyperEVM, ${countText(d.blocks.count)} blocks` : "USDC on HyperEVM"}
      {...state}
      skeletonSize={6}
      figures={
        d && (
          <Figs>
            <Fig label="Minted" value={usdText(d.minted.usd)} sub={`${plural(d.minted.count, "transfer")}, largest ${usdText(d.minted.largestUsd)}`} />
            <Fig label="Burned" value={usdText(d.burned.usd)} sub={`${plural(d.burned.count, "transfer")}, largest ${usdText(d.burned.largestUsd)}`} />
            <Fig label="Window" value={`about ${minutesOf(d)} min`} sub={`${dayText(d.from)} ${clockText(d.from)} to ${clockText(d.to)} UTC`} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>A mint is not a deposit: it can stay on HyperEVM</Key>
            <Key>Only this window is read: no net and no figure a day</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={FLOWS_DOOR}
    >
      {d && (
        <div className="grid grid-cols-2 gap-x-10 gap-y-6 max-[900px]:grid-cols-1">
          {([["Minted to", d.minted], ["Burned from", d.burned]] as const).map(([header, side]) => (side.count > 0 ? <FoldTable key={header} caption={`${header}, by address`} columns={mintColumns(header, side.usd)} rows={mintRows(side)} rowId={(row) => row.id} /> : <Remark key={header}>{`${header === "Minted to" ? "Nothing minted" : "Nothing burned"} in this window.`}</Remark>))}
        </div>
      )}
    </Panel>
  );
}

export function ListedPanel({ block, state }: PanelOf<Listed>) {
  const d = block?.data ?? null;
  const shown = d ? d.rows.filter((row) => row.status !== "notLinked") : [];
  const notLinked = d ? d.rows.filter((row) => row.status === "notLinked") : [];
  return (
    <Panel
      id="supply-listed"
      title="Other stablecoins"
      suffix="what is established"
      {...state}
      skeletonSize={8}
      legend={
        d && (
          <>
            <Key>A declared maximum is a limit, not an amount</Key>
            <Key>No official list of stablecoins exists</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={{ label: "Spot", href: currentHref("/market/spot") }}
    >
      {d && (
        <>
          <FoldTable caption="The listed stablecoins but USDC" columns={listedColumns} rows={shown} rowId={(row) => row.tokenId} rowHeight={38} />
          {notLinked.length > 0 && <Remark>{`${countText(notLinked.length)} not linked to HyperEVM, so no rule gives their supply and none has a pair against USDC: ${notLinked.map((row) => row.symbol).join(", ")}.`}</Remark>}
        </>
      )}
    </Panel>
  );
}

export function HoldersPanel({ block, state }: PanelOf<HistoryBySymbol>) {
  return <HistoryPanel block={block} state={state} id="supply-holders" title="Holders" suffix="addresses, by UTC day" choices={choicesOf(block?.data ?? null)} start="USDC" startWindow="y1" kind="line" unit="count" measure={(choice) => `Addresses holding ${choice.label}`} legend={<Key>An address is not a user: one person can hold many, and receiving dust adds one</Key>} height={360} />;
}

export function TopHoldersPanel({ block, state }: PanelOf<TopHolderLists>) {
  const [picked, setPicked] = useState<SupplySymbol | null>(null);
  const limit = useViewRows(10, 25);
  const d = block?.data ?? null;
  const list = d?.rows.find((row) => row.symbol === picked) ?? d?.rows[0] ?? null;
  const missing = d ? COUNTED_SYMBOLS.filter((symbol) => !d.rows.some((row) => row.symbol === symbol) && !d.notRead.some((row) => row.symbol === symbol)) : [];
  return (
    <Panel
      id="supply-top-holders"
      title="Top holders"
      {...state}
      status={d && !list ? "empty" : state.status}
      emptyLabel="No list of holders read"
      control={d && list && d.rows.length > 1 ? <PanelSegment label="Stablecoin" options={symbolOptions(d.rows.map((row) => row.symbol))} value={list.symbol} onChange={setPicked} /> : undefined}
      skeletonSize={10}
      figures={list && <Fig lead label={`First ${list.rows.length} rows together`} value={shareText(list.rowsShareOfSpotBalances) || "not known"} sub={`of the ${list.symbol} in spot balances`} />}
      legend={
        d &&
        list && (
          <>
            <Key>{setAsideText(list)}</Key>
            {d.notRead.map((row) => (
              <Key key={row.symbol}>{`${row.symbol}: ${reasonText(row.reason).toLowerCase().replace("usdc", "USDC")}`}</Key>
            ))}
            {missing.map((symbol) => <Key key={symbol}>{`${symbol}: its list of holders is not read`}</Key>)}
          </>
        )
      }
    >
      {list && <TopHoldersTable list={list} limit={limit} />}
    </Panel>
  );
}
