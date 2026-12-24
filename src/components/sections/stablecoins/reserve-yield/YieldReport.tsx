"use client";

import type { StableReserveYield } from "@/services/stable";
import { clockText, countText, dayMs, dayYearText, exactUsdText, plural, shareText, stampText, usdText } from "../shared/format";
import { ChapterTable, PAIR_COLUMNS, StableReport, stableSources, type StableChapter } from "../shared/report";
import { AMOUNT_COLUMNS, paymentColumns, reserveRows } from "../shared/report-tables";
import { paymentsFigure, reserveFigure } from "../shared/figures";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { INFERRED_TEXT, nextSentence } from "../shared/yield-bits";
import { largeRows, ledgerColumns, ledgerRowId, rateColumns, rateText } from "./columns";

export function YieldReport({ data, onRetry }: { data: StableReserveYield; onRetry: () => void }) {
  const sources = stableSources();
  const chapters: StableChapter[] = [];
  const { reserve, ledger, rate } = data;
  const y = data.yield;
  let n = 0;

  if (y.data && y.data.payments.length > 0) {
    const d = y.data;
    chapters.push({
      id: "payments",
      subject: "Payments",
      title: `The USDC reserve has paid ${exactUsdText(d.paidInAllUsd)} in ${plural(d.payments.length, "payment")}, ${countText(d.sentNextDay.count)} of ${countText(d.sentNextDay.of)} sent to the Assistance Fund the next day.`,
      text: `${exactUsdText(d.sentToFundUsd)} was sent on. The small difference is measured; no cause is known.`,
      figure: <ChapterTable n={++n} caption="The payments, in USDC" note={sources.cite("ledger", "ledger of the USDC interest account", y)} columns={paymentColumns(true)} rows={d.payments.slice(-12)} rowId={(row) => String(row.paidAt)} />,
    });
    chapters.push({
      id: "calendar",
      subject: "Calendar",
      title: `The next payment is ${nextSentence(d.next, y.readTo)}.`,
      text: `${INFERRED_TEXT(d.next)}. ${countText(d.next.paymentsOnExpectedDay)} of ${countText(d.next.paymentsSeen)} came on the expected UTC day, at ${d.payments.slice(-3).map((row) => clockText(row.paidAt)).join(", ")} UTC for the latest: the day is regular, the hour is not. It is a pattern, not a promise.`,
      figure: (
        <ChapterTable
          n={++n}
          caption="The interval that comes next"
          note={sources.cite("ledger", "ledger of the USDC interest account", y)}
          columns={PAIR_COLUMNS}
          rows={[
            { label: "First date", value: dayYearText(dayMs(d.next.interval.from)) },
            { label: "Last date", value: dayYearText(dayMs(d.next.interval.to)) },
            { label: "Payment expected", value: dayYearText(dayMs(d.next.expectedDay)) },
            { label: "State at the reading", value: d.next.state === "late" ? "not received yet" : "not due yet" },
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  if (rate.data && rate.data.intervals.length > 0) {
    const d = rate.data;
    const known = d.intervals.filter((row) => row.impliedYearlyRate !== null);
    const last = known.at(-1);
    chapters.push({
      id: "rate",
      subject: "Implied rate",
      title: last ? `The last interval with enough days implies ${rateText(last.impliedYearlyRate)} a year on the whole reserve.` : "No implied rate can be given yet.",
      text: last ? "The payment over the average reserve of the interval, brought to 365 days without compounding. An estimate: the settled rate is published nowhere we read." : `A rate needs the reserve of ${plural(d.intervals[0].daysNeeded, "day")} of an interval. The public node keeps no past balance, so the reserve is recorded once a day from now on; ${d.days.length === 0 ? "no day is recorded yet" : `${plural(d.days.length, "day")} ${d.days.length === 1 ? "is" : "are"} recorded`}.`,
      figure: <ChapterTable n={++n} caption="What each paid interval allows" note={sources.cite("rate", "payments, and the reserve recorded once a day by Liquid Terminal", rate)} columns={rateColumns} rows={d.intervals} rowId={(row) => String(row.index)} />,
    });
  }
  if (reserve.data) {
    const d = reserve.data;
    chapters.push({
      id: "reserve",
      subject: "Reserve",
      title: `The yield is earned on a reserve of ${usdText(d.usd)}, ${shareText(d.treasury.shareOfReserve)} of it at the treasury.`,
      text: `Balances read on HyperEVM at ${stampText(d.block.at)}.${d.ratio === null ? "" : ` The treasury holds ${d.ratio.toFixed(1)} for 1 at the linked contract; the documentation sets 9 to 1.`}`,
      figure: <ChapterTable n={++n} caption="The USDC reserve and the ERC-20 supply" note={sources.cite("reserve", "balances and supply of USDC on HyperEVM", reserve)} columns={AMOUNT_COLUMNS} rows={reserveRows(d)} rowId={(row) => row.id} />,
    });
  }
  if (ledger.data && ledger.data.from1000 > 0) {
    const d = ledger.data;
    chapters.push({
      id: "ledger",
      subject: "Interest account ledger",
      title: `${countText(d.from1000)} of the ${plural(d.total, "USDC transfer")} of the interest account are of $1,000 or more.`,
      text: "The payer is an address without a label: the documentation names no role for it.",
      figure: <ChapterTable n={++n} caption="The transfers of $1,000 or more, newest first" note={sources.cite("ledger", "ledger of the USDC interest account", ledger)} columns={ledgerColumns(y.data?.assistanceFund ?? null)} rows={largeRows(d).slice(0, 12)} rowId={ledgerRowId} />,
    });
  }
  const figures: HeadFigure[] = [];
  if (y.data && y.data.payments.length > 0) {
    const source = sources.cite("ledger", "ledger of the USDC interest account", y);
    figures.push(paymentsFigure(y.data.payments, exactUsdText, source));
    const kept = y.data.payments.slice(-6).flatMap((row) => (row.keptUsd === null ? [] : [{ row, usd: row.keptUsd }]));
    if (kept.length > 0) {
      figures.push({
        id: "kept",
        caption: "Received minus sent to the Assistance Fund, per payment",
        note: `No cause is known for the difference. ${source}`,
        drawing: <BarRows heads={{ label: "Paid", value: "USDC" }} rows={kept.map(({ row, usd }) => ({ id: String(row.paidAt), label: dayYearText(row.paidAt), parts: [{ value: usd, ink: "indigo" }], value: exactUsdText(usd) }))} />,
      });
    }
  }
  if (reserve.data) figures.push(reserveFigure(reserve.data, sources.cite("reserve", "balances and supply of USDC on HyperEVM", reserve)));
  return (
    <StableReport
      page={data.page}
      tab="Reserve yield"
      chapters={chapters}
      sources={sources}
      deck="What the USDC reserve has paid to the protocol, when the next payment is expected, and what can and cannot be said of a rate."
      method={["Two sends of one UTC day are one payment. The schedule is inferred from the payments seen, its start included: it is published nowhere we read.", "No forecast and no yearly income are given."]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
