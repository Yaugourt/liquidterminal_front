import type { SpotBookRow, SpotMarketsBooks, SpotPairRow } from "@/services/spot";
import { median } from "./breadth";

/** The figures of the two charts of the Markets tab. Only types are imported, so the chart check runs it as it is. */

/** A move past this, either way, is held at the edge of the drawing and counted. */
export const MOVE_EDGE = 0.2;
/** A move that rounds to 0.0% is flat, as the tables of the section write it. */
const FLAT = 0.0005;

export interface Bounds {
  minUsd: number;
  maxUsd: number | null;
}

/** The brackets of the panel "Pairs by volume", used when that block is not read. */
export const MOVE_BRACKETS: readonly Bounds[] = [
  { minUsd: 10_000_000, maxUsd: null },
  { minUsd: 1_000_000, maxUsd: 10_000_000 },
  { minUsd: 100_000, maxUsd: 1_000_000 },
  { minUsd: 10_000, maxUsd: 100_000 },
  { minUsd: 0, maxUsd: 10_000 },
];

export type MoveWay = "up" | "down" | "flat";
export const moveWay = (change: number): MoveWay => (Math.abs(change) < FLAT ? "flat" : change > 0 ? "up" : "down");

export interface Move {
  pair: SpotPairRow;
  change: number;
  volume: number;
}

export interface MoveLane extends Bounds {
  moves: Move[];
  median: number;
}

export interface MoveFacts {
  /** The brackets that hold a pair, the largest volume first. */
  lanes: MoveLane[];
  drawn: number;
  up: number;
  down: number;
  flat: number;
  /** Pairs past the edge of the drawing. */
  beyond: number;
  /** Left out: no trade in 24 hours, not known whether it traded, no change, no volume in dollars. */
  idle: number;
  unread: number;
  noChange: number;
  noVolume: number;
}

/** The 24 hour change of every traded pair, grouped by the size of its volume over the same 24 hours. */
export function movesByVolume(rows: readonly SpotPairRow[], brackets: readonly Bounds[]): MoveFacts {
  const left = { idle: 0, unread: 0, noChange: 0, noVolume: 0 };
  const moves = rows.flatMap((pair): Move[] => {
    if (pair.traded === false) left.idle += 1;
    else if (pair.traded === null) left.unread += 1;
    else if (pair.change24h === null) left.noChange += 1;
    else if (pair.volume24h === null) left.noVolume += 1;
    else return [{ pair, change: pair.change24h, volume: pair.volume24h }];
    return [];
  });
  const lanes = [...brackets]
    .sort((a, b) => b.minUsd - a.minUsd)
    .flatMap(({ minUsd, maxUsd }): MoveLane[] => {
      const own = moves.filter((move) => move.volume >= minUsd && (maxUsd === null || move.volume < maxUsd));
      const middle = median(own.map((move) => move.change));
      return middle === null ? [] : [{ minUsd, maxUsd, moves: own, median: middle }];
    });
  const held = lanes.flatMap((lane) => lane.moves);
  const count = (way: MoveWay) => held.filter((move) => moveWay(move.change) === way).length;
  return { lanes, drawn: held.length, up: count("up"), down: count("down"), flat: count("flat"), beyond: held.filter((move) => Math.abs(move.change) > MOVE_EDGE).length, ...left };
}

export interface SideFacts {
  /** The books read, the most traded pair first. */
  rows: SpotBookRow[];
  /** Books of the list with no reading: nothing is known of their two sides. */
  unread: number;
  /** Of the books read: how many fill both sides, and which side costs more among them. */
  both: number;
  dearerBuy: number;
  dearerSell: number;
  same: number;
  /** Books that do not fill the buy alone, the sell alone, neither. */
  noBuy: number;
  noSell: number;
  neither: number;
}

/** Two costs that are written the same, to the hundredth of a basis point. */
const SAME_BP = 0.005;

/** What a buy against what a sell of the same order costs, book by book. A side a book cannot fill stays `null`. */
export function bookSides(data: Pick<SpotMarketsBooks, "rows">): SideFacts {
  const rows = data.rows.filter((row) => row.reason === null).sort((a, b) => b.volume24h - a.volume24h);
  const facts: SideFacts = { rows, unread: data.rows.length - rows.length, both: 0, dearerBuy: 0, dearerSell: 0, same: 0, noBuy: 0, noSell: 0, neither: 0 };
  for (const { buyBp, sellBp } of rows) {
    if (buyBp === null && sellBp === null) facts.neither += 1;
    else if (buyBp === null) facts.noBuy += 1;
    else if (sellBp === null) facts.noSell += 1;
    else {
      facts.both += 1;
      if (Math.abs(buyBp - sellBp) < SAME_BP) facts.same += 1;
      else if (buyBp > sellBp) facts.dearerBuy += 1;
      else facts.dearerSell += 1;
    }
  }
  return facts;
}
