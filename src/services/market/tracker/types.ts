export interface Wallet {
  id: number;
  address: string;
  name: string;
  addedAt: Date;
}

export interface UserWallet {
  id: number;
  userId: number;
  walletId: number;
  wallet?: {
    id: number;
    address: string;
    addedAt: Date;
  };
  name?: string;
  address?: string;
  addedAt: Date;
}

export interface WalletResponse {
  data: UserWallet[];
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
}

export interface AddWalletResponse {
  success: boolean;
  userWallet?: UserWallet;
  message?: string;
  xpGranted?: number; // XP granted for this action (if any)
}

interface InitializeParams {
  privyUserId: string;
  username: string;
  privyToken: string;
}

// Types pour le store use-wallets
export interface WalletsState {
  wallets: Wallet[];
  userWallets: UserWallet[];
  activeWalletId: number | null;
  loading: boolean;
  error: string | null;

  initialize: (params: InitializeParams) => Promise<void>;
  reloadWallets: () => Promise<void>;
  addWallet: (address: string, name?: string, walletListId?: number) => Promise<{ xpGranted?: number } | void>;
  bulkAddWallets: (wallets: Array<{ address: string; name?: string }>, walletListId?: number) => Promise<{ total: number; added: number; skipped: number; errors: Array<{ address: string; reason: string }> }>;
  removeWallet: (id: number) => Promise<void>;
  bulkDeleteWallets: (walletIds: number[]) => Promise<{ total: number; deleted: number; failed: number; errors: Array<{ walletId: number; reason: string }> }>;
  setActiveWallet: (id: number | null) => void;
  reorderWallets: (newOrder: number[]) => void;
  getActiveWallet: () => Wallet | undefined;
}

/**
 * Types pour les services de wallets
 */

/**
 * Balance de token Hyperliquid
 */
export interface HyperliquidBalance {
  coin: string;
  token: number;
  hold: string;
  total: string;
  entryNtl: string;
}

/**
 * Réponse de l'API Hyperliquid pour les balances de tokens
 */
export interface HyperliquidSpotState {
  balances: HyperliquidBalance[];
  /** Only on accounts whose spot balances back their perps: token index, amount. */
  tokenToAvailableAfterMaintenance?: [number, string][];
  /** Only on portfolio margin accounts. */
  portfolioMarginRatio?: string;
}

/**
 * Types pour les positions perp de Hyperliquid
 */
interface HyperliquidPerpPosition {
  coin: string;
  cumFunding: {
    allTime: string;
    sinceChange: string;
    sinceOpen: string;
  };
  entryPx: string;
  leverage: {
    rawUsd: string;
    type: string;
    value: number;
  };
  /** Null when no price would liquidate the position. */
  liquidationPx: string | null;
  marginUsed: string;
  maxLeverage: number;
  positionValue: string;
  returnOnEquity: string;
  szi: string;
  unrealizedPnl: string;
}

export interface HyperliquidPerpAssetPosition {
  position: HyperliquidPerpPosition;
  type: string;
}

interface HyperliquidMarginSummary {
  accountValue: string;
  totalMarginUsed: string;
  totalNtlPos: string;
  totalRawUsd: string;
}

export interface HyperliquidPerpResponse {
  assetPositions: HyperliquidPerpAssetPosition[];
  crossMaintenanceMarginUsed: string;
  crossMarginSummary: HyperliquidMarginSummary;
  marginSummary: HyperliquidMarginSummary;
  time: number;
  withdrawable: string;
}

/** Hyperliquid's account abstraction modes (`userAbstraction`). */
export type HyperliquidAccountMode = "unifiedAccount" | "portfolioMargin" | "disabled" | "default" | "dexAbstraction";

/** A wallet's perps on Hyperliquid and on every HIP-3 DEX, as one account. Amounts in dollars. */
export interface WalletPerpAccount {
  assetPositions: HyperliquidPerpAssetPosition[];
  mode: HyperliquidAccountMode;
  /** The money behind the positions is in the spot balances, which already count it. */
  collateralInSpot: boolean;
  /** What the perps add to the value of the wallet: 0 when `collateralInSpot`. */
  accountValue: number;
  /** The money behind the positions. Null when Hyperliquid gives no such figure. */
  equity: number | null;
  marginUsed: number;
  /** Maintenance margin over the money that covers it, on the DEX or token closest to its limit. */
  maintenanceRatio: number | null;
  withdrawable: number | null;
  /** A HIP-3 DEX could not be read: positions and value may be missing. */
  hip3Unread: boolean;
}

/**
 * Types pour les listes de wallets
 */
export interface WalletList {
  id: number;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
  userId: number;
  isPublic: boolean;
  creator: {
    id: number;
    name: string | null;
  };
  items: WalletListItem[];
  itemsCount: number;
}

export interface WalletListItem {
  id: number;
  walletListId: number;
  userWalletId: number;
  addedAt: Date;
  notes: string | null;
  order: number | null;
  userWallet: {
    id: number;
    name: string | null;
    addedAt: Date;
    User: {
      id: number;
      name: string | null;
    };
    Wallet: {
      id: number;
      address: string;
      addedAt: Date;
    };
  };
}

export interface CreateWalletListInput {
  name: string;
  description?: string;
  isPublic?: boolean;
}

export interface UpdateWalletListInput {
  name?: string;
  description?: string;
  isPublic?: boolean;
}

export interface CreateWalletListItemInput {
  userWalletId: number;
  notes?: string;
  order?: number;
}

export interface WalletListResponse {
  data: WalletList[];
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
}

/**
 * Types pour le store wallet lists
 */
export interface WalletListsState {
  userLists: WalletList[];
  publicLists: WalletList[];
  activeListId: number | null;
  activeListItems: WalletListItem[];
  loading: boolean;
  error: string | null;

  // Actions
  initialize: () => Promise<void>;
  loadUserLists: (params?: { search?: string; limit?: number }) => Promise<void>;
  loadPublicLists: (params?: { search?: string; limit?: number }) => Promise<void>;
  createList: (data: CreateWalletListInput) => Promise<WalletList & { xpGranted?: number }>;
  updateList: (id: number, data: UpdateWalletListInput) => Promise<WalletList>;
  deleteList: (id: number) => Promise<void>;
  copyList: (id: number) => Promise<WalletList>;

  // Items management
  loadListItems: (listId: number) => Promise<void>;
  addWalletToList: (listId: number, data: CreateWalletListItemInput) => Promise<WalletListItem | void>;
  removeWalletFromList: (itemId: number) => Promise<void>;
  setActiveList: (id: number) => void;

  // Utility
  clearError: () => void;
  refreshUserLists: () => Promise<void>;
  refreshListItems: (listId: number) => Promise<void>;
  getListItems: (listId: number) => Promise<WalletListItem[]>;
}