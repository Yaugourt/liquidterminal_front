"use client";

import type { ReactNode } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { LedgerWindow, LedgerWindows, VaultWindow } from "@/services/vaults";
import { Fig, Figs, ReadNotes } from "../bits";
import { withdrawerColumns } from "../columns";
import { FoldTable } from "../FoldTable";
import { dayText, plural, shareText, signedUsdText, stampText, usdText, WINDOW_LABEL, WINDOW_OPTIONS, WINDOW_WORDS } from "../format";
import { Key } from "../ink";
import type { PanelOf } from "../panel";
import { TwoWayBars } from "../TwoWayBars";

export const moved = (window: LedgerWindow | null) => window !== null && window.deposits + window.withdrawals > 0;
const ledgerWindow = (windows: LedgerWindows | null, chosen: VaultWindow): LedgerWindow | null => windows?.[chosen] ?? null;

interface FlowsPanelProps extends PanelOf<unknown> {
  windows: LedgerWindows | null;
  window: VaultWindow;
  onWindow: (window: VaultWindow) => void;
  note?: ReactNode;
}

/** What came in and what went out, event by event, from the ledger of the vault. The window also rules the withdrawals beside it. */
export function FlowsPanel({ block, state, windows, window, onWindow, note }: FlowsPanelProps) {
  const now = ledgerWindow(windows, window);
  const buckets = now?.buckets ?? [];
  return (
    <Panel
      id="vault-flows"
      title="Deposits and withdrawals"
      controlWraps
      {...state}
      status={windows && !now ? "empty" : state.status}
      emptyLabel="No reading in this window"
      skeleton="block"
      reserveHeight={300}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={onWindow} />}
      figures={
        now && (
          <Figs>
            <Fig lead label={`Net flow, ${WINDOW_LABEL[window]}`} value={signedUsdText(now.netUsd)} sub="deposits minus withdrawals" />
            <Fig label="Deposited" value={usdText(now.depositedUsd)} sub={plural(now.deposits, "deposit")} />
            <Fig label="Withdrawn" value={usdText(now.withdrawnUsd)} sub={plural(now.withdrawals, "withdrawal")} />
          </Figs>
        )
      }
      legend={
        now && (
          <>
            {moved(now) && (
              <>
                <Key ink="blue">Deposits</Key>
                <Key ink="indigo">Withdrawals</Key>
                <Key>{`Per ${now.step}, the first and the last in part`}</Key>
              </>
            )}
            {note}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {now &&
        (moved(now) ? (
          <TwoWayBars
            bars={buckets.map((bucket) => ({ at: bucket.at, up: bucket.depositedUsd, down: bucket.withdrawnUsd }))}
            step={now.step}
            label={`Deposits and withdrawals per ${now.step}, ${WINDOW_WORDS[window]}`}
            height={250}
            tip={(index) => {
              const bucket = buckets[index];
              return (
                <>
                  <TipTitle>{now.step === "hour" ? `Hour from ${stampText(bucket.at)}` : dayText(bucket.at)}</TipTitle>
                  <TipLine>
                    <TipFigure label={plural(bucket.deposits, "deposit")} value={usdText(bucket.depositedUsd)} />
                    <TipFigure label={plural(bucket.withdrawals, "withdrawal")} value={usdText(bucket.withdrawnUsd)} />
                  </TipLine>
                </>
              );
            }}
          />
        ) : (
          <p className="text-[13px] leading-5 text-text-secondary">{`No deposit and no withdrawal over ${WINDOW_WORDS[window]}.`}</p>
        ))}
    </Panel>
  );
}

/** The addresses that withdrew the most in the window of the panel beside it. */
export function WithdrawalsPanel({ state, windows, window, bars = false }: PanelOf<unknown> & { windows: LedgerWindows | null; window: VaultWindow; bars?: boolean }) {
  const now = ledgerWindow(windows, window);
  const top = now?.withdrawers.top ?? [];
  return (
    <Panel
      id="vault-withdrawals"
      title="Largest withdrawals"
      suffix={WINDOW_LABEL[window]}
      {...state}
      status={windows && !now ? "empty" : state.status}
      emptyLabel="No reading in this window"
      skeletonSize={8}
      figures={
        now &&
        now.withdrawals > 0 && (
          <Figs>
            <Fig lead label="Withdrawing addresses" value={now.withdrawers.addresses.toLocaleString("en-US")} />
            {now.withdrawers.topShare !== null && now.withdrawers.addresses > top.length && <Fig label={`Largest ${top.length}`} value={shareText(now.withdrawers.topShare)} sub="of the amount withdrawn" />}
          </Figs>
        )
      }
      legend={now && now.withdrawals > 0 && <Key>Addresses, never names</Key>}
    >
      {now &&
        (top.length > 0 ? (
          <FoldTable caption={`Largest withdrawals, ${WINDOW_WORDS[window]}`} columns={withdrawerColumns({ max: top[0].usd, bars })} rows={top} rowId={(row) => row.address} />
        ) : (
          <p className="text-[13px] leading-5 text-text-secondary">{`No withdrawal over ${WINDOW_WORDS[window]}.`}</p>
        ))}
    </Panel>
  );
}
