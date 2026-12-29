"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatUsdAxis, formatUsdExact, truncateAddress } from "@/lib/formatters/numberFormatting";
import type { PmOverview, PmStress } from "@/services/portfolio-margin";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fallText, largestStep, pastAt, pastCountText, pastNear, pastText, pctText, stepText, usdText } from "../model";
import type { PmRead } from "../read";
import { StepCurve } from "./StepCurve";

const pick = (answer: PmOverview) => answer.stress;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: PmStress) => data.borrowers === 0;

/** The falls the head of the panel gives a figure for. */
const HEAD_FALLS = [0.1, 0.2, 0.3, 0.5];
const MARKS = [0, 0.1, 0.2, 0.3, 0.4, 0.5];

const accountsText = (n: number) => `${formatCount(n)} ${n === 1 ? "account" : "accounts"}`;

/**
 * How much of the debt found passes its liquidation line as the price of HYPE falls, account by account. An estimate, and
 * the panel says what it holds still and what part of the debt it covers. Read with `HypeSupplyPanel`: the same price.
 */
export function StressPanel({ read }: { read: PmRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const d = read.data?.stress.data ?? null;
  const heads = d ? HEAD_FALLS.filter((fall) => fall <= d.maxFall).map((fall) => ({ fall, past: pastNear(d, fall) })) : [];
  const step = d ? largestStep(d) : null;

  return (
    <Panel
      id="pm-stress"
      title={d ? `If ${d.token} falls` : "If HYPE falls"}
      suffix="debt past its liquidation line, estimate"
      capture={{ filename: "portfolio-margin-hype-fall", claim: d ? `Estimate: if ${d.token} lost 20%, ${pastText(pastNear(d, 0.2))} of the ${usdText(d.debtUsd)} of debt found would pass its liquidation line.` : undefined }}
      figures={
        d && (
          <Figures>
            {heads.map(({ fall, past }) => (
              <Figure key={fall} label={`${d.token} ${fallText(fall)}`} value={pastText(past)} sub={past.exact ? accountsText(past.high.accounts) : `${pastCountText(past)} accounts`} />
            ))}
          </Figures>
        )
      }
      legend={
        d && (
          <Legend
            items={[
              { label: `Debt of the accounts whose margin ratio goes above ${d.line}`, tone: "hip3" },
              { label: `${accountsText(d.borrowers)} with ${usdText(d.debtUsd)} of debt${d.coverage === null ? "" : `, ${pctText(d.coverage)} of all that is borrowed`}` },
              ...(step ? [{ label: `Largest step: one account, ${stepText(step)}` }] : []),
              ...(heads.some(({ past }) => !past.exact) ? [{ label: "A range: a large account crosses within 2 points of that fall" }] : []),
              { label: `Only the ${d.token} price moves: other prices, positions and margins stay as read` },
              { label: "Not counted: HIP-3 positions and idle balances" },
            ]}
          />
        )
      }
      emptyLabel="No account with debt is found"
      skeleton="block"
      reserveHeight={348}
      {...state}
    >
      {d && (
        <StepCurve
          steps={d.crossings.map((entry) => ({ at: entry.fall, by: entry.debtUsd }))}
          max={d.maxFall}
          marks={MARKS.filter((mark) => mark <= d.maxFall)}
          grain={0.001}
          keyStep={0.01}
          height={phone ? 220 : 348}
          formatAt={fallText}
          formatValue={(usd) => formatUsdAxis(usd)}
          label={`Debt past its liquidation line as the ${d.token} price falls from 0 to ${fallText(d.maxFall)}, an estimate`}
          describe={(fall) => {
            const past = pastAt(d, fall);
            return `${d.token} ${fallText(fall)}: ${usdText(past.usd)} past the line, ${accountsText(past.accounts)}`;
          }}
          tip={(fall) => {
            const past = pastAt(d, fall);
            return (
              <>
                <TipTitle>{`${d.token} ${fallText(fall)}, at ${formatUsdExact(d.oraclePx * (1 - fall), 2)}`}</TipTitle>
                <TipLine>
                  <TipFigure label="Past the line" value={usdText(past.usd)} />
                  <TipFigure label="Accounts" value={`${formatCount(past.accounts)} of ${formatCount(d.borrowers)}`} />
                  {d.debtUsd > 0 && <TipFigure label="Of their debt" value={pctText(past.usd / d.debtUsd)} />}
                </TipLine>
                {past.last && (
                  <TipLine>
                    <TipFigure label={`Last to pass, at ${fallText(past.last.fall)}`} value={`${truncateAddress(past.last.address)}, ${usdText(past.last.debtUsd)}`} />
                  </TipLine>
                )}
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
