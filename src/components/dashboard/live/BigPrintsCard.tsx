"use client";

import { memo, useMemo, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { CardHead, DataStatus, ModuleTable, ModuleTableRow, SideBadge, TokenAvatar, type ModuleColumn } from "@/components/common";
import { compactUsd, formatPrice } from "@/lib/formatters/numberFormatting";
import { useNumberFormat } from "@/store/number-format.store";
import type { LivePrint } from "@/services/dashboard/live/useLiveMarketFeed";

const THRESHOLDS = [10_000, 25_000, 100_000] as const;
const DEFAULT_THRESHOLD = 25_000;
const MAX_ROWS = 14;

// Price and taker are secondary and drop below sm; the card spans the row below
// 2xl and two thirds of it from 2xl.
const COLUMNS: ModuleColumn[] = [
  { header: "Time", width: 80, align: "left" },
  { header: "Market", align: "left" },
  { header: "Side", width: 68, align: "left" },
  { header: "Size", width: 80 },
  { header: "Price", width: 88, className: "hidden sm:table-cell" },
  { header: "Taker", width: 100, className: "hidden sm:table-cell" },
];

function short(addr: string): string {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}

/**
 * Big prints: trades at or above a notional threshold on the most traded
 * perps. Opens on the last five minutes from the indexed fills, then the
 * public trades channel streams new ones in. The flow bar splits those five
 * minutes by aggressor side. Every row leads somewhere: the market, the
 * taker's wallet, the L1 transaction.
 */
export const BigPrintsCard = memo(function BigPrintsCard({
  prints,
  connected,
  seeded,
  failed,
  coinCount,
}: {
  prints: LivePrint[];
  connected: boolean;
  seeded: boolean;
  /** The last five minutes, or the list of markets to follow, could not be read. */
  failed: boolean;
  coinCount: number;
}) {
  const { format } = useNumberFormat();
  const [threshold, setThreshold] = useState<number>(DEFAULT_THRESHOLD);

  const { rows, buys, sells, count } = useMemo(() => {
    const kept = prints.filter((p) => p.ntl >= threshold);
    let b = 0;
    let s = 0;
    for (const p of kept) {
      if (p.side === "B") b += p.ntl;
      else s += p.ntl;
    }
    return { rows: kept.slice(0, MAX_ROWS), buys: b, sells: s, count: kept.length };
  }, [prints, threshold]);

  const total = buys + sells;
  // Without the five minutes read, a zero would say that nobody traded: what the socket brought is shown, or nothing.
  const known = total > 0 || (seeded && !failed);

  return (
    <Card className="overflow-hidden flex flex-col">
      <CardHead
        title="Big prints"
        tag={coinCount ? `top ${coinCount} perps` : undefined}
        href="/market/trades"
        viewAllLabel="Trade explorer"
        actions={
          <>
            <DataStatus variant="live" connected={connected} />
            <div className="flex gap-1" role="group" aria-label="Minimum trade size">
              {THRESHOLDS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setThreshold(t)}
                  aria-pressed={threshold === t}
                  className={`mono text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                    threshold === t
                      ? "text-brand border-brand/30 bg-brand/10"
                      : "text-text-tertiary border-border-subtle hover:text-text-secondary"
                  }`}
                >
                  {compactUsd(t, { decimals: 0 })}
                </button>
              ))}
            </div>
          </>
        }
      />

      <div className="px-3.5 pt-2.5 pb-2 space-y-1">
        <div className="text-[10px] uppercase tracking-[0.06em] text-text-tertiary font-semibold">
          Aggressor flow · last 5 min
        </div>
        <div className="h-1.5 rounded-full overflow-hidden flex bg-surface-2">
          {total > 0 && (
            <>
              <span className="bg-success" style={{ width: `${(buys / total) * 100}%` }} />
              <span className="bg-danger" style={{ width: `${(sells / total) * 100}%` }} />
            </>
          )}
        </div>
        <div className="mono text-[11px] text-text-secondary">
          <span className="text-success">Buys {compactUsd(known ? buys : null)}</span> ·{" "}
          <span className="text-danger">Sells {compactUsd(known ? sells : null)}</span> ·{" "}
          <span className="text-text-tertiary">{failed ? (total > 0 ? `${count} prints since the page opened` : "last 5 min unavailable right now") : seeded ? `${count} prints` : "loading the last 5 min…"}</span>
        </div>
      </div>

      <div className="h-[300px] overflow-y-auto scrollbar-brand">
        {rows.length === 0 ? (
          <div className="h-full grid place-items-center text-[12px] text-text-tertiary text-center px-4">
            {failed && !coinCount ? "Prints unavailable right now" : !seeded ? "Loading the last five minutes…" : connected ? `Waiting for a print of ${compactUsd(threshold, { decimals: 0 })} or more…` : "Connecting to the trade stream…"}
          </div>
        ) : (
          <ModuleTable columns={COLUMNS} density="compact">
            {rows.map((p) => (
              <ModuleTableRow
                key={p.tid}
                cells={[
                  p.hash ? (
                    <Link key="t" href={`/explorer/transaction/${p.hash}`} prefetch={false} className="mono text-[11px] text-text-tertiary hover:text-brand whitespace-nowrap" title="Open the transaction">
                      {clock(p.time)}
                    </Link>
                  ) : (
                    <span key="t" className="mono text-[11px] text-text-tertiary whitespace-nowrap">{clock(p.time)}</span>
                  ),
                  <Link key="m" href={`/market/perp/${encodeURIComponent(p.coin)}`} prefetch={false} className="flex min-w-0 items-center gap-1.5 text-text-primary hover:text-brand">
                    <TokenAvatar assetName={p.coin} size="xs" />
                    <span className="truncate">{p.coin}</span>
                  </Link>,
                  <SideBadge key="s" side={p.side === "B" ? "buy" : "sell"} />,
                  <span key="n" className="mono text-[12px] text-text-primary whitespace-nowrap">{compactUsd(p.ntl)}</span>,
                  <span key="p" className="mono text-[11px] text-text-tertiary whitespace-nowrap">{formatPrice(p.px, format, { showCurrency: false })}</span>,
                  p.taker ? (
                    <Link key="u" href={`/market/tracker/wallet/${p.taker}`} prefetch={false} className="mono text-[11px] text-text-secondary hover:text-brand whitespace-nowrap" title="Taker wallet">
                      {short(p.taker)}
                    </Link>
                  ) : (
                    <span key="u" />
                  ),
                ]}
              />
            ))}
          </ModuleTable>
        )}
      </div>
    </Card>
  );
});
