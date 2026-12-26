"use client";

import type { VaultDetails } from "@/services/vaults";
import { Return, Signed } from "../shared/bits";
import { depositorColumns, listText, positionColumns, withdrawerColumns } from "../shared/columns";
import { FoldTable } from "../shared/FoldTable";
import { countText, dayYearText, plural, returnText, shareText, signedUsdText, usdText } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { valueFigure } from "../shared/figures";
import { historyRows, WINDOW_COLUMNS } from "../shared/history-rows";
import { ledgerRows, LEDGER_COLUMNS } from "../shared/ledger-rows";
import { reasonText } from "../shared/labels";
import { ChapterTable, PAIR_COLUMNS, VaultsReport, vaultsSources, type VaultsChapter } from "../shared/report";

/** The Report of one vault. Its titles say "this vault": the name is the leader's and stays a label above the sheet. */
export function VaultReport({ data, onRetry }: { data: VaultDetails; onRetry: () => void }) {
  const sources = vaultsSources();
  const chapters: VaultsChapter[] = [];
  const { identity, history, drawdown, terms, depositors, positions, flows } = data;
  let table = 0;

  if (identity.data) {
    const d = identity.data;
    const week = history.data?.windows.week ?? null;
    const t = terms.data;
    chapters.push({
      id: "now",
      subject: "The vault now",
      title: d.closed ? `This vault is closed; ${usdText(d.valueUsd)} is left in it.` : `This vault is worth ${usdText(d.valueUsd)}.`,
      text: d.closed ? `Created on ${dayYearText(d.createdAt)}. A closed vault takes no deposit and is in no total.` : `Created on ${dayYearText(d.createdAt)}. The value includes deposits and withdrawals: it is not a performance.`,
      figure: (
        <ChapterTable
          n={++table}
          caption="The vault and its terms"
          note={`${t ? "Lock-up from the documentation of Hyperliquid. " : ""}${sources.cite(d.from === "list" ? "list" : "vault", d.from === "list" ? "public list of vaults" : "details of the vault", identity)}`}
          columns={PAIR_COLUMNS}
          rows={[
            { label: d.closed ? "Value left" : "Value", value: usdText(d.valueUsd) },
            ...(week && !d.closed
              ? [
                  { label: "Net flow, 7 days", value: <Signed value={week.netFlowUsd} reason={reasonText(week.netFlowReason)} /> },
                  { label: "Return, 7 days, time weighted", value: <Return value={week.return} reason={week.returnReason} /> },
                ]
              : []),
            { label: "Gain since creation", value: <Signed value={d.gains.sinceCreationUsd} reason="Not read" /> },
            { label: "Deposits", value: d.closed ? "Closed" : d.depositsOpen === null ? "Not read" : d.depositsOpen ? "On" : "Off" },
            ...(t
              ? [
                  { label: "Leader share", value: shareText(t.leaderShare) },
                  { label: "Profit share of the leader", value: shareText(t.profitShare) },
                  { label: "Lock-up after the last deposit", value: plural(t.lockupDays, "day") },
                ]
              : []),
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  const rows = history.data ? historyRows(history.data) : [];
  if (rows.length > 0) {
    const month = history.data?.windows.month ?? null;
    const still = month !== null && Math.abs(month.gainUsd) < 1 && Math.abs(month.netFlowUsd ?? 0) < 1;
    chapters.push({
      id: "moved",
      subject: "What moved the value",
      title: month && !still ? `Over 30 days its value changed by ${signedUsdText(month.changeUsd)}: a gain of ${signedUsdText(month.gainUsd)}${month.netFlowUsd === null ? "" : ` and a net flow of ${signedUsdText(month.netFlowUsd)}`}.` : still ? "Its value did not move over 30 days." : "The value of this vault by window.",
      text: "The change of value is the net flow plus the gain. The return leaves deposits out and is given for its window only.",
      figure: <ChapterTable n={++table} caption="Value change, net flow, gain and return by window" note={`Return time weighted over the points of Hyperliquid, not annualised. ${sources.cite("vault", "details of the vault", history)}`} columns={WINDOW_COLUMNS} rows={rows} rowId={(row) => row.window} />,
    });
  }
  if (drawdown.data && drawdown.data.largestFallUsd !== 0) {
    const d = drawdown.data;
    chapters.push({
      id: "drawdown",
      subject: "Drawdown",
      title: `Its gain fell by ${usdText(Math.abs(d.largestFallUsd))} at most from a peak${d.peakAt !== null && d.troughAt !== null ? `, between ${dayYearText(d.peakAt)} and ${dayYearText(d.troughAt)}` : ""}.`,
      text: `Measured on the cumulative gain, so a withdrawal is not a fall. It is a lower bound: up to ${d.largestGapDays.toFixed(1)} days separate two points.`,
      figure: (
        <ChapterTable
          n={++table}
          caption="Falls of the gain"
          note={sources.cite("vault", "details of the vault", drawdown)}
          columns={PAIR_COLUMNS}
          rows={[
            { label: "Largest fall, in dollars", value: usdText(d.largestFallUsd) },
            { label: "Largest fall, in percent", value: d.lostEverything ? "Not measurable in percent" : returnText(d.fallShare) },
            ...(d.lostEverything ? [{ label: `Lost by ${dayYearText(d.lostEverything.at)}`, value: usdText(d.lostEverything.heldUsd) }] : []),
            { label: "Now, under the last peak", value: usdText(d.nowUsd) },
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  if (positions.data && positions.data.total > 0) {
    const d = positions.data;
    chapters.push({
      id: "positions",
      subject: "Positions held",
      title: `At the reading it held ${plural(d.total, "position")} worth ${usdText(d.grossUsd)}${d.leverage === null ? "" : `, ${d.leverage.toFixed(2)}x its perps account`}.`,
      text: `${usdText(d.longUsd)} long and ${usdText(d.shortUsd)} short. A snapshot, not live.`,
      figure: <ChapterTable n={++table} caption={d.total > 10 ? "The ten largest positions" : "The positions"} note={sources.cite("positions", "positions of the vault", positions)} columns={positionColumns({ withLiquidation: d.anyLiquidationPrice }).filter((column) => !["share", "leverage", "margin"].includes(column.id))} rows={d.rows.slice(0, 10)} rowId={(row) => `${row.market}-${row.side}`} />,
    });
  }
  const month = flows.data?.windows.month ?? null;
  if (flows.data && month && month.deposits + month.withdrawals > 0) {
    chapters.push({
      id: "flows",
      subject: "Deposits and withdrawals",
      title: `Over 30 days it received ${usdText(month.depositedUsd)} in ${plural(month.deposits, "deposit")} and paid out ${usdText(month.withdrawnUsd)} in ${plural(month.withdrawals, "withdrawal")}.`,
      text: `${plural(month.withdrawers.addresses, "address", "addresses")} withdrew${month.withdrawers.topShare === null ? "" : `; the ${countText(month.withdrawers.top.length)} largest took ${shareText(month.withdrawers.topShare)}`}. The ledger names who withdraws, not who deposits.`,
      figure: (
        <div className="flex flex-col gap-6">
          <ChapterTable n={++table} caption="Deposits and withdrawals by window" note={sources.cite("flows", "ledger of the vault", flows)} columns={LEDGER_COLUMNS} rows={ledgerRows(flows.data.windows)} rowId={(row) => row.label} />
          {month.withdrawers.top.length > 0 && <FoldTable caption="Largest withdrawals, 30 days" columns={withdrawerColumns({ max: 0, bars: false })} rows={month.withdrawers.top} rowId={(row) => row.address} rowHeight={30} />}
        </div>
      ),
    });
  }
  if (depositors.data && depositors.data.rows.length > 0) {
    const d = depositors.data;
    chapters.push({
      id: "depositors",
      subject: "Depositors",
      title: d.complete ? `It has ${plural(d.total ?? d.listed, "depositor")}${d.leaderIncluded ? ", leader included" : ""}.` : `The ${countText(d.listed)} depositors listed hold ${usdText(d.listedUsd)}${d.listedShare === null ? "" : `, ${shareText(d.listedShare)} of the vault`}.`,
      text: `${d.complete ? "The balances listed add up to the value of the vault: nobody is missing." : `A ${listText(d)}.`} Addresses, never names.`,
      figure: <ChapterTable n={++table} caption={d.rows.length > 10 ? "The ten largest rows of the list" : "The depositors"} note={sources.cite("vault", "details of the vault", depositors)} columns={depositorColumns({ of: "vault", readAt: depositors.readAt ?? 0 }).filter((column) => !["days", "entered", "lock"].includes(column.id))} rows={d.rows.slice(0, 10)} rowId={(row) => row.address} />,
    });
  }
  const figures: HeadFigure[] = [];
  const moved = history.data?.windows.month ?? null;
  if (history.data && moved && Math.max(Math.abs(moved.changeUsd), Math.abs(moved.gainUsd)) >= 1) {
    const source = sources.cite("vault", "details of the vault", history);
    const row = (id: string, label: string, usd: number, ink: "indigo" | "blue" | "white") => ({ id, label, parts: [{ value: usd, ink }], value: signedUsdText(usd) });
    figures.push({
      id: "moved",
      caption: `${moved.netFlowUsd === null ? "Gain" : "Net flow and gain"} of the vault over 30 days`,
      note: `Bar lengths are absolute amounts, the sign is in the figure. ${source}`,
      drawing: <BarRows heads={{ label: "Measure", value: "Dollars" }} rows={[...(moved.netFlowUsd === null ? [] : [row("flow", "Net flow", moved.netFlowUsd, "indigo")]), row("gain", "Gain", moved.gainUsd, "blue"), row("change", "Change of value", moved.changeUsd, "white")]} />,
    });
    figures.push(...valueFigure("the vault", history.data, source));
  }
  return (
    <VaultsReport
      page={data.page}
      tab="One vault"
      chapters={chapters}
      sources={sources}
      deck="What the vault is worth, what moved its value, how far its gain fell, what it holds, and whether money comes in or leaves."
      method={[
        "The value of a vault includes its deposits and withdrawals and is never shown as a performance. The net flow of a window is the change of value minus the gain; the deposits and withdrawals are read event by event in the ledger. The return is time weighted over the points of Hyperliquid, deposits left out, for a named window, never annualised.",
        "The points are not evenly spaced: an event between two points is invisible. A vault is identified by its address; its name and its description are its leader's words and nothing in them was checked.",
      ]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
