"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { LineChart } from "@/components/socle/charts/LineChart";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4DeployerPage } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { plural } from "../../deployers/labels";
import { deployerLabel } from "../../shared/DeployerName";
import { concentration } from "../charts-model";
import type { Hip4DeployerPageRead } from "../read";

const pick = (page: Hip4DeployerPage) => page.markets;
const EXPECTED = ["hyperliquid"] as const;

const marketsText = (count: number) => plural(count, "market", "markets");
/** `Its first market`, `Its first 4 markets`. */
const firstText = (count: number) => (count === 1 ? "Its first market" : `Its first ${formatCount(count)} markets`);

/** The ranks written under the curve: the first, the last and about four between them. */
function rankMarks(count: number): Array<{ index: number; label: string }> {
  const step = Math.max(1, Math.ceil(count / 5));
  const ranks = Array.from({ length: Math.ceil(count / step) }, (_, i) => i * step);
  if (ranks[ranks.length - 1] !== count - 1) {
    if (count - 1 - ranks[ranks.length - 1] < step / 2) ranks.pop();
    ranks.push(count - 1);
  }
  return ranks.map((index) => ({ index, label: formatCount(index + 1) }));
}

/** How much of the deployer's contracts its first markets hold: the cumulative share by rank, the most traded first. */
export function ConcentrationPanel({ read }: { read: Hip4DeployerPageRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.markets.data ?? null;
  const name = read.data ? deployerLabel(read.data.deployer) : "";
  const bound = data !== null && data.total > data.rows.length;
  const curve = concentration(data?.rows ?? [], bound ? (read.data?.head.data?.contracts24h ?? null) : null);
  const shares = curve?.shares ?? [];
  const half = curve?.half ?? null;
  const at = (index: number) => `${firstText(index + 1)}: ${pctText(shares[index] ?? 0)} of its contracts`;

  return (
    <Panel
      id="hip4-deployer-concentration"
      title="Contract concentration"
      suffix="by market rank"
      capture={{ filename: "hip4-deployer-concentration", claim: half !== null ? `${name} · ${half === 1 ? "one market holds" : `${formatCount(half)} markets hold`} half of its HIP-4 contracts of 24 hours.` : undefined }}
      figures={
        curve && (
          <Figures>
            <Figure label="First market" value={pctText(shares[0] ?? 0)} sub="of its contracts" />
            {half !== null && <Figure label="Half is held by" size="sm" value={formatCount(half)} sub={half === 1 ? "market" : "markets"} />}
            <Figure label="Markets traded" size="sm" value={formatCount(shares.length)} sub={data ? `of ${formatCount(data.total)} open` : undefined} />
          </Figures>
        )
      }
      legend={
        curve && (
          <Legend>
            <span>Share of its 24 h contracts (not dollars), most traded first</span>
            {curve.untraded > 0 && <span>{`Not on the curve: ${marketsText(curve.untraded)} with no contract`}</span>}
            {curve.unread > 0 && <span>{`Not on the curve: ${marketsText(curve.unread)} not read`}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={240}
      {...state}
    >
      {curve && (
        <ChartFill height={200}>
          {(height) => (
            <LineChart
              label={`Share of the 24 hour contracts of ${name} held by its first markets`}
              height={height}
              gutter={40}
              values={shares}
              marks={rankMarks(shares.length)}
              formatValue={(value) => `${Math.round(value * 100)}%`}
              events={half !== null ? [{ index: half - 1, label: "half" }] : undefined}
              describe={at}
              tip={(index) => (
                <>
                  <TipTitle>{firstText(index + 1)}</TipTitle>
                  <TipLine>
                    <TipFigure label="Of its contracts" value={pctText(shares[index] ?? 0)} />
                  </TipLine>
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
