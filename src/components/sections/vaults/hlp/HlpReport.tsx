"use client";

import type { VaultsHlp } from "@/services/vaults";
import type { HlpDaily } from "@/services/vaults/hlp-daily";
import { Return, Signed } from "../shared/bits";
import { depositorColumns, listText, positionColumns, withdrawerColumns } from "../shared/columns";
import { FoldTable } from "../shared/FoldTable";
import { countText, plural, returnText, shareText, signedUsdText, usdText, WINDOW_WORDS } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { valueFigure } from "../shared/figures";
import { historyRows, WINDOW_COLUMNS } from "../shared/history-rows";
import { reasonText } from "../shared/labels";
import { ledgerRows, LEDGER_COLUMNS } from "../shared/ledger-rows";
import { ChapterTable, PAIR_COLUMNS, VaultsReport, vaultsSources, type VaultsChapter } from "../shared/report";
import { partColumns } from "./columns";
import { dailyChapters } from "./daily-report";
import { accountNames } from "./labels";
import { ownGainNote } from "./money";

export function HlpReport({ data, daily, onRetry }: { data: VaultsHlp; daily: HlpDaily | null; onRetry: () => void }) {
  const sources = vaultsSources();
  const chapters: VaultsChapter[] = [];
  const { glance, history, composition, positions, flows, depositors } = data;
  let table = 0;

  if (glance.data) {
    const d = glance.data;
    chapters.push({
      id: "glance",
      subject: "HLP at a glance",
      title: `HLP is worth ${usdText(d.valueUsd)}, its ${plural(d.innerVaults, "inner vault")} included.`,
      text: "HLP contains its inner vaults: it is counted once and they are never added to it. The value includes deposits and withdrawals: it is not a performance.",
      figure: (
        <ChapterTable
          n={++table}
          caption="HLP now"
          note={sources.cite("glance", "details and ledger of HLP", glance)}
          columns={PAIR_COLUMNS}
          rows={[
            { label: "Value", value: usdText(d.valueUsd) },
            { label: "Net flow, 30 days", value: <Signed value={d.netFlow30dUsd} reason={reasonText("VAULTS_LEDGER_NO_DATA")} /> },
            { label: "Return, 30 days, time weighted", value: <Return value={d.return30d} reason={null} /> },
            { label: "Deposits", value: d.depositsOpen ? "On" : "Off" },
            { label: "Lock-up after the last deposit", value: plural(d.lockupDays, "day") },
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  if (history.data) {
    const week = history.data.windows.week;
    const rest = week ? [`a gain of ${signedUsdText(week.gainUsd)}`, week.return === null ? "" : `a return of ${returnText(week.return)} without deposits`, week.netFlowUsd === null ? "" : `a net flow of ${signedUsdText(week.netFlowUsd)}`].filter(Boolean) : [];
    chapters.push({
      id: "history",
      subject: "HLP value over time",
      title: week ? `Over 7 days its value changed by ${signedUsdText(week.changeUsd)}: ${rest.length > 1 ? `${rest.slice(0, -1).join(", ")} and ${rest.at(-1)}` : rest[0]}.` : `HLP is worth ${usdText(history.data.valueUsd)}.`,
      text: "Four figures of their own for each window. The series since creation starts at a value of zero: it gives a gain, no net flow and no return.",
      figure: <ChapterTable n={++table} caption="HLP over four windows" note={`Return time weighted over the points of Hyperliquid, not annualised. ${sources.cite("history", "series of HLP", history)}`} columns={WINDOW_COLUMNS} rows={historyRows(history.data)} rowId={(row) => row.window} />,
    });
  }
  chapters.push(...dailyChapters(daily, sources, () => ++table));
  if (composition.data) {
    const d = composition.data;
    const own = d.rows.find((row) => row.kind === "own");
    const ownNote = ownGainNote(d);
    chapters.push({
      id: "composition",
      subject: "Where the money sits",
      title: d.earnUsd === null ? `The value of HLP sits in ${plural(d.rows.length, "account")}; what is lent in Earn is not read.` : `${shareText(d.earnShare)} of HLP is lent as USDC in Earn; ${usdText(d.otherInnerUsd)} sits in the other inner vaults${own ? ` and ${usdText(own.valueUsd)} in the account of the parent` : ""}.`,
      text: "The value of HLP is where its inner vaults and its own account hold it. It is not a statement of what each inner vault does.",
      figure: <ChapterTable n={++table} caption="The parts of the value of HLP" note={`${ownNote ? `${ownNote}. ` : ""}${sources.cite("composition", "details of the inner vaults, and Earn", composition)}`} columns={partColumns({ max: 0, report: true })} rows={d.rows} rowId={(row) => row.address} />,
    });
  }
  if (positions.data && positions.data.total > 0) {
    const d = positions.data;
    chapters.push({
      id: "positions",
      subject: "Positions held",
      title: `At the reading HLP held ${usdText(d.grossUsd)} of positions in ${plural(d.markets, "market")}: ${usdText(d.netLongUsd)} net long and ${usdText(Math.abs(d.netShortUsd))} net short, market by market.`,
      text: `${countText(d.marketsBothWays)} of these markets are held both ways by two accounts, so the net is smaller than the gross. A snapshot, not live.`,
      figure: (
        <div className="flex flex-col gap-6">
          <ChapterTable
            n={++table}
            caption="Exposure, and the ten largest positions"
            note={sources.cite("positions", "positions of the accounts of HLP", positions)}
            columns={PAIR_COLUMNS}
            rows={[
              { label: "Long", value: usdText(d.longUsd) },
              { label: "Short", value: usdText(d.shortUsd) },
              { label: "Account value of these accounts", value: usdText(d.accountValueUsd) },
              { label: "Margin used", value: usdText(d.marginUsedUsd) },
            ]}
            rowId={(row) => row.label}
          />
          <FoldTable caption="The ten largest positions" columns={positionColumns({ accountName: accountNames(composition.data), withLiquidation: false }).filter((column) => !["share", "leverage", "margin"].includes(column.id))} rows={d.rows.slice(0, 10)} rowId={(row) => `${row.account}-${row.market}-${row.side}`} rowHeight={30} />
        </div>
      ),
    });
  }
  const week = flows.data?.week ?? null;
  if (flows.data && week) {
    chapters.push({
      id: "flows",
      subject: "Deposits and withdrawals",
      title: `Over 7 days HLP received ${usdText(week.depositedUsd)} in ${plural(week.deposits, "deposit")} and paid out ${usdText(week.withdrawnUsd)} in ${plural(week.withdrawals, "withdrawal")}.`,
      text: `${plural(week.withdrawers.addresses, "address", "addresses")} withdrew${week.withdrawers.topShare === null ? "" : `; the ${countText(week.withdrawers.top.length)} largest took ${shareText(week.withdrawers.topShare)}`}. The ledger names who withdraws, not who deposits.`,
      figure: (
        <div className="flex flex-col gap-6">
          <ChapterTable n={++table} caption="Deposits and withdrawals by window" note={sources.cite("flows", "ledger of HLP", flows)} columns={LEDGER_COLUMNS} rows={ledgerRows(flows.data)} rowId={(row) => row.label} />
          {week.withdrawers.top.length > 0 && <FoldTable caption={`Largest withdrawals, ${WINDOW_WORDS.week}`} columns={withdrawerColumns({ max: 0, bars: false })} rows={week.withdrawers.top} rowId={(row) => row.address} rowHeight={30} />}
        </div>
      ),
    });
  }
  if (depositors.data && depositors.data.rows.length > 0) {
    const d = depositors.data;
    chapters.push({
      id: "depositors",
      subject: "Depositors",
      title: `The ${countText(d.listed)} depositors listed hold ${usdText(d.listedUsd)}${d.listedShare === null ? "" : `, ${shareText(d.listedShare)} of HLP`}.`,
      text: `${d.complete ? `The list is complete: ${listText(d)}.` : "The list is partial: the total number of depositors is not read."} Addresses, never names.`,
      figure: <ChapterTable n={++table} caption="The ten largest rows of the list" note={sources.cite("depositors", "depositors of HLP", depositors)} columns={depositorColumns({ of: "HLP", readAt: depositors.readAt ?? 0 }).filter((column) => !["days", "entered", "lock"].includes(column.id))} rows={d.rows.slice(0, 10)} rowId={(row) => row.address} />,
    });
  }
  const figures: HeadFigure[] = [];
  if (composition.data && composition.data.earnUsd !== null && composition.data.otherInnerUsd !== null) {
    const d = composition.data;
    const own = d.rows.find((row) => row.kind === "own");
    figures.push({
      id: "split",
      caption: "Where the value of HLP sits",
      note: `HLP counted once. ${sources.cite("composition", "details of the inner vaults, and Earn", composition)}`,
      drawing: (
        <BarRows
          max={d.valueUsd}
          rows={[
            { id: "earn", label: "Lent in Earn", parts: [{ value: d.earnUsd ?? 0, ink: "blue" }], value: usdText(d.earnUsd), more: shareText(d.earnShare) },
            { id: "inner", label: "Other inner vaults", parts: [{ value: d.otherInnerUsd ?? 0, ink: "indigo" }], value: usdText(d.otherInnerUsd), more: shareText(d.otherInnerShare) },
            ...(own ? [{ id: "own", label: "HLP's own account", parts: [{ value: own.valueUsd, ink: "violet" as const }], value: usdText(own.valueUsd), more: shareText(own.shareOfHlp) }] : []),
          ]}
        />
      ),
    });
  }
  if (history.data) figures.push(...valueFigure("HLP", history.data, sources.cite("history", "series of HLP", history), 150));
  if (week && week.deposits + week.withdrawals > 0) {
    figures.push({
      id: "ledger",
      caption: "Deposits and withdrawals of HLP over 7 days",
      note: `Read event by event. ${sources.cite("flows", "ledger of HLP", flows)}`,
      drawing: (
        <BarRows
          heads={{ label: "Ledger", value: "Dollars", more: "Events" }}
          rows={[
            { id: "in", label: "Deposits", parts: [{ value: week.depositedUsd, ink: "blue" }], value: usdText(week.depositedUsd), more: countText(week.deposits) },
            { id: "out", label: "Withdrawals", parts: [{ value: week.withdrawnUsd, ink: "indigo" }], value: usdText(week.withdrawnUsd), more: countText(week.withdrawals) },
          ]}
        />
      ),
    });
  }
  return (
    <VaultsReport
      page={data.page}
      tab="HLP"
      chapters={chapters}
      sources={sources}
      deck="What HLP is worth and how it moved, where its money sits, what it holds, whether depositors come in or leave, and who they are, with deposits kept apart from performance."
      method={[
        "HLP is a parent vault that contains its inner vaults: it is counted once. Its value includes deposits and withdrawals and is never shown as a performance. The net flow is read event by event in the ledger, with only the rows about HLP itself. The return is time weighted over the points of Hyperliquid, deposits left out, for a named window, never annualised.",
        "The points of a series are not evenly spaced: an event between two points is invisible. The names of the inner vaults are the ones on-chain; the documentation does not say what each does. Not shown: the number of depositors, who made a deposit, the rate of the lending in Earn, and any yearly rate.",
      ]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
