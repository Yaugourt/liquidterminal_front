import unit from "../../../../public/unit.json";

/**
 * A spot rule matches the token's name on Hyperliquid, not the one parts of the
 * site write: `UBTC` is read "BTC". `public/unit.json` holds the pairs (real
 * name, written name). One written name, PUMP, is also the real name of another
 * token, so it is never mapped without asking.
 */
const WRITTEN: ReadonlyMap<string, string> = new Map(
  Object.entries(unit)
    // "USDT_USDC" is how one page names the USDT0 pair, not a name of the token.
    .filter(([, written]) => !written.includes("_"))
    .map(([real, written]) => [real, written.toUpperCase()])
);

/** Written names that are also a token of their own on Hyperliquid (checked in the recorded `/spot/tokens`). */
const ALSO_REAL: ReadonlySet<string> = new Set(["PUMP"]);

/** A token as a reader knows it, with its real name where the two differ: "BTC (UBTC)". */
export function spotNameText(real: string): string {
  const written = WRITTEN.get(real);
  return written ? `${written} (${real})` : real;
}

/**
 * The real names a typed name may mean, the exact one first. `listed` are the
 * tokens that have a USDC pair, null while the list is not read. None: no token
 * to watch. Two or more: the visitor has to pick.
 */
export function spotCandidates(typed: string, listed: ReadonlySet<string> | null): string[] {
  const name = typed.trim().toUpperCase();
  if (!name) return [];
  const aliased = [...WRITTEN].filter(([, written]) => written === name).map(([real]) => real);
  if (listed) return [name, ...aliased].filter((real) => listed.has(real));
  return aliased.length === 0 || ALSO_REAL.has(name) ? [name, ...aliased] : aliased;
}
