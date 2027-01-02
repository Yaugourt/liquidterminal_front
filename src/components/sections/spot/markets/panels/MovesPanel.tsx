"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { SpotMarkets } from "@/services/spot";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { FillHeight } from "../../shared/FillHeight";
import { moveText, pairText, volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { MOVE_BRACKETS, MOVE_EDGE, moveWay, movesByVolume, type Bounds, type MoveFacts } from "../charts-model";
import type { SpotMarketsRead } from "../read";

const pick = (answer: SpotMarkets) => answer.pairs;
const EXPECTED = ["hyperliquid"] as const;
/** Under this many pairs there is no spread of moves to show. */
const MIN_PAIRS = 5;
/** The scale of the drawing (20 px above the lanes, 24 under) and the least a lane takes. */
const FRAME = 44;
const LANE_MIN = 40;
const DOMAIN = [-MOVE_EDGE, MOVE_EDGE] as const;

const bound = (usd: number) => formatUsdAxis(usd);
/** `$10M+`, `$1M-10M`, `< $10K`: the bracket in the room of a lane. */
const laneName = ({ minUsd, maxUsd }: Bounds) => (maxUsd === null ? `${bound(minUsd)}+` : minUsd === 0 ? `< ${bound(maxUsd)}` : `${bound(minUsd)}-${bound(maxUsd).slice(1)}`);
const axisMove = (value: number) => (value === 0 ? "0%" : `${value > 0 ? "+" : ""}${Math.round(value * 100)}%`);
const pairsText = (count: number) => `${formatCount(count)} ${count === 1 ? "pair" : "pairs"}`;

function Dots({ facts, height }: { facts: MoveFacts; height: number }) {
  const phone = useIsPhone();
  const { lanes, byId } = useMemo(
    () => ({
      byId: new Map(facts.lanes.flatMap((lane) => lane.moves.map((move) => [move.pair.coin, move] as const))),
      lanes: facts.lanes.map((lane): DotLane => {
        const way = moveWay(lane.median);
        return {
          id: String(lane.minUsd),
          label: laneName(lane),
          sub: phone ? formatCount(lane.moves.length) : pairsText(lane.moves.length),
          points: lane.moves.map((move) => {
            const own = moveWay(move.change);
            return { id: move.pair.coin, value: move.change, tone: own === "flat" ? "quiet" : own, radius: 3.5 };
          }),
          mark: lane.median,
          value: moveText(lane.median),
          valueTone: way === "flat" ? undefined : way,
        };
      }),
    }),
    [facts, phone]
  );
  const name = (id: string) => {
    const move = byId.get(id);
    return move ? pairText(move.pair) : "";
  };
  return (
    <DotRows
      lanes={lanes}
      domain={DOMAIN}
      reference={0}
      formatTick={axisMove}
      labelWidth={phone ? 92 : 132}
      valueWidth={52}
      valueHead="Median"
      laneHeight={Math.max(LANE_MIN, Math.floor((height - FRAME) / facts.lanes.length))}
      label="The 24 hour change of each traded pair, by the size of its 24 hour volume"
      describe={(lane, point) => `${name(point.id)}: ${moveText(point.value)}, pairs of ${lane.label}, median ${lane.value}`}
      tip={(lane, point) => (
        <>
          <TipTitle>{name(point.id)}</TipTitle>
          <TipLine>
            <TipFigure label="Change, 24h" value={moveText(point.value)} />
            <TipFigure label="Volume, 24h" value={volumeText(byId.get(point.id)?.volume ?? 0)} />
          </TipLine>
          <TipLine>
            <TipFigure label={`Median, ${lane.label}`} value={lane.value} />
          </TipLine>
        </>
      )}
    />
  );
}

/** One dot per traded pair, a lane per bracket of volume: is the whole market moving, or a few thin pairs? */
export function MovesPanel({ read }: { read: SpotMarketsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.pairs ?? null;
  const data = block?.data ?? null;
  const brackets = read.data?.brackets.data?.rows ?? null;
  const facts = useMemo(() => (data ? movesByVolume(data.rows, brackets ?? MOVE_BRACKETS) : null), [data, brackets]);
  const note = block ? blockNote(block) : null;
  const enough = facts !== null && facts.drawn >= MIN_PAIRS;
  const claim = facts && enough ? `Over 24 hours, ${formatCount(facts.up)} traded spot pairs rose, ${formatCount(facts.down)} fell and ${formatCount(facts.flat)} did not move.` : undefined;
  const height = FRAME + Math.max(1, facts?.lanes.length ?? MOVE_BRACKETS.length) * LANE_MIN;

  return (
    <Panel
      id="spot-markets-moves"
      title="Moves by volume"
      suffix="24h"
      capture={{ filename: "spot-moves-by-volume", claim }}
      figures={
        facts &&
        enough && (
          <Figures>
            <Figure label="Rose" value={formatCount(facts.up)} sub={`of ${pairsText(facts.drawn)}`} />
            <Figure label="Fell" size="sm" value={formatCount(facts.down)} sub="of them" />
            <Figure label="Did not move" size="sm" value={formatCount(facts.flat)} sub="under 0.05%" />
          </Figures>
        )
      }
      legend={
        facts && (
          <Legend className="!whitespace-normal">
            <DotKey tone="up">Rose</DotKey>
            <DotKey tone="down">Fell</DotKey>
            <TickKey>Median of the bracket</TickKey>
            {facts.beyond > 0 && (
              <DotKey tone="quiet" open>{`Past ${Math.round(MOVE_EDGE * 100)}%, held at the edge: ${formatCount(facts.beyond)}`}</DotKey>
            )}
            <span>A lane: volume in 24h. Change: mark price against 24h before</span>
            {facts.idle > 0 && <span>{`Left out, no trade in 24h: ${pairsText(facts.idle)}`}</span>}
            {facts.unread > 0 && <span>{`Left out, not read: ${pairsText(facts.unread)}`}</span>}
            {facts.noChange > 0 && <span>{`Left out, no earlier price: ${pairsText(facts.noChange)}`}</span>}
            {facts.noVolume > 0 && <span>{`Left out, no volume in dollars: ${pairsText(facts.noVolume)}`}</span>}
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={height}
      emptyLabel="No pair listed"
      {...state}
    >
      {facts &&
        (enough ? (
          <FillHeight min={height} image={height}>
            {(room) => <Dots facts={facts} height={room} />}
          </FillHeight>
        ) : (
          <p className="text-[13px] leading-5 text-text-secondary">{`Too few traded pairs to compare: ${formatCount(facts.drawn)}.`}</p>
        ))}
    </Panel>
  );
}
