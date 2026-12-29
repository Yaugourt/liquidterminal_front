import { env } from "@/lib/env";
import { serverFetch } from "@/lib/backendCaller";
import { ENDPOINTS } from "@/services/api/constants";
import { hip4OutcomePath, spotTokenIdShown, type ShownPair } from "@/lib/moved-lookups";

/** A lookup is awaited before the page renders: a slow backend must cost the redirect, not the page. */
const TIMEOUT_MS = 2500;
/** Which token a name shows and which outcomes exist change rarely. */
const REVALIDATE_S = 3600;

/** The body of a backend answer, or null when it did not give one. */
async function read<T>(path: string): Promise<T | null> {
  try {
    const res = await serverFetch(`${env.NEXT_PUBLIC_API}${path}`, { next: { revalidate: REVALIDATE_S }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** The rebuilt page of the token `/market/spot/<name>` shows today; null when the page of today has to stay. */
export async function rebuiltSpotToken(name: string): Promise<string | null> {
  const [market, tokens] = await Promise.all([
    // The read the page of today looks the name up in.
    read<{ data?: ShownPair[] }>("/market/spot?limit=1000"),
    read<{ data?: { tokens?: { data?: { rows?: Array<{ index: number; tokenId: string }> } | null } } }>(ENDPOINTS.SPOT_TOKENS),
  ]);
  const tokenId = spotTokenIdShown(market?.data ?? [], name);
  const token = tokens?.data?.tokens?.data?.rows?.find((row) => row.tokenId === tokenId);
  return token ? `/spot/token/${token.index}` : null;
}

/**
 * The rebuilt page of the market `/market/hip4/<coin>` shows; null when the page of today has to stay: not a side coin,
 * or an outcome the rebuilt page does not hold (an old settled one) or cannot read now.
 */
export async function rebuiltHip4Outcome(coin: string): Promise<string | null> {
  const address = hip4OutcomePath(coin);
  if (address === null) return null;
  const outcome = address.slice(address.lastIndexOf("/") + 1);
  return (await read(`${ENDPOINTS.HIP4_MARKET}/outcome/${outcome}`)) ? address : null;
}
