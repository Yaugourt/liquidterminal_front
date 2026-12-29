"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars } from "@/components/socle/charts/Bars";
import { compactCount, formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Ladder, Hip4Markets, Hip4MarketsOdds } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { closesText, contractsText } from "../../shared/labels";
import { strikeFacts } from "../charts-model";
import { assetText, oddsText, pickLadder, strikeText } from "../odds";
import type { Hip4MarketsTabRead } from "../read";
import { LadderSelects, type LadderChoice } from "./OddsPanel";

const pick = (answer: Hip4Markets) => answer.odds;
const isEmpty = (data: Hip4MarketsOdds) => data.rows.length === 0;
const EXPECTED = ["hyperliquid"] as const;

function strikeTip(ladder: Hip4Ladder, index: number) {
  const point = ladder.points[index];
  if (!point) return null;
  return (
    <>
      <TipTitle>{`${assetText(ladder.asset)} above ${strikeText(point.strike)}`}</TipTitle>
      <TipLine>
        <TipFigure label="Contracts, 24h" value={point.contracts24h === null ? "not read" : contractsText(point.contracts24h)} />
        <TipFigure label="Odds" value={oddsText(point.mid)} />
      </TipLine>
    </>
  );
}

/**
 * The contracts traded on each strike of the chosen ladder, in the order of the odds chart. In All it follows the menus of
 * the odds panel; in Charts, where every ladder is drawn and none is chosen, it carries the menus itself (`own`).
 */
export function StrikesPanel({ read, choice, own }: { read: Hip4MarketsTabRead; choice: LadderChoice; own: boolean }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const ladders = read.data?.odds.data?.rows ?? [];
  const readAt = read.data?.odds.readAt ?? null;
  const ladder = pickLadder(ladders, choice.asset, choice.id);
  const facts = ladder ? strikeFacts(ladder) : null;
  const name = ladder ? assetText(ladder.asset) : "";
  const closes = ladder ? `${closesText(ladder.closesAt, readAt)} UTC` : "";
  // The back sends no contracts for a strike without a quote: a share is then of the quoted ones only.
  const whole = ladder !== null && ladder.unquoted > 0 ? "the quoted strikes" : "the ladder";
  const nothing = facts !== null && facts.top === null;
  const status = nothing && state.status !== "loading" && state.status !== "error" ? "empty" : state.status;

  return (
    <Panel
      id="hip4-markets-strikes"
      title="Contracts by strike"
      suffix={ladder ? `${name} at ${closes}` : "one ladder"}
      capture={{ filename: "hip4-contracts-by-strike", claim: ladder && facts?.top ? `The strike ${strikeText(facts.top.strike)} holds ${pctText(facts.top.share)} of the 24 hour contracts of ${whole} on ${name}, closing ${closes}.` : undefined }}
      control={own && ladder ? <LadderSelects ladders={ladders} ladder={ladder} readAt={readAt} choice={choice} /> : undefined}
      controlWraps
      figures={
        ladder &&
        facts?.top && (
          <Figures>
            <Figure label="Busiest strike" value={strikeText(facts.top.strike)} sub={`${pctText(facts.top.share)} of the contracts of ${whole}`} />
            <Figure label="Strikes traded" size="sm" value={`${formatCount(facts.traded)} of ${formatCount(ladder.points.length)}`} sub="quoted strikes, 24h" />
          </Figures>
        )
      }
      legend={
        ladder &&
        facts && (
          <Legend>
            <span>Contracts in 24 h, not dollars</span>
            <span>Strikes evenly spaced</span>
            {facts.unread > 0 && <span>{`Hatched: contracts not read (${formatCount(facts.unread)})`}</span>}
            {ladder.unquoted > 0 && <span>{`${formatCount(ladder.unquoted)} ${ladder.unquoted === 1 ? "strike" : "strikes"} with no quote left out`}</span>}
          </Legend>
        )
      }
      emptyLabel={facts === null ? "No price market has five quoted strikes now" : facts.total === null ? "The contracts of this ladder are not read" : "No contract traded on this ladder in 24 hours"}
      skeleton="block"
      reserveHeight={240}
      {...state}
      status={status}
    >
      {ladder && facts?.top && (
        <ChartFill height={200}>
          {(height) => (
            <Bars
              label={`Contracts traded in 24 hours on each strike of ${name} closing ${closes}`}
              from="start"
              whole
              height={height}
              valueText={compactCount}
              bars={ladder.points.map((point) => ({ key: String(point.strike), value: point.contracts24h }))}
              axisText={compactCount}
              slotText={(index) => strikeText(ladder.points[index]?.strike ?? 0)}
              tip={(index) => strikeTip(ladder, index)}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
