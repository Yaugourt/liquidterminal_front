"use client";

import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { StableFlows } from "@/services/stable";
import { clockText, countText, dayText, HOUR_MS, plural, shareText, spanText, usdText } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { reasonText } from "../shared/labels";
import { ChapterTable, StableReport, stableSources, type StableChapter } from "../shared/report";
import { SeriesChart } from "../shared/SeriesChart";
import { creditColumns, hourColumns, RECEIVER_COLUMNS, receiverRows } from "./columns";

export function FlowsReport({ data, onRetry }: { data: StableFlows; onRetry: () => void }) {
  const sources = stableSources();
  const chapters: StableChapter[] = [];
  const { glance, hours, largest } = data;
  let n = 0;

  if (glance.data) {
    const d = glance.data;
    const linked = d.toLinkedContract;
    chapters.push({
      id: "credited",
      subject: "Credited to HyperCore",
      title: `${usdText(d.usd)} of USDC was credited to HyperCore in ${d.window.hours} hours, ${shareText(linked.shareOfWindow)} of it to the linked contract.`,
      text: `${spanText(d.window.from, d.window.to)}: ${plural(d.credits, "credit")} to ${plural(d.receivingAccounts, "account")}. The ledger does not say which user stands behind the credits of the linked contract. Withdrawals and the net flow are not read: ${reasonText(d.notRead.withdrawals).toLowerCase().replace("usdc", "USDC").replace("hyperevm", "HyperEVM")}.`,
      figure: <ChapterTable n={++n} caption="Who was credited" note={sources.cite("ledger", "ledger of the USDC system address", glance)} columns={RECEIVER_COLUMNS} rows={receiverRows(d)} rowId={(row) => row.id} />,
    });
  }
  if (hours.data && hours.data.rows.length > 0) {
    const rows = hours.data.rows;
    const busiest = rows.reduce((best, row) => (row.usd > best.usd ? row : best));
    const total = rows.reduce((sum, row) => sum + row.usd, 0);
    const top = [...rows].sort((a, b) => b.usd - a.usd).slice(0, 6);
    chapters.push({
      id: "hours",
      subject: "By hour",
      title: `The busiest hour, ${dayText(busiest.at)} ${clockText(busiest.at)} UTC, took ${usdText(busiest.usd)}, ${total > 0 ? shareText(busiest.usd / total) : "0%"} of the window.`,
      text: `${countText(rows.length)} full hours are read, none missing. The table gives the ${top.length} largest; the Screen draws them all.`,
      figure: <ChapterTable n={++n} caption="The hours that took the most" note={sources.cite("ledger", "ledger of the USDC system address", hours)} columns={hourColumns(total)} rows={top} rowId={(row) => String(row.at)} />,
    });
  }
  if (largest.data && largest.data.total > 0) {
    const d = largest.data;
    chapters.push({
      id: "largest",
      subject: "Largest credits",
      title: `${plural(d.total, "credit")} of ${usdText(d.fromUsd)} or more ${d.total === 1 ? "makes" : "make"} ${usdText(d.usd)}; ${countText(d.from1m.count)} ${d.from1m.count === 1 ? "is" : "are"} of $1M or more.`,
      text: "The ten largest of the window. An address without a name is given as it is.",
      figure: <ChapterTable n={++n} caption="The ten largest credits" note={sources.cite("ledger", "ledger of the USDC system address", largest)} columns={creditColumns} rows={d.rows.slice(0, 10)} rowId={(row) => `${row.at}-${row.address}-${row.usd}`} />,
    });
  }
  const figures: HeadFigure[] = [];
  if (glance.data) {
    const d = glance.data;
    const linked = d.toLinkedContract;
    const others = d.usd - linked.usd;
    figures.push({
      id: "receivers",
      caption: `USDC credited over the ${d.window.hours} hours, by receiving account`,
      note: `The linked contract is an account of its own, not a user. ${sources.cite("ledger", "ledger of the USDC system address", glance)}`,
      drawing: (
        <BarRows
          max={d.usd}
          heads={{ label: "Credited to", value: "USDC", more: "Share" }}
          rows={[
            { id: "linked", label: "Linked contract", parts: [{ value: linked.usd, ink: "amber" }], value: usdText(linked.usd), more: shareText(linked.shareOfWindow) },
            { id: "others", label: "Other accounts", parts: [{ value: others, ink: "blue" }], value: usdText(others), more: d.usd > 0 ? shareText(others / d.usd) : "" },
          ]}
        />
      ),
    });
  }
  if (hours.data && hours.data.rows.length > 0) {
    const rows = hours.data.rows;
    const top = rows.reduce((best, row, index) => (row.usd > rows[best].usd ? index : best), 0);
    figures.push({
      id: "hours",
      caption: "USDC credited to HyperCore, hour by hour",
      note: `One bar a UTC hour, the busiest marked. ${sources.cite("ledger", "ledger of the USDC system address", hours)}`,
      drawing: (
        <SeriesChart
          from={rows[0].at}
          step={HOUR_MS}
          values={rows.map((row) => row.usd)}
          kind="bars"
          ink="blue"
          height={200}
          label="USDC credited to HyperCore, hour by hour"
          mark={{ index: top, text: usdText(rows[top].usd) }}
          tip={(index) => (
            <>
              <TipTitle>{`${dayText(rows[index].at)} ${clockText(rows[index].at)} UTC, 1 hour`}</TipTitle>
              <TipLine><TipFigure label="Credited" value={usdText(rows[index].usd)} /></TipLine>
            </>
          )}
        />
      ),
    });
  }
  return (
    <StableReport
      page={data.page}
      tab="Flows"
      chapters={chapters}
      sources={sources}
      deck="The USDC that moved from HyperEVM to HyperCore over the last full day, hour by hour, and who received it. One side only."
      method={["The credits are the USDC the system address sent to HyperCore accounts. The legacy Arbitrum bridge and the moves between HyperCore accounts are not in them.", "Mints and burns over a whole day cannot be read: the public node serves recent blocks only."]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
