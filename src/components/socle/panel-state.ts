import type { SourceId } from "./sources";

/**
 * Status of a block as the backend gives it (design of the Perpetuals
 * Overview, section 2.1): `stale` = older than three times its cadence,
 * `partial` = some inputs missing (see `reasons`), `unavailable` = no copy.
 */
export type BlockStatus = "ok" | "stale" | "partial" | "unavailable";

/** A block of a backend response: one panel's worth of data with its own status and read time. */
export interface BlockEnvelope<T> {
  status: BlockStatus;
  /** Epoch ms the oldest input of the block was read upstream. Null when unknown. */
  readAt: number | null;
  /** Where the figures come from, as ids of `SOURCES`. */
  source: readonly SourceId[];
  /** Machine codes of what is missing or old, e.g. `HIP3_UNIVERSE_NO_COPY`. */
  reasons?: readonly string[];
  /** Null only when `status` is `unavailable`. */
  data: T | null;
}

/**
 * What a panel can be. `ready`, `stale` and `partial` keep the data on
 * screen; `loading`, `empty` and `error` replace it with a message.
 */
export type PanelStatus = "loading" | "ready" | "stale" | "partial" | "empty" | "error";

/** A rebuilt page never leaves a panel empty for longer than this (ms): past it the read shows as failed, with its Retry. */
export const LOADING_LIMIT_MS = 15_000;

/** The panel props a block fills: spread them on a `Panel`. */
export interface PanelState {
  status: PanelStatus;
  readAt: number | null;
  source: readonly SourceId[];
  /** Why the block is not `ready`, for a tooltip or a log. Never printed as a sentence. */
  reasons: readonly string[];
}

/**
 * Maps a backend block to a panel with no glue code:
 * `<Panel {...blockToPanelState(overview?.ribbon)} ...>`.
 *
 * - no block yet (the request is in flight): `loading`;
 * - `ok` -> `ready`, `stale` -> `stale`, `partial` -> `partial`;
 * - `unavailable` -> `error` ("Read failed", with a retry);
 * - an `ok` block with no data (`data: null` or an empty list) -> `empty`.
 *
 * `source` is empty while loading; pass your own `source` after the spread if
 * the foot must name it before the first answer.
 */
export function blockToPanelState<T>(block: BlockEnvelope<T> | null | undefined, opts: { isEmpty?: (data: T) => boolean } = {}): PanelState {
  if (!block) return { status: "loading", readAt: null, source: [], reasons: [] };
  const base = { readAt: block.readAt, source: block.source, reasons: block.reasons ?? [] };
  switch (block.status) {
    case "unavailable":
      return { ...base, status: "error" };
    case "stale":
      return { ...base, status: "stale" };
    case "partial":
      return { ...base, status: "partial" };
    case "ok": {
      const empty = block.data == null || (opts.isEmpty?.(block.data) ?? false);
      return { ...base, status: empty ? "empty" : "ready" };
    }
  }
}
