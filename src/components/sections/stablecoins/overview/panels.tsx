"use client";

import { AlertBell } from "@/components/socle/AlertBell";
import { Panel } from "@/components/socle/Panel";
import { ChartPart, TablePart, usePanelShows, usePanelView } from "@/components/socle/PanelView";
import type { Counted, Credited, OverviewBook, OverviewHistory, OverviewRow, Reserve, ReserveYield, Role } from "@/services/stable";
import { Fig, Figs, FLOWS_DOOR, PartsStrip, PEG_DOOR, ReadNotes, Remark, SubHead, SUPPLY_DOOR, Tile, Tiles, YIELD_DOOR } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { depthRows } from "../shared/charts-model";
import { countText, dayMs, dayYearText, plural, shareText, spanText, stampText, usdText } from "../shared/format";
import { Key, type InkId } from "../shared/ink";
import type { PanelOf } from "../shared/panel";
import { DayChangePanel } from "../shared/panels/DayChangePanel";
import { DepthSidesBars } from "../shared/panels/DepthSidesBars";
import { HistoryPanel } from "../shared/panels/HistoryPanel";
import { AccountsTable, PlacesTable } from "../shared/reserve-table";
import { INFERRED_TEXT, nextStateText, PaymentBars } from "../shared/yield-bits";
import { bookColumns, roleColumns, stablecoinColumns } from "./columns";

const OTHER_INKS: readonly InkId[] = ["indigo", "violet", "amber"];
/** The counted stablecoins but USDC, by name: "USDT0 and USDE". */
export const othersName = (counted: Counted) => counted.parts.filter((part) => part.symbol !== "USDC").map((part) => part.symbol).join(" and ");

export function CountedPanel({ block, state }: PanelOf<Counted>) {
  const d = block?.data ?? null;
  const others = d ? d.parts.filter((part) => part.symbol !== "USDC") : [];
  return (
    <Panel id="stable-counted" title="Dollars on Hyperliquid" {...state} flush skeleton="kpis" skeletonSize={3} reserveHeight={150} legend={d && block?.reasons.length ? <ReadNotes block={block} /> : undefined}>
      {d && (
        <Tiles columns={3}>
          <Tile label="Dollars counted, one a unit" value={usdText(d.totalUsd)} lines={d.parts.map((part) => ({ label: `${part.symbol}, ${part.basis === "reserve" ? "its reserve" : "its real supply"}`, value: shareText(part.shareOfTotal) }))} />
          <Tile
            label={`${othersName(d)} together`}
            value={usdText(d.others.usd)}
            bar={<PartsStrip parts={others.map((part, i) => ({ value: part.usd, ink: OTHER_INKS[i % OTHER_INKS.length] }))} />}
            lines={others.map((part) => ({ label: `${part.symbol}, checked on HyperEVM`, value: part.proved === null ? "not checked" : part.proved ? "matches" : "differs" }))}
          />
          <Tile label="Stablecoins counted" value={`${countText(d.stablecoins.counted)} of ${countText(d.stablecoins.listed)}`} note={`${countText(d.stablecoins.notCounted)} are listed and left out: no reading establishes their amount`} />
        </Tiles>
      )}
    </Panel>
  );
}

const HISTORY_HEIGHT = 360;
const USDC_MEASURE = "USDC in spot balances";
const OTHERS_MEASURE = "USDT0 and USDE in spot balances";

/** In Charts the two series stand side by side (see `OthersHistoryPanel`), so this one is USDC alone and needs no switch. */
export function SpotHistoryPanel({ block, state }: PanelOf<OverviewHistory>) {
  const d = block?.data ?? null;
  const beside = usePanelView() === "charts";
  const usdc = { id: "usdc", label: "USDC", history: d?.usdc ?? null };
  return (
    <HistoryPanel
      block={block}
      state={state}
      id="stable-history"
      title={beside ? USDC_MEASURE : "In spot balances"}
      choices={beside ? [usdc] : [usdc, { id: "others", label: "Others", history: d?.others ?? null }]}
      start="usdc"
      startWindow="d90"
      kind="line"
      unit="usd"
      measure={(choice) => (choice.id === "usdc" ? USDC_MEASURE : OTHERS_MEASURE)}
      height={HISTORY_HEIGHT}
      door={SUPPLY_DOOR}
    />
  );
}

/** Charts only: the other series on its own scale, seen without a click. */
export function OthersHistoryPanel({ block, state }: PanelOf<OverviewHistory>) {
  const d = block?.data ?? null;
  return (
    <HistoryPanel
      block={block}
      state={state}
      id="stable-history-others"
      title="Others in spot balances"
      choices={[{ id: "others", label: "Others", history: d?.others ?? null }]}
      start="others"
      startWindow="d90"
      kind="line"
      unit="usd"
      measure={() => OTHERS_MEASURE}
      legend={<Key>Its own scale: not that of the USDC</Key>}
      height={HISTORY_HEIGHT}
      door={SUPPLY_DOOR}
    />
  );
}

export function SpotChangePanel({ block, state }: PanelOf<OverviewHistory>) {
  const d = block?.data ?? null;
  return (
    <DayChangePanel
      block={block}
      state={state}
      id="stable-day-change"
      title="Change of spot balances, day by day"
      height={170}
      choices={[
        { id: "usdc", label: "USDC", measure: USDC_MEASURE, history: d?.usdc ?? null },
        { id: "others", label: "Others", measure: OTHERS_MEASURE, history: d?.others ?? null },
      ]}
    />
  );
}

export function ReservePanel({ block, state }: PanelOf<Reserve>) {
  const d = block?.data ?? null;
  // In Tables it has the page to itself: the two readings of the reserve stand side by side.
  const wide = usePanelView() === "tables";
  return (
    <Panel
      id="stable-reserve"
      title="Where the USDC sits"
      {...state}
      skeletonSize={8}
      figures={d && <Fig lead label="Reserve" value={usdText(d.usd)} sub="USDC held on HyperEVM for HyperCore" />}
      legend={d && <ReadNotes block={block} />}
      door={SUPPLY_DOOR}
    >
      {d && (
        <div className={wide && d.outsideSpot ? "grid grid-cols-2 gap-x-10 max-[900px]:grid-cols-1" : undefined}>
          <div>
            {wide && d.outsideSpot && <SubHead>{`By account, ${stampText(d.block.at)}`}</SubHead>}
            <div className="mb-3">
              <PartsStrip tall parts={[{ value: d.treasury.usd, ink: "blue" }, { value: d.linkedContract.usd, ink: "amber" }]} />
            </div>
            <AccountsTable reserve={d} narrow />
          </div>
          {d.outsideSpot && (
            <div className={wide ? "max-[900px]:mt-5 max-[900px]:border-t max-[900px]:border-border-subtle max-[900px]:pt-4" : "mt-5 border-t border-border-subtle pt-4"}>
              <SubHead>{`The same reserve, ${stampText(d.outsideSpot.spotReadAt)}`}</SubHead>
              <div className="mb-2">
                <PartsStrip tall parts={[{ value: d.outsideSpot.spotUsd, ink: "blue" }, { value: d.outsideSpot.usd, ink: "grey", inferred: true }]} />
              </div>
              <PlacesTable outside={d.outsideSpot} />
              <Remark>Outside spot is a subtraction: perp margin, vaults, HIP-3 collateral and transit are in it, and none is read apart.</Remark>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

export function StablecoinsPanel({ block, state }: PanelOf<{ rows: OverviewRow[] }>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="stable-table"
      title="Stablecoins counted"
      {...state}
      skeletonSize={4}
      legend={
        d && (
          <>
            <Key>USDC is the unit every price is read in: it has no mid</Key>
            <Key>Spot balances are a stored series: not a share of the amount counted</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={SUPPLY_DOOR}
    >
      {d && <FoldTable caption="The stablecoins counted" columns={stablecoinColumns} rows={d.rows} rowId={(row) => row.symbol} rowHeight={38} />}
    </Panel>
  );
}

/** The same dollars twice: as bars against what is asked, then in the table with the best prices. */
export function BooksPanel({ block, state }: PanelOf<{ rows: OverviewBook[] }>) {
  const d = block?.data ?? null;
  const required = d?.rows[0]?.within20bp.requiredUsd;
  const view = usePanelView();
  const drawn = usePanelShows("chart");
  const tabled = usePanelShows("table");
  const floors = d?.rows.some((row) => row.within20bp.bid.floor || row.within20bp.ask.floor) ?? false;
  return (
    <Panel
      id="stable-books"
      title="Order books"
      suffix="dollars within 0.2% of $1"
      {...state}
      status={d && d.rows.length === 0 ? "empty" : state.status}
      emptyLabel="No book read"
      skeletonSize={3}
      legend={
        d && (
          <>
            {required !== undefined && <Key>{`${tabled ? (drawn ? "Deep, and the dashed line" : "Deep") : "Dashed line"}: ${usdText(required)}${tabled ? " or more" : ""} on each side, what the documentation asks of a quote asset`}</Key>}
            <Key>{`≥ at least: the 20 levels read stop before the edge${drawn && floors ? ", the bar ends hatched" : ""}`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={PEG_DOOR}
    >
      {d && d.rows.length > 0 && (
        <>
          <ChartPart>
            <div className={view === "both" ? "mb-4" : undefined}>
              <DepthSidesBars rows={depthRows(d.rows)} rowHeight={view === "charts" ? 56 : 38} />
            </div>
          </ChartPart>
          <TablePart>
            <FoldTable caption="The pairs against USDC" columns={bookColumns} rows={d.rows} rowId={(row) => row.symbol} rowHeight={38} />
          </TablePart>
        </>
      )}
    </Panel>
  );
}

export function CreditedPanel({ block, state }: PanelOf<Credited>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="stable-credited"
      title="Credited to HyperCore"
      suffix={d ? `${d.window.hours}h` : undefined}
      {...state}
      skeletonSize={3}
      figures={
        d && (
          <Figs>
            <Fig lead label="Credited" value={usdText(d.usd)} sub={plural(d.credits, "credit")} />
          </Figs>
        )
      }
      legend={d && <ReadNotes block={block} />}
      door={FLOWS_DOOR}
    >
      {d && (
        <p className="text-[13px] leading-5 text-text-secondary">
          <span className="block text-text-primary">{spanText(d.window.from, d.window.to)}</span>
          USDC, from HyperEVM: the way in only. What was sent out and the net are on the Flows tab.
        </p>
      )}
    </Panel>
  );
}

export function RolesPanel({ block, state }: PanelOf<{ rows: Role[] }>) {
  const d = block?.data ?? null;
  const usdc = d?.rows.find((row) => row.symbol === "USDC")?.hip3 ?? null;
  const others = d?.rows.filter((row) => row.symbol !== "USDC").map((row) => row.hip3) ?? [];
  const read = others.flatMap((one) => (one ? [one] : []));
  const other = read.length > 0 && read.length === others.length ? { dexs: read.reduce((sum, one) => sum + one.dexs, 0), markets: read.reduce((sum, one) => sum + one.markets, 0), live: read.reduce((sum, one) => sum + one.liveMarkets, 0) } : null;
  return (
    <Panel
      id="stable-roles"
      title="What each is used for"
      suffix="quote and collateral"
      {...state}
      skeletonSize={4}
      figures={
        usdc &&
        other && (
          <Figs>
            <Fig label="HIP-3 DEXs on USDC" value={countText(usdc.dexs)} sub={`${countText(usdc.markets)} markets listed`} />
            <Fig label="HIP-3 DEXs on the others" value={countText(other.dexs)} sub={`${plural(other.markets, "market")} listed, ${other.live === 0 ? "all halted" : `${countText(other.live)} live`}`} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>Aligned stablecoins are not marked: no source lists them</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={{ label: "HIP-3 DEXs", href: "/hip3/dexs" }}
    >
      {d && <FoldTable caption="What each stablecoin is used for" columns={roleColumns} rows={d.rows} rowId={(row) => row.symbol} rowHeight={38} />}
    </Panel>
  );
}

export function YieldPanel({ block, state }: PanelOf<ReserveYield>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="stable-yield"
      title="Reserve yield"
      suffix="USDC"
      {...state}
      bell={<AlertBell preset={{ type: "reserve_yield", label: "Alert on each USDC reserve yield payment" }} />}
      skeletonSize={4}
      figures={
        d && (
          <Figs>
            <Fig lead label="Paid in all" value={usdText(d.paidInAllUsd)} sub={plural(d.payments.length, "payment")} />
            <Fig label="Next, expected" value={dayYearText(dayMs(d.next.expectedDay))} sub={nextStateText(d.next, block?.readTo ?? null)} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>{INFERRED_TEXT(d.next)}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={YIELD_DOOR}
    >
      {d && d.payments.length > 0 && <PaymentBars figures={d} limit={4} />}
    </Panel>
  );
}
