import type { ReactNode } from "react";
import type { BoardPanel, BoardRow } from "@/components/socle/PanelBoard";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { StatusLine } from "@/components/socle/StatusLine";
import { TRADERS_REASON, type Block } from "@/services/traders";
import { BlockLine } from "../../hip3/shared/BlockLine";
import type { ReadState } from "../../perpetuals/shared/read";

/** A panel of a Traders page as its board declares it. */
export interface SectionPanel extends BoardPanel {
  /** The header of its fold on a phone. None: the panel stays open there (the figures at the top of a page). */
  fold?: { title: string; summary: ReactNode };
  /** The one line that stands in for the panel when its block was not read. The panels of one block share one line. */
  line?: { id: string; node: ReactNode } | null;
}

export interface SectionRow extends Omit<BoardRow, "panels"> {
  panels: ReadonlyArray<SectionPanel | false | null>;
}

/**
 * The rows of a board, with each panel in its fold on a phone and the lines of the blocks that were not read taken out:
 * a line stands alone on the whole width, above the row it left, once a block, so that no line leaves a hole beside a
 * tall panel. It shows in the views where one of its panels would: a missing table says nothing in Charts. A row that
 * lost a panel is shared by those left.
 */
export function sectionRows(rows: readonly SectionRow[]): BoardRow[] {
  const said = new Set<string>();
  const kinds = new Map<string, Set<BoardPanel["kind"]>>();
  for (const { panels } of rows)
    for (const panel of panels) if (panel && panel.line) kinds.set(panel.line.id, (kinds.get(panel.line.id) ?? new Set()).add(panel.kind));
  const lineKind = (id: string): BoardPanel["kind"] => {
    const own = [...(kinds.get(id) ?? [])];
    return own.length === 1 && own[0] !== "figures" ? own[0] : "mixed";
  };
  return rows.flatMap(({ panels, ...row }) => {
    const present = panels.filter((panel): panel is SectionPanel => Boolean(panel));
    const lines = present.flatMap(({ line }) => {
      if (!line || said.has(line.id)) return [];
      said.add(line.id);
      return [{ variant: "full" as const, panels: [{ key: `line-${line.id}`, kind: lineKind(line.id), size: "wide" as const, node: line.node }] }];
    });
    const drawn = present.filter((panel) => !panel.line);
    if (drawn.length === 0) return lines;
    return [
      ...lines,
      {
        ...row,
        variant: drawn.length === 1 ? ("full" as const) : drawn.length === 2 && row.variant === "thirds" ? ("halves" as const) : row.variant,
        panels: drawn.map(({ fold, node, key, kind, size }) => ({
          key,
          kind,
          size,
          node: fold ? (
            <PhoneFold title={fold.title} summary={fold.summary}>
              {node}
            </PhoneFold>
          ) : (
            node
          ),
        })),
      },
    ];
  });
}

/** Reasons that say the read went well and found nothing stored yet. */
const NOT_STORED: readonly string[] = [TRADERS_REASON.seriesEmpty, TRADERS_REASON.feesEmpty, TRADERS_REASON.liquidatedDaysEmpty];

/**
 * The line of a panel whose block did not come back, or null when there is something to draw or to wait for. When the
 * whole read failed, every panel of it gives the same line (`whole`), so the page says it once.
 */
export function lineFor<A>(read: ReadState<A>, whole: { id: string; name: string }, id: string, name: string, block: Block<unknown> | undefined): SectionPanel["line"] {
  if (read.data === null) return read.hasError && !read.isLoading ? { id: whole.id, node: <BlockLine name={whole.name} block={undefined} onRetry={read.refetch} /> } : null;
  if (block === undefined || block.data !== null) return null;
  // A read that failed on the back's side is worded as one: nothing says the days are not stored.
  const node = block.reasons.includes(TRADERS_REASON.samplesNotRead) ? (
    <StatusLine title={`${name} could not be read`} action={{ label: "Retry", onClick: read.refetch }}>
      The daily samples did not come back.
    </StatusLine>
  ) : NOT_STORED.some((reason) => block.reasons.includes(reason)) ? (
    // Read, and nothing is stored: asking again would change nothing.
    <StatusLine title={`${name} ${name.endsWith("s") ? "are" : "is"} not collected yet`}>
      Recorded day by day, from the first closed UTC day on.
    </StatusLine>
  ) : (
    <BlockLine name={name} block={block} onRetry={read.refetch} />
  );
  return { id: `${whole.id}-${id}`, node };
}
