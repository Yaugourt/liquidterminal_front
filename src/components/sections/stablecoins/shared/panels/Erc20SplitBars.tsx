"use client";

import { shareText, usdText } from "../format";
import { INK, type InkId } from "../ink";
import type { Erc20Split } from "../erc20-model";

/**
 * One full bar a stablecoin, the whole of its ERC-20 supply: the part held for HyperCore from the left, what is free after
 * it. The supplies differ a thousandfold, so each bar is read on its own and the amounts are written. A list to a screen
 * reader, every figure in words.
 */
export function Erc20SplitBars({ rows, inks, bar = 12 }: { rows: readonly Erc20Split[]; inks: Record<Erc20Split["symbol"], InkId>; bar?: number }) {
  return (
    <ul data-chart="stable-erc20-split" className="grid w-full min-w-0 gap-y-3 text-[13px] leading-5">
      {rows.map((row) => (
        <li key={row.symbol} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1">
          <span>{row.symbol}</span>
          <span className="text-right text-text-secondary">
            ERC-20 supply <span className="mono text-text-primary">{usdText(row.supply)}</span>
          </span>
          <span aria-hidden className="col-span-2 flex gap-0.5 overflow-hidden rounded-[1px]" style={{ height: bar }}>
            <i style={{ width: `${((row.held / row.supply) * 100).toFixed(2)}%` }} className={`socle-grow-x block min-w-0.5 ${INK[inks[row.symbol]].bg}`} />
            <i className="block min-w-0.5 flex-1 bg-border-strong" />
          </span>
          <span className="col-span-2 flex flex-wrap justify-between gap-x-4">
            <span>
              <span className="mono">{usdText(row.held)}</span>
              <span className="text-text-secondary">{` ${row.symbol === "USDC" ? "in the reserve" : "at the system address"}${row.heldShare === null ? "" : `, ${shareText(row.heldShare)}`}`}</span>
            </span>
            <span className="text-right">
              <span className="mono">{usdText(row.free)}</span>
              <span className="text-text-secondary">{` ${row.symbol === "USDC" ? "outside the reserve" : "free on HyperEVM"}${row.freeShare === null ? "" : `, ${shareText(row.freeShare)}`}`}</span>
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
