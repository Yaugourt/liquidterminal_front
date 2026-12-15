"use client";

import { useEffect, useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { useHip3DexTraders, type Hip3DexTraders, type Hip3DexTrader } from "@/services/hip3";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { useReportedRead } from "../../../perpetuals/market/reads";
import { useReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { tradersWords } from "../model";

const pick = (answer: Hip3DexTraders) => answer.traders;
const EXPECTED = ["hypedexer"] as const;

/** A trader's address: a wallet with its door to the tracker, or, for the zero address (not a wallet), a plain label that links nowhere. */
function Trader({ row }: { row: Hip3DexTrader }) {
  if (row.zeroAddress) return <span title={`${row.address}: the null address, not a wallet`} className="text-text-secondary">Null address</span>;
  return <Wallet address={row.address} />;
}

/** A signed dollar figure; a real zero carries no sign. */
const signed = (value: number) => formatUsdFigure(value, { signed: value !== 0 });

/** Fees paid: a plain amount, and a minus only when the rebates were larger than the fees (a plus would read as a gain). */
const feesText = (value: number) => `${value < 0 ? "-" : ""}${formatUsdFigure(Math.abs(value))}`;

/**
 * The ten traders with the most volume on the DEX, as the provider ranks them over a rolling window it does not size:
 * so the panel never says "all time". Fees are signed (a trader paid back in rebates more than he paid), and so is the
 * realised result. The zero address is a row like any other (dropping it would move every rank) but is not a link. The
 * ranking is read when the panel nears the screen, every 5 minutes after that; while the service starts the read the
 * panel asks again by itself. A ranking that is off, not read yet or empty is one line.
 */
export function TradersPanel({ dex, onLine }: { dex: string; onLine?: (isLine: boolean) => void }) {
  const phone = useIsPhone();
  const hook = useHip3DexTraders(dex);
  const read = useReadState(hook);
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = hook.data?.traders ?? null;
  const data = block?.data ?? null;
  useReportedRead("traders", data !== null ? block?.readAt ?? null : null);

  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const words = block ? tradersWords(block, data ? data.rows.length : null) : null;
  const pnl = (row: Hip3DexTrader) => <span className={row.realizedPnlUsd > 0 ? "text-up" : row.realizedPnlUsd < 0 ? "text-down" : undefined}>{signed(row.realizedPnlUsd)}</span>;
  const columns = useMemo(() => {
    const list: FitColumn<Hip3DexTrader>[] = [
      { id: "rank", header: "#", width: "32px", need: 32, fold: 0, numeric: true, cell: (row) => row.rank },
      { id: "trader", header: "Trader", width: track(150, true), need: 150, fold: 0, cell: (row) => <Trader row={row} /> },
      { id: "volume", header: "Volume", width: track(76), need: 76, fold: 0, numeric: true, sortValue: (row) => row.volumeUsd, cell: (row) => formatUsdFigure(row.volumeUsd) },
      { id: "fees", header: "Fees", width: track(64), need: 64, fold: 2, numeric: true, sortValue: (row) => row.feesUsd, cell: (row) => feesText(row.feesUsd) },
      { id: "trades", header: "Trades", width: track(72), need: 72, fold: 1, numeric: true, sortValue: (row) => row.trades, cell: (row) => formatCount(row.trades) },
      { id: "pnl", header: "Realised", width: track(84), need: 84, fold: 0, numeric: true, sortValue: (row) => row.realizedPnlUsd, cell: pnl },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [phone, boxWidth]);
  const tip = (row: Hip3DexTrader) => (
    <>
      <TipTitle>{`#${row.rank}${row.zeroAddress ? ", the null address" : ""}`}</TipTitle>
      <TipLine>
        <TipFigure label="Volume" value={formatUsdFigure(row.volumeUsd)} />
        <TipFigure label="Trades" value={formatCount(row.trades)} />
      </TipLine>
      <TipLine>
        <TipFigure label="Fees" value={feesText(row.feesUsd)} />
        <TipFigure label="Realised" value={signed(row.realizedPnlUsd)} tone={row.realizedPnlUsd > 0 ? "up" : row.realizedPnlUsd < 0 ? "down" : undefined} />
      </TipLine>
    </>
  );
  const warming = hook.warming;
  const gaveUp = hook.gaveUp;
  const decided = block !== null && !warming;
  const isLine = warming || words !== null;
  useEffect(() => {
    if (decided || warming) onLine?.(isLine);
  }, [decided, warming, isLine, onLine]);

  if (warming) return <StatusLine title="Top traders are being read">The service starts reading the ranking at the first look at a DEX. It is ready in a few seconds.</StatusLine>;
  if (gaveUp) return <StatusLine title="Top traders could not be read" action={{ label: "Retry", onClick: hook.refetch }}>The ranking did not come back after several tries.</StatusLine>;
  if (words) {
    return (
      <StatusLine title={words.title} action={words.retry ? { label: "Retry", onClick: hook.refetch } : undefined}>
        {words.text}
      </StatusLine>
    );
  }

  const rows = data?.rows ?? [];
  const first = rows[0];
  const notes = [
    "Rolling window set by the provider, not all time",
    ...(rows.some((row) => row.feesUsd < 0) ? ["A negative fee is a rebate larger than the fees paid"] : []),
    ...(rows.some((row) => row.zeroAddress) ? ["The null address is not a wallet"] : []),
    ...(data && data.unreadRows > 0 ? [`${formatCount(data.unreadRows)} ${data.unreadRows === 1 ? "row" : "rows"} could not be read`] : []),
  ];

  return (
    <Panel
      id="hip3-dex-traders"
      title="Top traders"
      suffix="by volume, rolling"
      legend={<Legend items={notes.map((label) => ({ label }))} />}
      capture={{ filename: `hip3-dex-${dex}-traders`, claim: first ? `The trader with the most volume on ${dex} has traded ${formatUsdFigure(first.volumeUsd)} over the provider's rolling window${first.zeroAddress ? " (the null address)" : ""}.` : undefined }}
      emptyLabel="No trader ranked"
      skeletonSize={6}
      reserveHeight={260}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => `${row.rank}-${row.address}`}
          title={`Top traders of ${dex}`}
          description="The traders with the most volume, over the provider's rolling window."
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <span className="mono text-text-secondary">#{row.rank}</span>
                  <Trader row={row} />
                </>
              }
              values={[<CardValue key="v" label="Volume" value={formatUsdFigure(row.volumeUsd)} />, <CardValue key="t" label="Trades" value={formatCount(row.trades)} />, <CardValue key="p" label="Realised" value={pnl(row)} />]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption={`Top traders of ${dex}`} rowHeight={32} rows={rows} rowId={(row) => `${row.rank}-${row.address}`} captureRows={10} columns={columns} rowTip={tip} />
        </div>
      )}
    </Panel>
  );
}
