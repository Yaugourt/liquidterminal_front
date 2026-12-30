"use client";

import type { ReactNode } from "react";
import { useFlowsHistory, type StableFlows } from "@/services/stable";
import { ReportFigure } from "../../perpetuals/shared/report-parts";
import { clockText, countText, dayText, plural, shareText, signedUsdText, spanText, usdText } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { Key } from "../shared/ink";
import { reasonText } from "../shared/labels";
import { ChapterTable, StableReport, stableSources, type StableChapter } from "../shared/report";
import { receiverRows } from "./charts-model";
import { creditColumns, FLOW_DAY_COLUMNS, HOUR_COLUMNS, netHours, RECEIVER_COLUMNS } from "./columns";
import { CreditDots } from "./CreditDots";
import { ENOUGH_DAYS, flowsKept, slotsOf } from "./history-model";
import { dayWords, FLOWS_BY_DAY_LABEL } from "./HistoryPanel";
import { HourFlow, NetKey } from "./HourFlow";
import { NetChart } from "./panels";

export function FlowsReport({ data, onRetry }: { data: StableFlows; onRetry: () => void }) {
  const sources = stableSources();
  const chapters: StableChapter[] = [];
  const { glance, hours, largest } = data;
  const history = useFlowsHistory().data;
  let n = 0;
  // The two drawings of the head come first; the ones beside a chapter are numbered after them.
  let drawn = (hours.data && hours.data.rows.length > 0 ? 1 : 0) + (glance.data ? 1 : 0);
  const keys = (children: ReactNode) => <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] leading-4 text-text-secondary">{children}</div>;

  if (glance.data && hours.data && hours.data.rows.length > 0) {
    const d = glance.data;
    const rows = hours.data.rows;
    const { mostIn, mostOut, out } = netHours(rows);
    const top = [...rows].sort((a, b) => Math.abs(b.netUsd) - Math.abs(a.netUsd)).slice(0, 6);
    const marks = [mostIn && `the largest net in was ${usdText(mostIn.netUsd)}, ${dayText(mostIn.at)} ${clockText(mostIn.at)}`, mostOut && `the largest net out ${usdText(-mostOut.netUsd)}, ${dayText(mostOut.at)} ${clockText(mostOut.at)}`].filter(Boolean).join("; ");
    chapters.push({
      id: "hours",
      subject: "Entering or leaving",
      title: `${usdText(Math.abs(d.netUsd))} more USDC ${d.netUsd >= 0 ? "entered HyperCore than left it" : "left HyperCore than entered it"} over the HyperEVM route in ${d.window.hours} hours.`,
      text: `${spanText(d.window.from, d.window.to)}: ${usdText(d.usd)} in, ${usdText(d.out.usd)} out in ${plural(d.out.sends, "send")}. More left than came in during ${countText(out)} of the ${countText(rows.length)} hours${marks ? `; ${marks}` : ""}. ${reasonText(d.notRead.netFlow)}.`,
      figure: (
        <div className="grid min-w-0 grid-cols-1 gap-7">
          <ChapterTable n={++n} caption="The hours with the largest net" note={sources.cite("ledger", "ledger of the USDC system address", hours)} columns={HOUR_COLUMNS} rows={top} rowId={(row) => String(row.at)} />
          <ReportFigure label={`Figure ${++drawn}`} caption="The net added up, hour by hour" note={`Zero at the start of the window: a sum of the route, not a balance. ${signedUsdText(d.netUsd)} at the end. ${sources.cite("ledger", "ledger of the USDC system address", hours)}`}>
            <NetChart rows={rows} height={180} />
          </ReportFigure>
          <ReportFigure label={`Figure ${++drawn}`} caption="Transfers over the HyperEVM route, hour by hour" note={`Credits to HyperCore accounts above zero, sends to HyperEVM under it. ${sources.cite("ledger", "ledger of the USDC system address", hours)}`}>
            {keys(
              <>
                <Key ink="blue">Credits in</Key>
                <Key ink="violet">Sends out</Key>
              </>
            )}
            <HourFlow rows={rows} height={180} measure="count" />
          </ReportFigure>
        </div>
      ),
    });
  }
  if (glance.data) {
    const d = glance.data;
    const linked = d.toLinkedContract;
    chapters.push({
      id: "credited",
      subject: "Credited to HyperCore",
      title: `${usdText(d.usd)} of USDC was credited to HyperCore in ${d.window.hours} hours, ${shareText(linked.shareOfWindow)} of it to the linked contract.`,
      text: `${spanText(d.window.from, d.window.to)}: ${plural(d.credits, "credit")} to ${plural(d.receivingAccounts, "account")}. The ledger does not say which user stands behind the credits of the linked contract.`,
      figure: <ChapterTable n={++n} caption="Who was credited" note={sources.cite("ledger", "ledger of the USDC system address", glance)} columns={RECEIVER_COLUMNS} rows={receiverRows(d, largest.data)} rowId={(row) => row.id} />,
    });
  }
  if (largest.data && largest.data.total > 0) {
    const d = largest.data;
    chapters.push({
      id: "largest",
      subject: "Largest credits",
      title: `${plural(d.total, "credit")} of ${usdText(d.fromUsd)} or more ${d.total === 1 ? "makes" : "make"} ${usdText(d.usd)}; ${countText(d.from1m.count)} ${d.from1m.count === 1 ? "is" : "are"} of $1M or more.`,
      text: "The ten largest of the window. An address without a name is given as it is.",
      figure: (
        <div className="grid min-w-0 grid-cols-1 gap-7">
          <ChapterTable n={++n} caption="The ten largest credits" note={sources.cite("ledger", "ledger of the USDC system address", largest)} columns={creditColumns} rows={d.rows.slice(0, 10)} rowId={(row) => `${row.at}-${row.address}-${row.usd}`} />
          {glance.data && (
            <ReportFigure label={`Figure ${++drawn}`} caption={`Each credit of ${usdText(d.fromUsd)} or more, by time and amount`} note={`${d.rows.length < d.total ? `The ${countText(d.rows.length)} largest of ${countText(d.total)}. ` : ""}The amount is on a scale of powers of ten. ${sources.cite("ledger", "ledger of the USDC system address", largest)}`}>
              {keys(
                <>
                  <Key ink="blue">Other accounts</Key>
                  <Key ink="amber">Linked contract</Key>
                </>
              )}
              <CreditDots rows={d.rows} from={glance.data.window.from} to={glance.data.window.to} floorUsd={d.fromUsd} height={200} />
            </ReportFigure>
          )}
        </div>
      ),
    });
  }
  const days = history?.data ?? null;
  if (history?.readAt && days && days.days.length >= ENOUGH_DAYS) {
    const kept = flowsKept(days, history.readAt);
    const { from, step, slots } = slotsOf(days, "day");
    const cited = sources.cite("record", "hourly record of the ledger of the USDC system address", history, "Liquid Terminal");
    chapters.push({
      id: "days",
      subject: "Day by day",
      title: `Since ${dayText(from)}, ${usdText(Math.abs(kept.netUsd))} more USDC ${kept.netUsd >= 0 ? "entered HyperCore than left it" : "left HyperCore than entered it"} over the HyperEVM route.`,
      text: `More left than came in on ${countText(kept.outDays)} of the ${plural(kept.wholeDays, "whole day")} kept. The first and the last day are part of a day${kept.missingHours > 0 ? `, and ${plural(kept.missingHours, "hour")} between them ${kept.missingHours === 1 ? "was" : "were"} not read` : ""}. Nothing can be read before the record started.`,
      figure: (
        <div className="grid gap-7">
          <ReportFigure label={`Figure ${++drawn}`} caption="USDC in and out over the HyperEVM route, day by day" note={cited}>
            {keys(
              <>
                <Key ink="blue">In, to accounts</Key>
                <Key ink="amber">In, to the linked contract</Key>
                <Key ink="violet">Out</Key>
                <NetKey of="day" />
              </>
            )}
            <HourFlow rows={slots} from={from} step={step} height={220} label={FLOWS_BY_DAY_LABEL} stretch={dayWords(days)} />
          </ReportFigure>
          <ChapterTable n={++n} caption="The last seven days" note={cited} columns={FLOW_DAY_COLUMNS} rows={days.days.slice(-7).reverse()} rowId={(row) => row.day} />
        </div>
      ),
    });
  }
  const figures: HeadFigure[] = [];
  if (hours.data && hours.data.rows.length > 0) {
    figures.push({
      id: "hours",
      caption: "USDC in and out over the HyperEVM route, hour by hour",
      note: `One slot a UTC hour, in above zero, out under it. ${sources.cite("ledger", "ledger of the USDC system address", hours)}`,
      drawing: (
        <>
          <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] leading-4 text-text-secondary">
            <Key ink="blue">In, to accounts</Key>
            <Key ink="amber">In, to the linked contract</Key>
            <Key ink="violet">Out</Key>
            <NetKey />
          </div>
          <HourFlow rows={hours.data.rows} height={220} />
        </>
      ),
    });
  }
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
  return (
    <StableReport
      page={data.page}
      tab="Flows"
      chapters={chapters}
      sources={sources}
      deck="The USDC that crossed between HyperEVM and HyperCore over the last 24 full hours, in and out, hour by hour, and who was credited."
      method={["In is the USDC the system address credited to HyperCore accounts. Out is the USDC accounts sent to that address, the documented way to HyperEVM; what becomes of it there is not read. The legacy Arbitrum bridge and the moves between HyperCore accounts are in neither.", "Mints and burns over a whole day cannot be read: the public node serves recent blocks only."]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
