/**
 * `next` with every part that says the same as `held` replaced by the held object, so a list memoized on its rows is not
 * drawn again when a poll brings nothing new for it. JSON values only.
 */
export function keepSame<T>(held: unknown, next: T): T {
  if (Object.is(held, next)) return next;
  if (Array.isArray(held) && Array.isArray(next)) {
    const items = next.map((item, i) => keepSame(held[i], item));
    return (items.length === held.length && items.every((item, i) => item === held[i]) ? held : items) as T;
  }
  if (typeof held === "object" && typeof next === "object" && held !== null && next !== null && !Array.isArray(held) && !Array.isArray(next)) {
    const before = held as Record<string, unknown>;
    const entries = Object.entries(next).map(([key, value]) => [key, keepSame(before[key], value)] as const);
    const unchanged = entries.length === Object.keys(before).length && entries.every(([key, value]) => key in before && value === before[key]);
    return (unchanged ? held : Object.fromEntries(entries)) as T;
  }
  return next;
}
