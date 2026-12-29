"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Markets, Hip4MarketsOdds } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { deployerLabel } from "../../shared/DeployerName";
import { closesText, contractsText } from "../../shared/labels";
import { orderedLadders } from "../charts-model";
import { assetText, betweenText, oddsFacts } from "../odds";
import type { Hip4MarketsTabRead } from "../read";
import { LadderChart } from "./OddsPanel";

const pick = (answer: Hip4Markets) => answer.odds;
const isEmpty = (data: Hip4MarketsOdds) => data.rows.length === 0;
const EXPECTED = ["hyperliquid"] as const;

/**
 * Every "above X at T?" ladder side by side, one small odds chart each: the Charts view, where All keeps one ladder and its
 * menus. Each chart has its own strike scale.
 */
export function LaddersPanel({ read }: { read: Hip4MarketsTabRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const ladders = orderedLadders(read.data?.odds.data?.rows ?? []);
  // A block read in part is not "ok", so "no ladder" is said here too, whatever the block's own state.
  const nothing = read.data?.odds.data != null && ladders.length === 0;
  const readAt = read.data?.odds.readAt ?? null;
  const apart = ladders.reduce((sum, ladder) => sum + oddsFacts(ladder).apart, 0);
  const unquoted = ladders.reduce((sum, ladder) => sum + ladder.unquoted, 0);
  const count = `${formatCount(ladders.length)} ${ladders.length === 1 ? "ladder" : "ladders"}`;

  return (
    <Panel
      id="hip4-markets-ladders"
      title="Odds by strike"
      suffix={ladders.length > 0 ? `${count}, price at the closing time` : "price at the closing time"}
      capture={{ filename: "hip4-odds-ladders", claim: ladders.length > 0 ? `Where HIP-4 quotes put a price at the close, on ${count}.` : undefined }}
      legend={
        ladders.length > 0 && (
          <Legend>
            <span>Chance of ending above each strike, 0 to 100%</span>
            <span>Middle of each book, a quote and not a trade</span>
            <span>Each chart has its own strikes</span>
            {apart > 0 && <span>{`${formatCount(apart)} open ${apart === 1 ? "dot does" : "dots do"} not agree with the others`}</span>}
            {unquoted > 0 && <span>{`${formatCount(unquoted)} ${unquoted === 1 ? "strike" : "strikes"} with no quote`}</span>}
          </Legend>
        )
      }
      emptyLabel="No price market has five quoted strikes now"
      skeleton="block"
      reserveHeight={520}
      {...state}
      status={nothing ? "empty" : state.status}
    >
      {ladders.length > 0 && (
        <ul className="grid grid-cols-1 gap-x-8 gap-y-5 min-[761px]:grid-cols-2 min-[1280px]:grid-cols-3">
          {ladders.map((ladder) => {
            const facts = oddsFacts(ladder);
            return (
              <li key={`${ladder.asset}|${ladder.closesAt}|${ladder.deployer}`} className="min-w-0">
                <h3 className="text-[13px] font-semibold leading-5">
                  {assetText(ladder.asset)}
                  <span className="ml-2 font-normal text-text-secondary">{`${closesText(ladder.closesAt, readAt)} UTC · ${deployerLabel(ladder.deployer)}`}</span>
                </h3>
                <p className="mb-1 text-[12px] leading-4 text-text-secondary">
                  {`${facts.even === null ? "Strikes do not reach even odds" : `Even odds ${betweenText(facts.even)}`} · ${contractsText(facts.contracts24h)} contracts, 24h`}
                </p>
                <LadderChart ladder={ladder} height={200} />
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
