/**
 * Reads of a wallet's HyperCore account, sent to Hyperliquid by the visitor's browser.
 */

import { postExternal } from "@/services/api/axios-config";
import { withErrorHandling } from "@/services/api/error-handler";
import { API_URLS } from "@/services/api/constants";
import type { HyperliquidAccountMode, HyperliquidPerpResponse, HyperliquidSpotState } from "./types";

const HYPERLIQUID_INFO_URL = `${API_URLS.HYPERLIQUID_API}/info`;

/** Spot balances, with the margin figures of the account when they back its perps (weight 2). */
export function fetchSpotState(user: string): Promise<HyperliquidSpotState> {
  return withErrorHandling(async () => {
    const data = await postExternal<HyperliquidSpotState>(HYPERLIQUID_INFO_URL, { type: "spotClearinghouseState", user });
    // An account without a token answers an empty list. Anything else was not a read.
    if (!Array.isArray(data?.balances)) throw new Error("Spot balances unreadable");
    return data;
  }, "fetching Hyperliquid spot balances");
}

/** Positions and margin on one perp DEX, "" for Hyperliquid's own (weight 2). */
export function fetchPerpState(user: string, dex = ""): Promise<HyperliquidPerpResponse> {
  return withErrorHandling(async () => {
    const data = await postExternal<HyperliquidPerpResponse>(HYPERLIQUID_INFO_URL, {
      type: "clearinghouseState",
      user,
      ...(dex ? { dex } : {}),
    });
    if (!Array.isArray(data?.assetPositions)) throw new Error("Perp positions unreadable");
    return data;
  }, "fetching Hyperliquid perp positions");
}

/** How the account's spot and perp balances relate (weight 20). */
export function fetchAccountMode(user: string): Promise<HyperliquidAccountMode> {
  return withErrorHandling(
    () => postExternal<HyperliquidAccountMode>(HYPERLIQUID_INFO_URL, { type: "userAbstraction", user }),
    "fetching Hyperliquid account mode"
  );
}
