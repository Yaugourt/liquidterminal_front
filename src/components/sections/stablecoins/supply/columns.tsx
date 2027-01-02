"use client";

import type { ListedRow, MintSide, RealSupply } from "@/services/stable";
import { Address, Coin, Val } from "../shared/bits";
import { RowName, type FoldColumn } from "../shared/FoldTable";
import { countText, priceText, shareText, unitsText, usdText } from "../shared/format";
import { reasonText } from "../shared/labels";
import { PROOF_TEXT } from "../shared/SupplyWalk";

const STATUS: Record<ListedRow["status"], string> = { counted: "counted", linkedNotChecked: "linked, not checked", notLinked: "not linked" };

/** The other stablecoins linked to HyperEVM or counted, one row each. */
export const listedColumns: readonly FoldColumn<ListedRow>[] = [
  { id: "symbol", header: "Stablecoin", width: "minmax(0,1fr)", cell: (row) => <RowName sub={row.name && row.name !== row.symbol ? row.name : undefined}>{row.status === "counted" ? <Coin symbol={row.symbol} /> : row.symbol}</RowName> },
  { id: "status", header: "Its supply", width: "auto", phone: true, cell: (row) => <span className={row.status === "counted" ? undefined : "text-text-secondary"}>{STATUS[row.status]}</span> },
  { id: "units", header: "Real supply", width: "auto", numeric: true, cell: (row) => <Val text={unitsText(row.realSupplyUnits)} reason={reasonText(row.realSupplyReason)} /> },
  { id: "max", header: "Declared maximum", width: "auto", numeric: true, cell: (row) => <Val text={unitsText(row.declaredMaximum)} reason={reasonText(row.declaredMaximumReason)} /> },
  { id: "price", header: "Mid", width: "auto", numeric: true, cell: (row) => <Val text={priceText(row.price)} reason={reasonText(row.priceReason)} /> },
  { id: "volume", header: "24h volume", width: "auto", numeric: true, cell: (row) => <Val text={usdText(row.volume24hUsd)} reason={reasonText(row.priceReason)} /> },
  { id: "contract", header: "HyperEVM contract", width: "auto", cell: (row) => (row.contract ? <Address address={row.contract} /> : <Val text="" reason={reasonText("STABLE_NOT_LINKED")} />) },
];

interface MintRow {
  id: string;
  address: string | null;
  label: string;
  usd: number;
  count: number;
}
export function mintRows(side: MintSide): MintRow[] {
  const rows: MintRow[] = side.top.map((row) => ({ id: row.address, address: row.address, label: "", usd: row.usd, count: row.count }));
  if (side.rest.addresses > 0) rows.push({ id: "rest", address: null, label: `${countText(side.rest.addresses)} other ${side.rest.addresses === 1 ? "address" : "addresses"}`, usd: side.rest.usd, count: side.rest.count });
  return rows;
}
export const mintColumns = (header: string, total: number): readonly FoldColumn<MintRow>[] => [
  { id: "address", header, width: "minmax(0,1fr)", cell: (row) => (row.address ? <Address address={row.address} /> : row.label) },
  { id: "count", header: "Transfers", width: "auto", numeric: true, cell: (row) => countText(row.count) },
  { id: "usd", header: "USDC", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  { id: "share", header: "Of the total", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={total > 0 ? shareText(row.usd / total) : ""} reason="Nothing in this window" /> },
];

/** The real supplies in the Report, one row a stablecoin. */
export const proofColumns: readonly FoldColumn<RealSupply>[] = [
  { id: "symbol", header: "Stablecoin", width: "minmax(0,1fr)", cell: (row) => row.symbol },
  { id: "max", header: "Declared maximum", width: "auto", numeric: true, cell: (row) => <Val text={unitsText(row.declaredMaximum)} reason={reasonText(row.declaredMaximumReason)} /> },
  { id: "units", header: "Real supply", width: "auto", numeric: true, phone: true, cell: (row) => unitsText(row.units) },
  { id: "proof", header: "HyperEVM reading", width: "auto", numeric: true, cell: (row) => PROOF_TEXT(row.proof) },
  { id: "erc20", header: "ERC-20 supply", width: "auto", numeric: true, cell: (row) => unitsText(row.erc20.supplyUnits) },
  { id: "free", header: "Free on HyperEVM", width: "auto", numeric: true, cell: (row) => unitsText(row.erc20.freeUnits) },
];
