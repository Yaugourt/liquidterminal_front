"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell, type RibbonLine } from "@/components/socle/Ribbon";
import { formatCount, formatShareFine } from "@/lib/formatters/numberFormatting";
import type { PmGlance, PmOverview } from "@/services/portfolio-margin";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText, REASON, usdText } from "../model";
import type { PmRead } from "../read";

const pick = (answer: PmOverview) => answer.glance;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: PmGlance) => data.borrowed.parts.length === 0 && data.lent.parts.length === 0 && data.collateral.parts.length === 0;

/**
 * The lines of a cell: one per token of the read, largest first, as its share of the cell (any number of reserves). The
 * dollars of each token are in the Reserves table, so the ribbon does not repeat them.
 */
const partLines = (parts: PmGlance["borrowed"]["parts"], total: number | null): RibbonLine[] =>
  total ? [...parts].sort((a, b) => b.usd - a.usd).map((part) => ({ label: part.name, value: formatShareFine(part.usd, total) })) : [];

/**
 * Borrowing and lending at a glance, in one ribbon: what is borrowed, what is supplied to be lent, what is posted as
 * collateral, and the accounts the scan found. Lent and collateral are two figures, never added: they are different
 * tokens doing different jobs. Dollars are estimates at the oracle price of the read.
 */
export function GlancePanel({ read }: { read: PmRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.glance ?? null;
  const g = block?.data ?? null;
  if (!block || !g) return null;

  const accounts = g.accounts;
  const claim = g.borrowed.usd !== null && g.lent.borrowedShare !== null ? `${usdText(g.borrowed.usd)} is borrowed through portfolio margin, ${pctText(g.lent.borrowedShare)} of what is supplied to be lent.` : undefined;
  const cells = accounts ? 4 : 3;

  return (
    <Panel
      id="pm-glance"
      title="Borrow and lend at a glance"
      suffix="now"
      flush
      skeleton="kpis"
      skeletonSize={4}
      emptyLabel="No reserve is read"
      capture={{ filename: "portfolio-margin-at-a-glance", claim }}
      legend={
        <Legend
          items={[
            { label: "Dollars at the oracle price of the read" },
            { label: "Lent and collateral are different tokens, never added" },
            ...(accounts ? [{ label: "Accounts: the ones the scan found, not all of them" }] : []),
          ]}
        />
      }
      {...state}
    >
      <Ribbon count={cells}>
        <RibbonCell label="Borrowed" value={g.borrowed.usd === null ? <NoData reason={REASON.noPrice} /> : usdText(g.borrowed.usd)} split={g.borrowed.parts.length > 1 ? g.borrowed.parts.map((part, index) => ({ value: part.usd, tone: index === 0 ? "native" : "muted" })) : undefined} lines={partLines(g.borrowed.parts, g.borrowed.usd)} />
        <RibbonCell
          label="Supplied to lend"
          value={g.lent.usd === null ? <NoData reason={REASON.noPrice} /> : usdText(g.lent.usd)}
          split={g.lent.borrowedShare !== null && g.lent.usd !== null && g.borrowed.usd !== null ? [{ value: g.borrowed.usd, tone: "native" }, { value: Math.max(0, g.lent.usd - g.borrowed.usd), tone: "hip3" }] : undefined}
          lines={[
            ...(g.lent.borrowedShare !== null ? [{ label: "Borrowed of it", value: pctText(g.lent.borrowedShare) }] : []),
            ...(g.lent.usd !== null && g.borrowed.usd !== null ? [{ label: "Free to borrow", value: usdText(Math.max(0, g.lent.usd - g.borrowed.usd)) }] : []),
          ]}
        />
        <RibbonCell label="Collateral posted" value={g.collateral.usd === null ? <NoData reason={REASON.noPrice} /> : usdText(g.collateral.usd)} split={g.collateral.parts.length > 1 ? g.collateral.parts.map((part, index) => ({ value: part.usd, tone: index === 0 ? "hip3" : "muted" })) : undefined} lines={partLines(g.collateral.parts, g.collateral.usd)} />
        {accounts && (
          <RibbonCell
            label="Accounts found"
            value={formatCount(accounts.found)}
            lines={[
              { label: "With debt", value: formatCount(accounts.withDebt) },
              ...(accounts.coverage !== null ? [{ label: "Of the debt", value: pctText(accounts.coverage) }] : []),
            ]}
          />
        )}
      </Ribbon>
    </Panel>
  );
}
