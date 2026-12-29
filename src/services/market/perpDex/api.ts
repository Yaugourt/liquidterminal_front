import { get, postExternal } from '../../api/axios-config';
import { withErrorHandling } from '../../api/error-handler';
import { API_URLS } from '../../api/constants';
import {
  PerpDexApiResponse,
  PerpDex,
  PerpDexRaw,
  AllPerpMetasResponse,
  PerpMetaAsset,
  CollateralToken,
  COLLATERAL_TOKEN_MAP,
  PastAuctionsPerpApiResponse,
  PastAuctionPerp,
  PastAuctionPerpRawNew,
  isPastAuctionPerpNew
} from './types';

/**
 * Transforme les données brutes d'un PerpDex en format utilisable
 */
const transformPerpDex = (raw: PerpDexRaw): PerpDex => {
  const assets = raw.assetToStreamingOiCap.map(([name, cap]) => ({
    name,
    streamingOiCap: parseFloat(cap)
  }));

  const subDeployers = raw.subDeployers.map(([permission, addresses]) => ({
    permission,
    addresses
  }));

  const totalOiCap = assets.reduce((sum, asset) => sum + asset.streamingOiCap, 0);

  return {
    name: raw.name,
    fullName: raw.fullName,
    deployer: raw.deployer,
    oracleUpdater: raw.oracleUpdater,
    feeRecipient: raw.feeRecipient,
    assets,
    subDeployers,
    totalAssets: assets.length,
    totalOiCap
  };
};

/**
 * Récupère la liste des PerpDexs depuis l'API Hyperliquid
 */
export const fetchPerpDexs = async (): Promise<PerpDex[]> => {
  return withErrorHandling(async () => {
    const url = `${API_URLS.HYPERLIQUID_API}/info`;
    const response = await postExternal<PerpDexApiResponse>(url, { type: 'perpDexs' });
    
    // Filter out null values and transform
    const validDexs = response.filter((dex): dex is PerpDexRaw => dex !== null);
    return validDexs.map(transformPerpDex);
  }, 'fetching perp dexs');
};

// ============================================
// allPerpMetas API
// ============================================

/**
 * Asset with collateral token info
 */
export interface PerpMetaAssetWithCollateral extends PerpMetaAsset {
  collateralToken: CollateralToken | null;
}

/**
 * Parsed metadata for all DEXs
 */
export interface ParsedPerpMetas {
  dexMetas: Map<string, PerpMetaAssetWithCollateral[]>;
  dexCollateral: Map<string, CollateralToken | null>; // Map of dexName -> collateral token (null: not USDC)
  /** Spot token index of each DEX's collateral, by DEX name. */
  dexCollateralIndex: Map<string, number>;
  allAssets: PerpMetaAssetWithCollateral[];
  /**
   * Native perp names in `allPerpMetas[0].universe` order, which is the index
   * order of the native contexts (dex '') of the allDexsAssetCtxs socket.
   * Append-only: a new listing takes the next index.
   */
  nativeNames: string[];
}

/**
 * Extract DEX name from asset name (e.g., "xyz:AAPL" -> "xyz")
 */
const extractDexName = (assetName: string): string => {
  const parts = assetName.split(':');
  return parts.length > 1 ? parts[0] : '';
};

/**
 * Récupère les métadonnées de tous les perps (allPerpMetas)
 * Note: Index 0 is native perps, indices 1+ are HIP-3 DEXs
 */
export const fetchAllPerpMetas = async (): Promise<ParsedPerpMetas> => {
  return withErrorHandling(async () => {
    const url = `${API_URLS.HYPERLIQUID_UI_API}/info`;
    const response = await postExternal<AllPerpMetasResponse>(url, { type: 'allPerpMetas' });
    
    const dexMetas = new Map<string, PerpMetaAssetWithCollateral[]>();
    const dexCollateral = new Map<string, CollateralToken | null>();
    const dexCollateralIndex = new Map<string, number>();
    const allAssets: PerpMetaAssetWithCollateral[] = [];
    const nativeNames = (response[0]?.universe ?? []).map((asset) => asset.name);
    
    // Process each DEX entry (skip index 0 which is native perps)
    response.forEach((dex, index) => {
      if (!dex || index === 0) return; // Skip native perps
      
      const dexAssets = dex.universe || [];
      // Collateral token: 0 is USDC; any other token stays unnamed (null), never defaulted to USDC.
      const collateralToken = COLLATERAL_TOKEN_MAP[dex.collateralToken ?? 0] ?? null;
      
      // Group assets by DEX name
      dexAssets.forEach((asset: PerpMetaAsset) => {
        const dexName = extractDexName(asset.name);
        if (!dexName) return;
        
        // Store collateral for this DEX
        if (!dexCollateral.has(dexName)) {
          dexCollateral.set(dexName, collateralToken);
          dexCollateralIndex.set(dexName, dex.collateralToken ?? 0);
        }
        
        const assetWithCollateral: PerpMetaAssetWithCollateral = {
          ...asset,
          collateralToken
        };
        
        if (!dexMetas.has(dexName)) {
          dexMetas.set(dexName, []);
        }
        dexMetas.get(dexName)!.push(assetWithCollateral);
        allAssets.push(assetWithCollateral);
      });
    });
    
    return { dexMetas, dexCollateral, dexCollateralIndex, allAssets, nativeNames };
  }, 'fetching all perp metas');
};

// ============================================
// Past Auctions Perp API (Hypurrscan)
// ============================================

/**
 * Extract symbol from coin name (e.g., "cash:TSLA" -> "TSLA")
 */
const extractSymbol = (coin: string): string => {
  const parts = coin.split(':');
  return parts.length > 1 ? parts[1] : coin;
};

/**
 * Transform raw auction data (new format) to parsed format
 * Uses gasUsed field (absolute value) for the gas price
 */
const transformPastAuction = (raw: PastAuctionPerpRawNew): PastAuctionPerp => {
  const { action } = raw;
  const { assetRequest, dex, schema } = action.registerAsset;

  // Use gasUsed from root level with absolute value (can be negative in API response)
  const gasValue = raw.gasUsed !== undefined ? Math.abs(raw.gasUsed) : null;

  return {
    time: new Date(raw.time),
    user: raw.user,
    coin: assetRequest.coin,
    symbol: extractSymbol(assetRequest.coin),
    dex,
    dexFullName: schema?.fullName ?? null,
    oraclePx: parseFloat(assetRequest.oraclePx),
    szDecimals: assetRequest.szDecimals,
    marginTableId: assetRequest.marginTableId,
    onlyIsolated: assetRequest.onlyIsolated,
    block: raw.block,
    hash: raw.hash,
    error: raw.error,
    maxGas: gasValue
  };
};

/**
 * Fetches past perp auctions (Hypurrscan's feed, relayed and cached by the backend)
 * Filters only new format entries (with action.registerAsset)
 */
export const fetchPastAuctionsPerp = async (): Promise<PastAuctionPerp[]> => {
  return withErrorHandling(async () => {
    const response = await get<{ success: boolean; data: PastAuctionsPerpApiResponse }>('/market/auction/perp');

    // Filter only new format entries and transform
    return response.data
      .filter(isPastAuctionPerpNew)
      .map(transformPastAuction);
  }, 'fetching past perp auctions');
};

