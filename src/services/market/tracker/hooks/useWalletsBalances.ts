import { useDataFetching } from "@/hooks/useDataFetching";
import { mapTokenBalances } from "@/lib/tokenNameMapper";
import { readWalletAccount } from "../walletAccount";
import type { HyperliquidBalance, WalletPerpAccount } from "../types";

interface WalletBalancesData {
  spotBalances: HyperliquidBalance[];
  perpPositions: WalletPerpAccount | null;
}

/** Tokens and perps (every DEX) of one wallet; nothing is read without an address. */
export const useWalletsBalances = (address?: string) => {
  const { data, isLoading, error, refetch } = useDataFetching<WalletBalancesData>({
    fetchFn: async () => {
      if (!address?.trim()) return { spotBalances: [], perpPositions: null };
      const { spotBalances, perps } = await readWalletAccount(address);
      return { spotBalances: mapTokenBalances(spotBalances), perpPositions: perps };
    },
    // Every 15 s, browser-direct to Hyperliquid (the visitor's own IP budget):
    // weight 4, plus 2 per HIP-3 DEX where the wallet has something.
    refreshInterval: 15000,
    maxRetries: 3,
    dependencies: [address],
  });

  return {
    spotBalances: data?.spotBalances || [],
    perpPositions: data?.perpPositions || null,
    isLoading,
    error,
    refresh: refetch,
  };
};
