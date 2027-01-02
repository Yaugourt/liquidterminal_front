"use client";

import type { ValueHistory, VaultsOverview } from "@/services/vaults";
import { VaultName } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { countText, plural, returnText, shareText, signedUsdText, usdText, WINDOW_WORDS } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { valueFigure } from "../shared/figures";
import { historyRows, WINDOW_COLUMNS } from "../shared/history-rows";
import { moveColumns } from "../shared/MoveList";
import { ChapterTable, PAIR_COLUMNS, VaultsReport, vaultsSources, type VaultsChapter } from "../shared/report";
import { largestColumns, sizeColumns } from "./columns";
import { ReportFigure } from "../../perpetuals/shared/report-parts";
import { Key } from "../shared/ink";
import { setScope } from "./labels";
import { FlowDots, FlowKeys, flowTitle, RiskDots, RiskKeys, riskTitle } from "./dots";
import { flowOf, paidOff, riskOf } from "./results";
import { whyMoved, WhyTable } from "./why";

/** Height of the drawings of the Report, and the rows of its list of vaults that gained more than they fell. */
const REPORT_DOTS = 340;
const REPORT_BEST = 10;

/** The sentence of HLP over seven days: four figures, each by its name. */
function hlpTitle(history: ValueHistory): string {
  const week = history.windows.week;
  if (!week) return `HLP is worth ${usdText(history.valueUsd)}.`;
  const parts = [`its gain was ${signedUsdText(week.gainUsd)}`];
  if (week.netFlowUsd !== null) parts.unshift(`its net flow was ${signedUsdText(week.netFlowUsd)}`);
  if (week.return !== null) parts.push(`its return ${returnText(week.return)} without deposits`);
  return `The value of HLP changed by ${signedUsdText(week.changeUsd)} over 7 days: ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]}.`;
}

export function OverviewReport({ data, onRetry }: { data: VaultsOverview; onRetry: () => void }) {
  const sources = vaultsSources();
  const chapters: VaultsChapter[] = [];
  const { glance, hlp, sizes, flows, gains, results, largest } = data;
  let table = 0;

  const figures: HeadFigure[] = [];
  if (glance.data) {
    const d = glance.data;
    figures.push({
      id: "split",
      caption: `Where the ${usdText(d.totalUsd)} of vaults sits`,
      note: `HLP counted once, its ${plural(d.hlp.innerVaults, "inner vault")} included. Closed vaults are not counted. ${sources.cite("glance", "public list of vaults", glance)}`,
      drawing: (
        <BarRows
          max={d.totalUsd}
          rows={[
            { id: "hlp", label: "HLP", parts: [{ value: d.hlp.usd, ink: "blue" }], value: usdText(d.hlp.usd), more: shareText(d.hlp.share) },
            { id: "user", label: "Open user vaults", parts: [{ value: d.userVaults.usd, ink: "indigo" }], value: usdText(d.userVaults.usd), more: d.totalUsd > 0 ? shareText(d.userVaults.usd / d.totalUsd) : "" },
          ]}
        />
      ),
    });
  }
  if (hlp.data) figures.push(...valueFigure("HLP", hlp.data, sources.cite("hlp", "series and ledger of HLP", hlp), 240));
  // The drawings of the chapters are numbered after the ones at the head of the Report.
  let drawing = figures.length;

  if (glance.data) {
    const d = glance.data;
    chapters.push({
      id: "glance",
      subject: "Vaults at a glance",
      title: `${usdText(d.totalUsd)} sits in vaults on Hyperliquid, ${shareText(d.hlp.share)} of it in HLP.`,
      text: `HLP contains its ${plural(d.hlp.innerVaults, "inner vault")}: it is counted once and they are never added to it. Closed vaults are not counted.`,
      figure: (
        <ChapterTable
          n={++table}
          caption="The terms of the total"
          note={sources.cite("glance", "public list of vaults", glance)}
          columns={PAIR_COLUMNS}
          rows={[
            { label: "HLP", value: usdText(d.hlp.usd) },
            { label: `Open user vaults (${countText(d.userVaults.open)})`, value: usdText(d.userVaults.usd) },
            { label: "Total", value: usdText(d.totalUsd) },
            { label: "Ten largest user vaults", value: usdText(d.topTen.usd) },
            { label: "Their share of open user vaults", value: shareText(d.topTen.shareOfUserVaults) },
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  if (hlp.data) {
    chapters.push({
      id: "hlp",
      subject: "HLP value",
      title: hlpTitle(hlp.data),
      text: "Value change, net flow, gain and return are four figures of their own. The value of HLP moves with its deposits and withdrawals, which are not a performance.",
      figure: <ChapterTable n={++table} caption="HLP over four windows" note={`Net flow from the ledger of HLP, event by event. Return time weighted over the points of Hyperliquid, not annualised. ${sources.cite("hlp", "series and ledger of HLP", hlp)}`} columns={WINDOW_COLUMNS} rows={historyRows(hlp.data)} rowId={(row) => row.window} />,
    });
  }
  if (sizes.data && sizes.data.classes.length > 0) {
    const { classes } = sizes.data;
    // By its key, not by its place: a list without the class of $1M or more has no sentence about it.
    const top = classes.find((row) => row.key === "1m");
    const small = classes.filter((row) => row.key === "under1k" || row.key === "empty").reduce((sum, row) => sum + row.vaults, 0);
    chapters.push({
      id: "sizes",
      subject: "Vault size",
      title: top ? `${plural(top.vaults, "open user vault")} worth $1M or more ${top.vaults === 1 ? "holds" : "hold"} ${shareText(top.share)} of the value; ${countText(small)} are worth under $1K.` : `${plural(sizes.data.open, "open user vault")}, by value.`,
      text: "Each open user vault is in one class by its value. HLP and its inner vaults are not user vaults and are not in these classes.",
      figure: <ChapterTable n={++table} caption="Open user vaults by value" note={sources.cite("glance", "public list of vaults", sizes)} columns={sizeColumns({ max: 0, report: true })} rows={classes} rowId={(row) => row.key} />,
    });
  }
  if (flows.data) {
    const { set, windows } = flows.data;
    const week = windows.week;
    chapters.push({
      id: "flows",
      subject: "Net flow",
      title: `Over 7 days the ${plural(set.read, "user vault")} read had a net flow of ${signedUsdText(week.netUsd)}: ${countText(week.in.vaults)} with a net inflow, ${countText(week.out.vaults)} with a net outflow.`,
      text: `${setScope(set)}.`,
      figure: (
        <div className="flex flex-col gap-6">
          <ChapterTable
            n={++table}
            caption="Net flow of the vaults read, three windows"
            note={`Net flow of a user vault: change of value minus gain. ${sources.cite("read", "user vaults read one by one", flows)}`}
            columns={[
              { id: "window", header: "Window", width: "minmax(0,1fr)", cell: (row) => row.label },
              { id: "net", header: "Net flow", width: "auto", numeric: true, phone: true, cell: (row) => signedUsdText(row.now.netUsd) },
              { id: "in", header: "Net inflows", width: "auto", numeric: true, cell: (row) => signedUsdText(row.now.in.usd) },
              { id: "inN", header: "Vaults in", width: "auto", numeric: true, cell: (row) => countText(row.now.in.vaults) },
              { id: "out", header: "Net outflows", width: "auto", numeric: true, cell: (row) => signedUsdText(row.now.out.usd) },
              { id: "outN", header: "Vaults out", width: "auto", numeric: true, cell: (row) => countText(row.now.out.vaults) },
            ]}
            rows={(["day", "week", "month"] as const).map((key) => ({ label: WINDOW_WORDS[key], now: windows[key] }))}
            rowId={(row) => row.label}
          />
          {week.largestIn.length > 0 && <FoldTable caption="Largest net inflows, 7 days" columns={moveColumns({ head: "Largest net inflows, 7 days", max: 0, ink: "blue", withReturn: false, bars: false })} rows={week.largestIn} rowId={(row) => row.address} rowHeight={30} />}
          {week.largestOut.length > 0 && <FoldTable caption="Largest net outflows, 7 days" columns={moveColumns({ head: "Largest net outflows, 7 days", max: 0, ink: "blue", withReturn: false, bars: false })} rows={week.largestOut} rowId={(row) => row.address} rowHeight={30} />}
        </div>
      ),
    });
  }
  if (gains.data) {
    const { set, windows } = gains.data;
    const month = windows.month;
    chapters.push({
      id: "gains",
      subject: "Gain and loss",
      title: `Over 30 days ${countText(month.gained.vaults)} of the ${plural(set.read, "vault")} read gained ${usdText(month.gained.usd)} and ${countText(month.lost.vaults)} lost ${usdText(Math.abs(month.lost.usd))}, deposits left out.`,
      text: "Past gain in dollars. It says what happened, not what a depositor earned and not what a vault will do.",
      figure: (
        <div className="flex flex-col gap-6">
          <ChapterTable
            n={++table}
            caption="Gain and loss of the vaults read, three windows"
            note={`The return is time weighted: when its sign differs from the gain, none is shown. ${sources.cite("read", "user vaults read one by one", gains)}`}
            columns={[
              { id: "window", header: "Window", width: "minmax(0,1fr)", cell: (row) => row.label },
              { id: "net", header: "Net gain", width: "auto", numeric: true, phone: true, cell: (row) => signedUsdText(row.now.netUsd) },
              { id: "up", header: "Gained", width: "auto", numeric: true, cell: (row) => signedUsdText(row.now.gained.usd) },
              { id: "upN", header: "Vaults up", width: "auto", numeric: true, cell: (row) => countText(row.now.gained.vaults) },
              { id: "down", header: "Lost", width: "auto", numeric: true, cell: (row) => signedUsdText(row.now.lost.usd) },
              { id: "downN", header: "Vaults down", width: "auto", numeric: true, cell: (row) => countText(row.now.lost.vaults) },
            ]}
            rows={(["day", "week", "month"] as const).map((key) => ({ label: WINDOW_WORDS[key], now: windows[key] }))}
            rowId={(row) => row.label}
          />
          {month.largestGains.length > 0 && <FoldTable caption="Largest gains, 30 days" columns={moveColumns({ head: "Largest gains, 30 days", max: 0, ink: "blue", withReturn: true, bars: false })} rows={month.largestGains} rowId={(row) => row.address} rowHeight={30} />}
          {month.largestLosses.length > 0 && <FoldTable caption="Largest losses, 30 days" columns={moveColumns({ head: "Largest losses, 30 days", max: 0, ink: "blue", withReturn: true, bars: false })} rows={month.largestLosses} rowId={(row) => row.address} rowHeight={30} />}
        </div>
      ),
    });
  }
  const risk = results.data ? riskOf(results.data) : null;
  if (risk && results.data) {
    const best = risk.rows.filter(paidOff).sort((a, b) => b.return - a.return).slice(0, REPORT_BEST);
    chapters.push({
      id: "risk",
      subject: "Which vaults paid for their risk?",
      title: riskTitle(risk),
      text: `The deepest fall is the largest drop of the compounded return from an earlier high; its median is ${returnText(risk.medianFall, true)}. ${plural(risk.hard, "vault")} fell 20% or more, and ${countText(risk.hardAndUp)} of them still ended higher. The real falls can be deeper: ${results.data.hoursBetweenPoints === null ? "" : `the series have one point about every ${countText(Math.round(results.data.hoursBetweenPoints))} hours, and `}what happens between two points is not seen. A vault that fell under $100K is not among them.`,
      figure: (
        <div className="flex flex-col gap-6">
          <ReportFigure
            label={`Figure ${++drawing}`}
            caption="Return against the deepest fall, 30 days"
            note={
              <>
                <span className="flex flex-wrap gap-x-4">
                  <RiskKeys risk={risk} hours={results.data.hoursBetweenPoints} />
                </span>
                {sources.cite("read", "user vaults read one by one", results)}
              </>
            }
          >
            <RiskDots risk={risk} height={REPORT_DOTS} />
          </ReportFigure>
          {best.length > 0 && (
            <ChapterTable
              n={++table}
              caption={`The ${plural(best.length, "highest return")} among the vaults that gained more than they fell`}
              note="Past results of 30 days: not a ranking of quality and not a recommendation."
              columns={[
                { id: "vault", header: "Vault", width: "minmax(0,1fr)", cell: (row) => <VaultName address={row.address} name={row.name} /> },
                { id: "return", header: "Return", width: "auto", numeric: true, phone: true, cell: (row) => returnText(row.return, true) },
                { id: "fall", header: "Deepest fall", width: "auto", numeric: true, phone: true, cell: (row) => returnText(row.deepestFall, true) },
                { id: "value", header: "Value", width: "auto", numeric: true, cell: (row) => usdText(row.valueUsd) },
              ]}
              rows={best}
              rowId={(row) => row.address}
            />
          )}
        </div>
      ),
    });
  }
  const flow = results.data ? flowOf(results.data) : null;
  const why = largest.data ? whyMoved(largest.data.rows) : null;
  if (flow || why) {
    const caption = "Gain and net flow of the largest user vaults, 30 days";
    const ten = why && (
      <ReportFigure
        label={`Table ${++table}`}
        caption={caption}
        note={
          <>
            <span className="flex flex-wrap gap-x-4">
              <Key ink="blue">Gain</Key>
              <Key ink="amber">Net flow</Key>
            </span>
            {`Left of the line is negative. Net flow counts the deposits of the leader too. ${sources.cite("read", "user vaults read one by one", largest)}`}
          </>
        }
      >
        <WhyTable why={why} caption={caption} />
      </ReportFigure>
    );
    const lead = flow
      ? flowTitle(flow)
      : why && `Over 30 days ${countText(why.lostAndFilled)} of the ${countText(why.rows.length)} largest vaults read lost money while deposits came in, and ${countText(why.gainedAndLeft)} gained while money left.`;
    chapters.push({
      id: "why",
      subject: "Do deposits follow results?",
      title: lead ?? "",
      text: `${why ? `The ${countText(why.rows.length)} largest made ${signedUsdText(why.gainUsd)} together and had a net flow of ${signedUsdText(why.flowUsd)}. ` : ""}A vault can grow on deposits alone, so its value says nothing of its results.`,
      figure: (
        <div className="flex flex-col gap-6">
          {flow && (
            <ReportFigure
              label={`Figure ${++drawing}`}
              caption="Net flow against the return, 30 days"
              note={
                <>
                  <span className="flex flex-wrap gap-x-4">
                    <FlowKeys flow={flow} />
                  </span>
                  {sources.cite("read", "user vaults read one by one", results)}
                </>
              }
            >
              <FlowDots flow={flow} height={REPORT_DOTS} />
            </ReportFigure>
          )}
          {ten}
        </div>
      ),
    });
  }
  if (largest.data && largest.data.rows.length > 0) {
    const rows = largest.data.rows;
    const columns = largestColumns(largest.readAt ?? 0);
    const pick = (ids: readonly string[]) => columns.filter((column) => ids.includes(column.id)).map((column) => (column.id === "vault" ? { ...column, width: "minmax(0,1fr)" } : column));
    chapters.push({
      id: "largest",
      subject: "Largest user vaults",
      title: `The largest open user vault is worth ${usdText(rows[0].valueUsd)}; the ${countText(rows.length)} largest hold ${usdText(rows.reduce((sum, row) => sum + row.valueUsd, 0))}.`,
      text: "Names are the ones the leaders gave their vaults, shown as plain text: not a recommendation.",
      figure: (
        <div className="flex flex-col gap-6">
          <ChapterTable n={++table} caption="The largest open user vaults, 30 days" note={sources.cite("read", "user vaults read one by one", largest)} columns={pick(["vault", "value", "return", "gain", "flow"])} rows={rows} rowId={(row) => row.address} />
          <FoldTable caption="Age and leader of the same vaults" columns={pick(["vault", "age", "leaderShare", "leader"])} rows={rows} rowId={(row) => row.address} rowHeight={30} />
        </div>
      ),
    });
  }
  return (
    <VaultsReport
      page={data.page}
      tab="Overview"
      chapters={chapters}
      sources={sources}
      deck="How much money is in vaults, how much of it is HLP, whether deposits come in or go out, and what the largest vaults gained apart from deposits."
      method={[
        "HLP is a parent vault that contains its inner vaults: it is counted once. The value of a vault includes its deposits and withdrawals and is never shown as a performance. The net flow of HLP is read event by event in its ledger; the net flow of a user vault is the change of value of the window minus its gain. The return is time weighted over the points of Hyperliquid, deposits left out, for a named window, never annualised.",
        "The points of a series are not evenly spaced: an event between two points is invisible. A vault is identified by its address; its name is the one its leader gave. Not shown: the number of depositors, the total value of vaults over time, the flows of the vaults not read, and any yearly rate.",
      ]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}

