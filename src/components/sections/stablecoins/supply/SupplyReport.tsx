"use client";

import { COUNTED_SYMBOLS, type StableSupply, type TopHolders } from "@/services/stable";
import { Val } from "../shared/bits";
import { FoldTable, type FoldColumn } from "../shared/FoldTable";
import { countText, dayMs, dayYearText, plural, shareText, stampText, unitsText, usdText } from "../shared/format";
import { ChapterTable, SERIES, StableReport, stableSources, type StableChapter } from "../shared/report";
import { AMOUNT_COLUMNS, reserveRows, windowColumns, windowRows } from "../shared/report-tables";
import { listedColumns, proofColumns } from "./columns";
import { erc20Figure, reserveFigure } from "../shared/figures";
import { type HeadFigure } from "../shared/HeadFigures";
import { minutesOf, SYMBOL_INK } from "./panels";

const HOLDER_COLUMNS: readonly FoldColumn<TopHolders>[] = [
  { id: "symbol", header: "Stablecoin", width: "minmax(0,1fr)", cell: (row) => row.symbol },
  { id: "units", header: "First rows hold", width: "auto", numeric: true, phone: true, cell: (row) => unitsText(row.rowsUnits) },
  { id: "share", header: "Of the spot balances", width: "auto", numeric: true, cell: (row) => <Val text={shareText(row.rowsShareOfSpotBalances)} reason="The spot balances are not read" /> },
  { id: "largest", header: "The largest, of these rows", width: "auto", numeric: true, cell: (row) => <Val text={shareText(row.rows[0]?.shareOfRowsShown)} reason="No row" /> },
];

interface SideRow {
  id: string;
  label: string;
  usd: number;
  count: number;
  largest: number;
  addresses: number;
}
const MINT_COLUMNS: readonly FoldColumn<SideRow>[] = [
  { id: "label", header: "USDC", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "usd", header: "Amount", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  { id: "count", header: "Transfers", width: "auto", numeric: true, cell: (row) => countText(row.count) },
  { id: "largest", header: "Largest", width: "auto", numeric: true, cell: (row) => usdText(row.largest) },
  { id: "addresses", header: "Addresses", width: "auto", numeric: true, cell: (row) => countText(row.addresses) },
];

export function SupplyReport({ data, onRetry }: { data: StableSupply; onRetry: () => void }) {
  const sources = stableSources();
  const chapters: StableChapter[] = [];
  const { counted, realSupply, history, reserve, mints, listed, holders, topHolders } = data;
  let n = 0;

  if (realSupply.data && realSupply.data.rows.length > 0) {
    const rows = realSupply.data.rows;
    const total = counted.data?.others.usd ?? rows.reduce((sum, row) => sum + row.units, 0);
    const agree = rows.every((row) => row.proof.result !== "differs");
    chapters.push({
      id: "real",
      subject: "How a supply is made",
      title: `${rows.map((row) => row.symbol).join(" and ")} have a real supply of ${usdText(total)} on HyperCore.`,
      text: `The rest of their maximum supply never circulated: it is parked at system addresses and, for USDE, at a genesis holder. ${agree ? "Each figure matches the balance of the system address of the token on HyperEVM, within the tolerance." : "One figure differs from the balance of the system address on HyperEVM by more than the tolerance."} USDC has no such check: it is counted by its reserve.`,
      figure: <ChapterTable n={++n} caption="From the maximum to the real supply" note={sources.cite("real", "token details and ERC-20 balances", realSupply)} columns={proofColumns} rows={rows} rowId={(row) => row.symbol} />,
    });
  }
  if (reserve.data) {
    const d = reserve.data;
    const o = d.outsideSpot;
    chapters.push({
      id: "reserve",
      subject: "USDC in depth",
      title: `The USDC reserve of ${usdText(d.usd)} is held at the treasury and the linked contract${d.ratio === null ? "" : `, ${d.ratio.toFixed(1)} to 1`}.`,
      text: `It is ${shareText(d.erc20.reserveShareOfErc20)} of the ERC-20 supply of USDC on HyperEVM.${o ? ` At ${stampText(o.spotReadAt)}, ${usdText(o.spotUsd)} of USDC sat in spot balances; the rest of the reserve of that moment, ${usdText(o.usd)}, is inferred by subtraction and is given no share.` : ""}`,
      figure: <ChapterTable n={++n} caption="The USDC reserve and the ERC-20 supply" note={sources.cite("reserve", "balances and supply of USDC on HyperEVM", reserve)} columns={AMOUNT_COLUMNS} rows={reserveRows(d)} rowId={(row) => row.id} />,
    });
  }
  if (history.data) {
    const d = history.data;
    const d90 = d.USDC?.windows.d90;
    chapters.push({
      id: "history",
      subject: "Spot balances",
      title: d90 ? `USDC in spot balances stands at ${usdText(d90.to.value)}; its highest day of the last 90 was ${usdText(d90.peak.value)}, on ${dayYearText(dayMs(d90.peak.day))}.` : "Spot balances, day by day.",
      text: "One value a UTC day. A day without a reading is counted and left empty, and no change is annualised.",
      figure: <ChapterTable n={++n} caption="Spot balances of the three stablecoins" note={sources.cite("history", "spot balances by day", history, SERIES)} columns={windowColumns("usd")} rows={[...windowRows("USDC", d.USDC, ["d90", "y1", "all"]), ...windowRows("USDT0", d.USDT0, ["d90", "y1", "all"]), ...windowRows("USDE", d.USDE, ["d90", "y1", "all"])]} rowId={(row) => row.id} />,
    });
  }
  if (listed.data) {
    const rows = listed.data.rows;
    const out = rows.filter((row) => row.status !== "counted").length;
    const linked = rows.filter((row) => row.status === "linkedNotChecked").length;
    chapters.push({
      id: "listed",
      subject: "The other stablecoins",
      title: `${countText(out)} of the ${countText(rows.length)} stablecoins listed beside USDC are left out: their supply is not established.`,
      text: `${countText(linked)} are linked to HyperEVM but not checked, ${countText(listed.data.notLinked)} are not linked: ${rows.filter((row) => row.status === "notLinked").map((row) => row.symbol).join(", ")}. No official list exists.`,
      figure: <ChapterTable n={++n} caption="The stablecoins counted or linked to HyperEVM" note={`A declared maximum is a limit, not an amount. ${sources.cite("listed", "list and details of spot tokens", listed)}`} columns={listedColumns} rows={rows.filter((row) => row.status !== "notLinked")} rowId={(row) => row.tokenId} twoLines />,
    });
  }
  if (holders.data) {
    const d = holders.data;
    const now = d.USDC?.windows.y1 ?? d.USDC?.windows.all;
    chapters.push({
      id: "holders",
      subject: "Holders",
      title: now ? `${countText(now.to.value)} addresses hold USDC on HyperCore.` : "How many addresses hold each stablecoin.",
      text: "The number of addresses with a spot balance, one value a UTC day.",
      figure: <ChapterTable n={++n} caption="Addresses holding each stablecoin" note={sources.cite("holders", "number of holders by day", holders, SERIES)} columns={windowColumns("count")} rows={[...windowRows("USDC", d.USDC, ["d90", "y1"]), ...windowRows("USDT0", d.USDT0, ["d90", "y1"]), ...windowRows("USDE", d.USDE, ["d90", "y1"])]} rowId={(row) => row.id} />,
    });
  }
  if (topHolders.data && topHolders.data.rows.length > 0) {
    const rows = topHolders.data.rows;
    chapters.push({
      id: "top",
      subject: "Top holders",
      title: `${rows.map((row) => `The first ${row.rows.length} rows hold ${shareText(row.rowsShareOfSpotBalances)} of the ${row.symbol} in spot balances`).join(". ")}.`,
      text: "A system address and a genesis holder hold placeholders: they are set aside. The list of the holders of USDC is not read.",
      figure: <ChapterTable n={++n} caption="The first rows of each list of holders" note={sources.cite("top", "lists of holders", topHolders, SERIES)} columns={HOLDER_COLUMNS} rows={rows} rowId={(row) => row.symbol} />,
    });
  }
  if (mints.data) {
    const d = mints.data;
    const side = (id: string, label: string, one: typeof d.minted): SideRow => ({ id, label, usd: one.usd, count: one.count, largest: one.largestUsd, addresses: one.addresses });
    chapters.push({
      id: "mints",
      subject: "Mints and burns",
      title: `In about ${minutesOf(d)} minutes, ${usdText(d.minted.usd)} of USDC was minted and ${usdText(d.burned.usd)} burned on HyperEVM.`,
      text: `${plural(d.blocks.count, "block")} ending ${stampText(d.to)}. A mint is not a deposit; nothing is extended to a day and no net is drawn.`,
      figure: <ChapterTable n={++n} caption="Mints and burns in the window read" note={sources.cite("mints", "transfers of the USDC contract", mints)} columns={MINT_COLUMNS} rows={[side("minted", "Minted", d.minted), side("burned", "Burned", d.burned)]} rowId={(row) => row.id} />,
    });
  }
  const figures: HeadFigure[] = [];
  if (realSupply.data && realSupply.data.rows.length > 0) figures.push(erc20Figure(realSupply.data.rows, SYMBOL_INK, sources.cite("real", "token details and ERC-20 balances", realSupply)));
  if (reserve.data) figures.push(reserveFigure(reserve.data, sources.cite("reserve", "balances and supply of USDC on HyperEVM", reserve)));
  if (holders.data && topHolders.data) {
    const d = holders.data;
    const lists = topHolders.data.rows;
    const rows = COUNTED_SYMBOLS.flatMap((symbol) => {
      const now = d[symbol]?.windows.all;
      return now ? [{ symbol, holders: now.to.value, share: lists.find((row) => row.symbol === symbol)?.rowsShareOfSpotBalances }] : [];
    });
    const columns: readonly FoldColumn<(typeof rows)[number]>[] = [
      { id: "symbol", header: "Stablecoin", width: "minmax(0,1fr)", cell: (row) => row.symbol },
      { id: "holders", header: "Holders", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.holders) },
      { id: "share", header: "First rows hold", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={shareText(row.share)} reason="Its list of holders is not read" /> },
    ];
    if (rows.length > 0) {
      figures.push({
        id: "holders",
        caption: "Holders of each stablecoin, and what the first rows of their lists hold",
        note: `Shares of the spot balances. ${sources.cite("holders", "number of holders by day", holders, SERIES)} ${sources.cite("top", "lists of holders", topHolders, SERIES)}`,
        drawing: <FoldTable caption="Holders of each stablecoin" columns={columns} rows={rows} rowId={(row) => row.symbol} rowHeight={38} />,
      });
    }
  }
  return (
    <StableReport
      page={data.page}
      tab="Supply"
      chapters={chapters}
      sources={sources}
      deck="How much of each stablecoin really exists on Hyperliquid, where it sits, how the spot balances moved and who holds it."
      method={[
        "Real supply: maximum supply less the system address, less a genesis holder when there is one. The amounts taken off are placeholders and are not given. The result must match the ERC-20 balance of the system address on HyperEVM within 10 units; the two are read moments apart.",
        "The peak of a window is its highest UTC day, on the daily values.",
      ]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
