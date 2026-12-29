// Types pour les positions spot
interface Holding {
  coin: string;
  token: string;
  total: string;
  entryNtl: string;
  price?: string;
  logo?: string;
}

// Types pour les positions perp
interface PerpHolding {
  coin: string;
  type: 'Short' | 'Long';
  marginUsed: string;
  positionValue: string;
  entryPrice: string;
  liquidation: string | null;
  logo?: string;
}

// Types étendus pour l'affichage
export interface PerpHoldingDisplay extends PerpHolding {
  id: string;
  marginUsedValue: number;
  positionValueNum: number;
  entryPriceNum: number;
  /** Null when the position has no liquidation price. */
  liquidationNum: number | null;
  /** Mark, from the position itself. */
  price: number;
  type: 'Short' | 'Long';
  marginUsed: string;
  positionValue: string;
  // Nouvelles propriétés
  leverage: {
    type: string;
    value: number;
  };
  szi: string;
  unrealizedPnl: string;
  funding: string;
}

export interface HoldingDisplay extends Omit<Holding, 'price'> {
  id: string;
  /** Null when nobody gives a price for the token. */
  totalValue: number | null;
  price: number | null;
  /** 24 h change of the price, in percent; null outside the token list. */
  change24h: number | null;
  total: string;
}

// Type commun pour le tri
export type SortableHolding = HoldingDisplay | PerpHoldingDisplay;
 