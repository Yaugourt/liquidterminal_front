import { useMemo } from "react";
import { useWalletsBalances } from "@/services/market/tracker/hooks/useWalletsBalances";
import { useSpotTokens } from "@/services/market/spot/hooks/useSpotMarket";
import { spotBalancePrice, useSpotMarks } from "@/services/market/spot/spotMarks";
import { useDelegatorSummary } from "@/services/explorer/validator/hooks/delegator/useDelegatorSummary";
import { useHypeLivePrice } from "@/services/market/hype/hooks/useHypePrice";
import { useVaultDeposits } from "@/services/explorer/vault/hooks/useVaultDeposits";
import {
  evmTokensValueOutsideDefi,
  useDefiPositions,
  useEvmComposition,
  useWalletNfts,
} from "@/services/market/tracker/hyperfolio";

interface UseAddressBalanceOptions {
  /**
   * Also fold HyperEVM balances (wallet tokens, DeFi positions, NFTs — via the
   * Hyperfolio proxy) into the totals. Off by default: the explorer address
   * page has no EVM panels and should not open those feeds.
   */
  includeEvm?: boolean;
}

export function useAddressBalance(address: string, options: UseAddressBalanceOptions = {}) {
  const evmAddress = options.includeEvm ? address : "";
  // Utiliser les hooks directement dans le composant
  const { spotBalances, perpPositions, isLoading: balancesLoading, error: balancesError, refresh: refreshBalances } = useWalletsBalances(address);
  const { data: spotMarketTokens, isLoading: tokensLoading, refetch: refreshTokens } = useSpotTokens({ limit: 100 });
  const { marks, isLoading: marksLoading } = useSpotMarks();
  const { summary: stakingSummary, isLoading: stakingLoading, refetch: refreshStaking } = useDelegatorSummary(address);
  const hypePrice = useHypeLivePrice();
  // Vault equity from HL userVaultEquities (keyless); folded into the totals below.
  const { totalEquity: vaultTotal, isRead: vaultRead, isLoading: vaultLoading } = useVaultDeposits(address);

  // HyperEVM side (Hyperfolio). Positions stream in protocol by protocol, so
  // the DeFi figure grows until `defi.status === "complete"`.
  const evm = useEvmComposition(evmAddress);
  const defi = useDefiPositions(evmAddress);
  const nfts = useWalletNfts(evmAddress, 1);

  const evmBalances = useMemo(() => {
    const composition = evm.composition;
    // Receipt tokens (kHYPE, hb*, vault shares…) sit both in the wallet
    // composition and inside a DeFi position — count the overlap once, on the DeFi side.
    const evmBalance = evmTokensValueOutsideDefi(composition, defi.protocols);
    const defiBalance = defi.protocols.reduce((sum, p) => sum + p.totalValue, 0);
    return {
      evmBalance,
      defiBalance,
      nftBalance: nfts.totalValue,
      evmAvailable: Boolean(composition) || defi.status === "complete",
    };
  }, [evm.composition, defi.protocols, defi.status, nfts.totalValue]);

  // Calculer les statistiques du portefeuille
  const balances = useMemo(() => {
    if (!perpPositions) {
      return {
        totalBalance: 0,
        spotBalance: 0,
        perpBalance: 0,
        vaultBalance: 0,
        stakedBalance: 0,
        evmBalance: 0,
        defiBalance: 0,
        nftBalance: 0,
        perpInSpot: false,
        hip3Unread: false,
        unpriced: [] as string[],
        unread: { spot: true, perps: true, vault: true, staked: true },
      };
    }

    // Each token at its price; one without a price is named, not counted as worth nothing.
    const unpriced: string[] = [];
    let spotTotal = 0;
    for (const balance of spotBalances) {
      const amount = parseFloat(balance.total);
      if (!(amount > 0)) continue;
      const price = spotBalancePrice(balance, spotMarketTokens, marks);
      if (price === null) unpriced.push(balance.coin);
      else spotTotal += amount * price;
    }

    // Every DEX, and nothing when the money behind the perps is already in the tokens above.
    const perpTotal = perpPositions.accountValue;

    // Calculer le total staké en $ (delegated + undelegated)
    const stakedTotal = stakingSummary && hypePrice ? 
      (parseFloat(stakingSummary.delegated) + parseFloat(stakingSummary.undelegated)) * hypePrice : 0;

    const { evmBalance, defiBalance, nftBalance } = evmBalances;

    return {
      totalBalance: spotTotal + perpTotal + vaultTotal + stakedTotal + evmBalance + defiBalance + nftBalance,
      spotBalance: spotTotal,
      perpBalance: perpTotal,
      vaultBalance: vaultTotal,
      stakedBalance: stakedTotal,
      evmBalance,
      defiBalance,
      nftBalance,
      /** Unified or portfolio margin account: the perps' money is counted in `spotBalance`. */
      perpInSpot: perpPositions.collateralInSpot,
      /** A HIP-3 DEX was not read: `perpBalance` may be short of it. */
      hip3Unread: perpPositions.hip3Unread,
      /** Tokens held that nobody gave a price for: left out of the totals. */
      unpriced,
      /** Parts not read (yet, or the read failed): their 0 is not a balance. */
      unread: {
        spot: false,
        perps: false,
        vault: !vaultRead,
        staked: !stakingSummary || (!hypePrice && parseFloat(stakingSummary.delegated) + parseFloat(stakingSummary.undelegated) > 0),
      },
    };
  }, [spotBalances, perpPositions, spotMarketTokens, marks, stakingSummary, hypePrice, vaultTotal, vaultRead, evmBalances]);

  /** What the total does not hold ("vault not read", "2 tokens not priced"); null when nothing is missing. */
  const leftOut = useMemo(() => {
    const { unread, hip3Unread, unpriced } = balances;
    const evmParts = options.includeEvm
      ? [
          !evm.composition && evm.error ? "EVM wallet" : null,
          defi.protocols.length === 0 && (defi.status === "error" || defi.status === "rate-limited") ? "DeFi" : null,
          nfts.totalItems === 0 && nfts.error ? "NFTs" : null,
        ].filter((part) => part !== null)
      : [];
    const missing = [
      ...(unread.spot ? ["spot"] : []),
      ...(unread.perps ? ["perps"] : hip3Unread ? ["HIP-3 DEXs"] : []),
      ...(unread.vault ? ["vault"] : []),
      ...(unread.staked ? ["staked"] : []),
      ...(evmParts.length === 3 ? ["HyperEVM"] : evmParts),
    ].map((part) => `${part} not read`);
    if (unpriced.length > 0) missing.push(`${unpriced.length} token${unpriced.length > 1 ? "s" : ""} not priced`);
    return missing.length > 0 ? missing.join(" · ") : null;
  }, [balances, options.includeEvm, evm.composition, evm.error, defi.protocols, defi.status, nfts.totalItems, nfts.error]);

  const refresh = async () => {
    await Promise.all([refreshBalances(), refreshTokens(), refreshStaking()]);
    if (options.includeEvm) {
      evm.refetch();
      defi.refresh();
      nfts.refetch();
    }
  };

  return {
    balances,
    leftOut,
    /** Raw spot balances (HL `spotClearinghouseState`) — for the distribution chart. */
    spotBalances,
    /** Raw perp clearinghouse state (open positions, margin) — for callers
     *  that need position-level detail without opening a second feed. */
    perpPositions,
    isLoading: balancesLoading || tokensLoading || marksLoading || stakingLoading || vaultLoading,
    /** The account itself could not be read. A failed part is in `balances.unread`. */
    error: balancesError,
    /** HyperEVM feeds still loading (kept apart so HyperCore cards render first). */
    evmLoading: options.includeEvm
      ? (evm.isLoading && !evm.composition) || defi.status === "streaming" || (nfts.isLoading && nfts.totalItems === 0)
      : false,
    evmError: options.includeEvm ? evm.error ?? (defi.status === "error" || defi.status === "rate-limited" ? new Error(defi.error ?? "HyperEVM data unavailable") : null) : null,
    evmAvailable: evmBalances.evmAvailable,
    refresh
  };
} 