import { useMemo, useCallback } from 'react';
import { HoldingDisplay, PerpHoldingDisplay } from "@/components/types/wallet.types";
import { SpotToken } from "@/services/market/spot/types";
import { findSpotToken, spotBalancePrice, type SpotMarks } from "@/services/market/spot/spotMarks";
import { PerpMarketData } from "@/services/market/perp/types";
import { 
  HyperliquidBalance as SpotBalance,
  HyperliquidPerpResponse as PerpPositions,
  HyperliquidPerpAssetPosition
} from "@/services/market/tracker/types";

interface UseHoldingsConverterProps {
  viewType: "spot" | "perp";
  spotBalances?: SpotBalance[];
  perpPositions?: PerpPositions | null;
  spotMarketTokens?: SpotToken[];
  spotMarks: SpotMarks | null;
  perpMarketTokens?: PerpMarketData[];
  isMounted: boolean;
}

export function useHoldingsConverter({
  viewType,
  spotBalances,
  perpPositions,
  spotMarketTokens,
  spotMarks,
  perpMarketTokens,
  isMounted
}: UseHoldingsConverterProps) {
  // Normaliser les noms de token pour faciliter la correspondance
  const normalizeTokenName = useCallback((name: string): string => {
    return name.toLowerCase().trim().replace('@', '');
  }, []);

  // Convertir les balances en holdings enrichis avec le marché spot
  const convertedHoldings = useMemo(() => {
    if (!isMounted) return [];
    
    if (viewType === "spot" && spotBalances && spotMarketTokens) {
      return spotBalances.map(balance => {
        const marketToken = findSpotToken(balance.coin, spotMarketTokens);
        const price = spotBalancePrice(balance, spotMarketTokens, spotMarks);

        const holding: HoldingDisplay = {
          id: `${balance.coin}-${balance.token || 'USDC'}`,
          coin: balance.coin,
          token: "USDC",
          total: balance.total,
          totalValue: price === null ? null : price * parseFloat(balance.total),
          entryNtl: balance.entryNtl || "0",
          price,
          change24h: marketToken ? Number(marketToken.change24h) : null,
          logo: marketToken?.logo || undefined,
        };
        
        return holding;
      });
    } else if (viewType === "perp" && perpPositions && perpMarketTokens) {
      return perpPositions.assetPositions.map((position: HyperliquidPerpAssetPosition) => {
        const normalizedPositionCoin = normalizeTokenName(position.position.coin);
        
        // Rechercher le token dans les données de marché perp
        const marketToken = perpMarketTokens.find(t => {
          const normalizedMarketName = normalizeTokenName(t.name);
          return normalizedMarketName === normalizedPositionCoin;
        });
        
        const szi = parseFloat(position.position.szi);
        const entryPx = parseFloat(position.position.entryPx);
        const marginUsed = parseFloat(position.position.marginUsed);
        const liquidationPx = position.position.liquidationPx;
        // Hyperliquid values the position at its mark: size times entry is the cost, not the value.
        const positionValue = parseFloat(position.position.positionValue);

        const holding: PerpHoldingDisplay = {
          id: `${position.position.coin}-${szi > 0 ? 'long' : 'short'}`,
          coin: position.position.coin,
          type: szi > 0 ? 'Long' : 'Short',
          marginUsed: position.position.marginUsed,
          marginUsedValue: marginUsed,
          positionValue: position.position.positionValue,
          positionValueNum: positionValue,
          entryPrice: position.position.entryPx,
          entryPriceNum: entryPx,
          liquidation: liquidationPx,
          liquidationNum: liquidationPx === null ? null : parseFloat(liquidationPx),
          logo: marketToken?.logo || undefined,
          price: positionValue / Math.abs(szi),
          // Nouvelles propriétés
          leverage: {
            type: position.position.leverage.type,
            value: position.position.leverage.value
          },
          szi: position.position.szi,
          unrealizedPnl: position.position.unrealizedPnl,
          funding: (-parseFloat(position.position.cumFunding.sinceOpen)).toString(),
        };
        
        return holding;
      });
    }
    return [];
  }, [isMounted, viewType, spotBalances, perpPositions, spotMarketTokens, spotMarks, perpMarketTokens, normalizeTokenName]);

  return { convertedHoldings };
} 