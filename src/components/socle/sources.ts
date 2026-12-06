/**
 * The only names a panel foot may print as the source of its data (DS rule:
 * the foot says the source and the read time, nothing else). A new source is
 * added here, once, and reviewed here; a panel never writes a free text.
 *
 * The ids are the ones the backend puts in a block's `source` list. The data
 * provider is credited by its name, discreetly (same foot, no logo). The name
 * of a third party may only appear if it is in this list, and none is.
 */
export const SOURCES = {
  hyperliquid: { label: "Hyperliquid" },
  hypedexer: { label: "HypeDexer" },
  liquidterminal: { label: "Liquid Terminal" },
  /** Static figures of the /socle demo page. A real page never uses it. */
  demo: { label: "Demo data" },
} as const satisfies Record<string, { label: string }>;

export type SourceId = keyof typeof SOURCES;

/** The foot's text for one or several sources: "Hyperliquid, HypeDexer". */
export function sourceLabels(source: SourceId | readonly SourceId[]): string {
  const ids = typeof source === "string" ? [source] : source;
  return ids.map((id) => SOURCES[id].label).join(", ");
}
