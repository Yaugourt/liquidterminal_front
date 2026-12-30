import type { RealSupply, Reserve } from "@/services/stable";

/*
 * The ERC-20 supply of each counted stablecoin on HyperEVM, in two parts: what stands behind HyperCore and what is free.
 * Pure arithmetic, checked by `scripts/charts/stable-supply.check.mjs`.
 */

export interface Erc20Split {
  symbol: "USDC" | RealSupply["symbol"];
  supply: number;
  /** USDC: its reserve. The others: the balance of the system address of the token. */
  held: number;
  /** The share of the ERC-20 supply that is held; null when the service gives none. */
  heldShare: number | null;
  free: number;
  freeShare: number | null;
}

/** USDC first, from its reserve when it was read, then each stablecoin checked by its system address. */
export function erc20Split(reserve: Pick<Reserve, "usd" | "erc20"> | null, rows: readonly Pick<RealSupply, "symbol" | "proof" | "erc20">[]): Erc20Split[] {
  const usdc: Erc20Split[] = reserve ? [{ symbol: "USDC", supply: reserve.erc20.supplyUsd, held: reserve.usd, heldShare: reserve.erc20.reserveShareOfErc20, free: reserve.erc20.outsideReserveUsd, freeShare: reserve.erc20.outsideReserveShareOfErc20 }] : [];
  return [...usdc, ...rows.map(({ symbol, proof, erc20 }): Erc20Split => ({ symbol, supply: erc20.supplyUnits, held: proof.onHyperEvmUnits, heldShare: erc20.systemShareOfErc20, free: erc20.freeUnits, freeShare: erc20.freeShareOfErc20 }))];
}
