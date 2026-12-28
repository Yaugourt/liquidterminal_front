import type { SearchResult, SearchResultKind } from "./types";

/**
 * Query-side of the global search: exact-pattern detection (address, tx,
 * block) plus scored matching over the loaded index.
 */

/** Order of the groups that match equally well; the group with the best match comes first. */
export const KIND_ORDER: SearchResultKind[] = [
  "address",
  "transaction",
  "block",
  "spot-token",
  "perp-market",
  "hip3-dex",
  "validator",
  "vault",
  "project",
  "wiki",
  "page",
];

export const KIND_LABELS: Record<SearchResultKind, string> = {
  address: "Addresses",
  transaction: "Transactions",
  block: "Blocks",
  "spot-token": "Spot tokens",
  "perp-market": "Perp markets",
  "hip3-dex": "HIP-3 DEXs",
  validator: "Validators",
  vault: "Vaults",
  project: "Projects",
  wiki: "Wiki",
  page: "Pages",
};

const MAX_PER_KIND = 5;

/** An exact on-chain identifier typed in the box beats every fuzzy match. */
export function detectPattern(rawQuery: string): SearchResult | null {
  const q = rawQuery.trim();
  if (/^\d{2,}$/.test(q)) {
    return {
      id: `block-${q}`,
      kind: "block",
      label: `Block #${q}`,
      sublabel: "Open in explorer",
      href: `/explorer/block/${q}`,
    };
  }
  if (/^0x[a-fA-F0-9]{64}$/.test(q)) {
    return {
      id: `tx-${q}`,
      kind: "transaction",
      label: `Transaction ${q.slice(0, 10)}…${q.slice(-6)}`,
      sublabel: "Open in explorer",
      href: `/explorer/transaction/${q}`,
    };
  }
  if (/^0x[a-fA-F0-9]{40}$/.test(q)) {
    return {
      id: `address-${q}`,
      kind: "address",
      label: `Address ${q.slice(0, 8)}…${q.slice(-6)}`,
      sublabel: "Open in explorer",
      href: `/explorer/address/${q}`,
    };
  }
  return null;
}

function nameScore(name: string, q: string): number {
  if (name === q) return 4;
  if (name.startsWith(q)) return 3;
  if (name.includes(` ${q}`) || name.includes(`-${q}`)) return 2;
  return name.includes(q) ? 1 : 0;
}

function scoreOf(result: SearchResult, q: string): number {
  const best = [result.label, ...(result.aliases ?? [])].reduce((top, name) => Math.max(top, nameScore(name.toLowerCase(), q)), 0);
  if (best > 0) return best;
  if (result.sublabel?.toLowerCase().includes(q)) return 0.5;
  return 0;
}

export interface SearchGroup {
  kind: SearchResultKind;
  label: string;
  results: SearchResult[];
}

/** Score the index against the query and shape it into capped groups, the best match first: Enter opens what was typed. */
export function searchIndex(index: SearchResult[], rawQuery: string): SearchGroup[] {
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 1) return [];

  // The closest label first; a row found by its other texts keeps its place in the index (the busiest markets first).
  const extraLetters = (result: SearchResult) => (result.label.toLowerCase().includes(q) ? result.label.length : Number.MAX_SAFE_INTEGER);

  const scored = new Map<SearchResultKind, Array<{ result: SearchResult; score: number }>>();
  for (const result of index) {
    const score = scoreOf(result, q);
    if (score <= 0) continue;
    const bucket = scored.get(result.kind) ?? [];
    bucket.push({ result, score });
    scored.set(result.kind, bucket);
  }

  const groups: Array<SearchGroup & { best: number }> = [];
  for (const kind of KIND_ORDER) {
    const bucket = scored.get(kind);
    if (!bucket?.length) continue;
    bucket.sort((a, b) => b.score - a.score || extraLetters(a.result) - extraLetters(b.result));
    groups.push({
      kind,
      label: KIND_LABELS[kind],
      results: bucket.slice(0, MAX_PER_KIND).map((entry) => entry.result),
      best: bucket[0].score,
    });
  }
  return groups.sort((a, b) => b.best - a.best);
}
