"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Ladder, Hip4Markets, Hip4MarketsOdds, Hip4OddsPoint } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { closesText, contractsText } from "../../shared/labels";
import { deployerLabel } from "../../shared/DeployerName";
import { agreeing, assetText, betweenText, ladderAssets, ladderId, oddsFacts, oddsText, pickLadder, strikeText } from "../odds";
import { OddsChart } from "../OddsChart";
import type { Hip4MarketsTabRead } from "../read";

const pick = (answer: Hip4Markets) => answer.odds;
const isEmpty = (data: Hip4MarketsOdds) => data.rows.length === 0;
const EXPECTED = ["hyperliquid"] as const;

function pointTip(ladder: Hip4Ladder, point: Hip4OddsPoint) {
  return (
    <>
      <TipTitle>{`${assetText(ladder.asset)} above ${strikeText(point.strike)}`}</TipTitle>
      <TipLine>
        <TipFigure label="Odds" value={oddsText(point.mid)} />
        <TipFigure label="Contracts, 24h" value={point.contracts24h === null ? "not read" : contractsText(point.contracts24h)} />
      </TipLine>
      {!point.inOrder && <TipLine>Does not agree with another strike: one of the two books is too wide to read.</TipLine>}
    </>
  );
}

/** The chart of one ladder, for the panels and the Report. */
export function LadderChart({ ladder, height }: { ladder: Hip4Ladder; height?: number }) {
  return (
    <OddsChart
      height={height}
      points={ladder.points}
      even={oddsFacts(ladder).even}
      tip={(point) => pointTip(ladder, point)}
      label={`Odds of ${assetText(ladder.asset)} ending above each strike, from ${formatCount(agreeing(ladder.points).length)} strikes that agree`}
    />
  );
}

/** The ladder the reader chose: kept by the page, so every panel that follows it agrees and a change of view keeps it. */
export interface LadderChoice {
  asset: string | null;
  id: string | null;
  onAsset: (asset: string) => void;
  onId: (id: string) => void;
}

/** The two menus that choose a ladder. */
export function LadderSelects({ ladders, ladder, readAt, choice }: { ladders: readonly Hip4Ladder[]; ladder: Hip4Ladder; readAt: number | null; choice: LadderChoice }) {
  return (
    <div className="flex flex-wrap gap-2">
      <PanelSelect label="Asset" value={ladder.asset} onChange={choice.onAsset} options={ladderAssets(ladders).map((value) => ({ value, label: assetText(value) }))} />
      <PanelSelect
        label="Closing time, UTC, and deployer"
        value={ladderId(ladder)}
        onChange={choice.onId}
        options={ladders.filter((row) => row.asset === ladder.asset).map((row) => ({ value: ladderId(row), label: `${closesText(row.closesAt, readAt)} · ${deployerLabel(row.deployer)}` }))}
      />
    </div>
  );
}

/** Where the quotes of the "above X at T?" markets put a price at their closing time: one asset, one closing time and one deployer at a time. */
export function OddsPanel({ read, choice }: { read: Hip4MarketsTabRead; choice: LadderChoice }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const ladders = read.data?.odds.data?.rows ?? [];
  const readAt = read.data?.odds.readAt ?? null;
  const ladder = pickLadder(ladders, choice.asset, choice.id);
  const facts = ladder ? oddsFacts(ladder) : null;
  const name = ladder ? assetText(ladder.asset) : "";
  const closes = ladder ? `${closesText(ladder.closesAt, readAt)} UTC` : "";

  return (
    <Panel
      id="hip4-markets-odds"
      title="Odds by strike"
      suffix={ladder ? `${name} at ${closes}` : "price at the closing time"}
      capture={{ filename: "hip4-odds-by-strike", claim: ladder && facts?.even ? `HIP-4 quotes put even odds on ${name} ending above ${betweenText(facts.even)} on ${closes}.` : undefined }}
      control={ladder && <LadderSelects ladders={ladders} ladder={ladder} readAt={readAt} choice={choice} />}
      controlWraps
      figures={
        ladder &&
        facts && (
          <Figures>
            {facts.even !== null && <Figure label="Even odds" value={betweenText(facts.even)} sub="as likely above as below" />}
            {facts.range && <Figure label="4 chances in 5" size="sm" value={`${betweenText(facts.range.low)} to ${betweenText(facts.range.high)}`} sub="between 90% and 10%" />}
            <Figure label="Contracts, 24h" size="sm" value={contractsText(facts.contracts24h)} sub={`${formatCount(ladder.points.length)} strikes, ${deployerLabel(ladder.deployer)}`} />
          </Figures>
        )
      }
      legend={
        <Legend>
          <span>Middle of each book, a quote and not a trade</span>
          {facts !== null && facts.apart > 0 && <span>{`${formatCount(facts.apart)} open ${facts.apart === 1 ? "dot does" : "dots do"} not agree with the others`}</span>}
          {ladder !== null && ladder.unquoted > 0 && <span>{`${formatCount(ladder.unquoted)} ${ladder.unquoted === 1 ? "strike" : "strikes"} with no quote`}</span>}
        </Legend>
      }
      emptyLabel="No price market has five quoted strikes now"
      skeleton="block"
      reserveHeight={260}
      {...state}
    >
      {ladder && <LadderChart ladder={ladder} />}
    </Panel>
  );
}
