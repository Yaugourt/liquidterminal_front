/**
 * The two replaced pages whose new address cannot be read off the old one, so `moved-pages.json` cannot hold them: their
 * own layout finds it. Pure and without an import: `scripts/check-section-switch.mjs` runs both.
 */

/** A row of `GET /market/spot`: one pair, named after its base token as today's pages write it (UBTC is "BTC"). */
export interface ShownPair {
  name: string;
  tokenId: string;
  volume: number;
}

/**
 * The token the page of today opens for `/market/spot/<name>`: that of the most traded pair shown under this name. A name
 * is not unique, so null when no pair carries it, or when two tokens carry it with nothing to tell them apart.
 */
export function spotTokenIdShown(pairs: readonly ShownPair[], name: string): string | null {
  const wanted = name.toLowerCase();
  const named = pairs.filter((pair) => pair.name.toLowerCase() === wanted).sort((a, b) => b.volume - a.volume);
  if (named.length === 0) return null;
  const [top] = named;
  return named.some((pair) => pair.tokenId !== top.tokenId && pair.volume >= top.volume) ? null : top.tokenId;
}

/**
 * The rebuilt page behind `/market/hip4/<coin>`. A side coin is `#<10 * outcome + side>` and an outcome has two sides,
 * 0 and 1; null for any other text.
 */
export function hip4OutcomePath(coin: string): string | null {
  const digits = /^#(\d{1,10})$/.exec(coin)?.[1];
  if (digits === undefined || Number(digits) % 10 > 1) return null;
  return `/hip4/outcome/${Math.floor(Number(digits) / 10)}`;
}
