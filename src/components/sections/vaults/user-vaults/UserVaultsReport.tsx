"use client";

import type { VaultsUserVaults } from "@/services/vaults";
import { setScope } from "../overview/labels";
import { countText, daysText, plural, shareText, signedUsdText, usdText } from "../shared/format";
import { ChapterTable, PAIR_COLUMNS, VaultsReport, vaultsSources, type VaultsChapter } from "../shared/report";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { cohortTotals, openedIn, quarterText, shareOf } from "./cohorts";
import { floorText, isRunning } from "./CohortsPanel";
import { floorAt, gainScope, orMore } from "./gains";
import { AGE_LABEL } from "./labels";
import { ageColumns, gainColumns, leaderColumns, leaderShareColumns } from "./columns";

export function UserVaultsReport({ data, onRetry }: { data: VaultsUserVaults; onRetry: () => void }) {
  const sources = vaultsSources();
  const chapters: VaultsChapter[] = [];
  const { glance, read, ages, cohorts, leaderShares, gains, leaders } = data;
  let table = 0;

  if (glance.data) {
    const d = glance.data;
    chapters.push({
      id: "glance",
      subject: "User vaults at a glance",
      title: `Ten vaults hold ${shareText(d.topTen.share)} of the ${usdText(d.usd)} in open user vaults.`,
      text: `${plural(d.open, "user vault")} are open; ${countText(d.worth10k.vaults)} are worth $10K or more. HLP and its inner vaults are not user vaults and are not counted.`,
      figure: (
        <ChapterTable
          n={++table}
          caption="How much of the value sits in how few vaults"
          note={sources.cite("list", "public list of vaults", glance)}
          columns={[
            { id: "vaults", header: "Vaults", width: "minmax(0,1fr)", cell: (row) => row.label },
            { id: "usd", header: "Value", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
            { id: "share", header: "Share", width: "auto", numeric: true, phone: true, cell: (row) => shareText(row.share) },
          ]}
          rows={[
            { label: "Top 10", ...d.topTen },
            { label: "Top 50", ...d.topFifty },
            { label: "Top 100", ...d.topHundred },
            { label: `Worth $10K or more (${countText(d.worth10k.vaults)})`, usd: d.worth10k.usd, share: d.worth10k.share },
            { label: `All open (${countText(d.open)})`, usd: d.usd, share: d.usd > 0 ? 1 : null },
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  if (ages.data) {
    const old = ages.data.classes.find((row) => row.key === "over2y");
    const median = daysText(glance.data?.medianAgeDays);
    chapters.push({
      id: "ages",
      subject: "Vault age",
      title: `${median ? `The median open vault is ${median} old; ` : ""}${countText(ages.data.underOneYear.vaults)} were created in the last year${old ? ` and ${countText(old.vaults)} are two years old or more` : ""}.`,
      text: "Age is counted from the creation of the vault to the reading of the list.",
      figure: <ChapterTable n={++table} caption="Open user vaults by age" note={sources.cite("list", "public list of vaults", ages)} columns={ageColumns({ max: 0, report: true })} rows={ages.data.classes} rowId={(row) => row.key} />,
    });
  }
  const opened = cohorts.data ? cohortTotals(cohorts.data.quarters) : null;
  if (cohorts.data && opened && opened.opened > 0) {
    const { quarters } = cohorts.data;
    const floor = floorText(cohorts.data.floorUsd);
    const running = isRunning(cohorts.data, cohorts.readAt);
    chapters.push({
      id: "cohorts",
      subject: "What became of the vaults",
      title: `Of the ${countText(opened.opened)} user vaults opened since ${quarterText(quarters[0].from)}, ${shareText(shareOf(opened.closed, opened.opened))} are closed and ${shareText(shareOf(opened.openLarge, opened.opened))} are open with ${floor} or more.`,
      text: `The other ${countText(opened.openSmall)} are open with less than ${floor} in them. Recent quarters had less time to close, and the list gives no closing date: it does not say how long a vault lived.${running ? ` ${quarterText(quarters[quarters.length - 1].from)} is still running.` : ""}`,
      figure: (
        <ChapterTable
          n={++table}
          caption="User vaults by the quarter they were opened in"
          note={`State and value at the reading. ${sources.cite("list", "public list of vaults", cohorts)}`}
          columns={[
            { id: "quarter", header: "Opened in", width: "minmax(0,1fr)", cell: (row) => quarterText(row.from) },
            { id: "opened", header: "Vaults", width: "auto", numeric: true, phone: true, cell: (row) => countText(openedIn(row)) },
            { id: "closed", header: "Closed", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.closed) },
            { id: "small", header: `Under ${floor}`, width: "auto", numeric: true, cell: (row) => countText(row.openSmall) },
            { id: "large", header: `${floor} or more`, width: "auto", numeric: true, cell: (row) => countText(row.openLarge) },
          ]}
          rows={quarters}
          rowId={(row) => String(row.from)}
        />
      ),
    });
  }
  if (read.data) {
    const { set, windows, depositsOff } = read.data;
    const { flow, gain } = windows.month;
    chapters.push({
      id: "read",
      subject: "The largest vaults",
      title: `Over 30 days ${countText(gain.gained.vaults)} of the ${plural(set.read, "vault")} read gained and ${countText(gain.lost.vaults)} lost, deposits left out; their net flow was ${signedUsdText(flow.netUsd)}.`,
      text: `${setScope(set)}.`,
      figure: (
        <ChapterTable
          n={++table}
          caption="The vaults read one by one, 30 days"
          note={sources.cite("read", "user vaults read one by one", read)}
          columns={PAIR_COLUMNS}
          rows={[
            { label: "Value they hold", value: usdText(set.usd) },
            { label: `Net inflows (${countText(flow.in.vaults)})`, value: signedUsdText(flow.in.usd) },
            { label: `Net outflows (${countText(flow.out.vaults)})`, value: signedUsdText(flow.out.usd) },
            { label: `Gains (${countText(gain.gained.vaults)})`, value: signedUsdText(gain.gained.usd) },
            { label: `Losses (${countText(gain.lost.vaults)})`, value: signedUsdText(gain.lost.usd) },
            { label: "Net gain", value: signedUsdText(gain.netUsd) },
            { label: `Value of those with deposits off (${countText(depositsOff.vaults)})`, value: usdText(depositsOff.usd) },
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  if (leaderShares.data) {
    const d = leaderShares.data;
    chapters.push({
      id: "leader-share",
      subject: "Leader share",
      title: `In ${countText(d.overHalf.vaults)} of the ${plural(d.read, "vault")} read the leader holds more than half; in ${countText(d.atMinimum.vaults)} the leader holds the 5% minimum or close to it.`,
      text: "A leader must keep at least 5% of the vault; close to it is 5.5% or less. A vault is described by the figure only.",
      figure: <ChapterTable n={++table} caption="The vaults read, by the share the leader holds" note={sources.cite("read", "user vaults read one by one", leaderShares)} columns={leaderShareColumns({ max: 0, report: true })} rows={d.classes} rowId={(row) => row.key} />,
    });
  }
  const every = floorAt(gains.data);
  if (gains.data && every) {
    const large = floorAt(gains.data, 10_000);
    const [scope] = gainScope(gains.data, every, opened?.closed ?? null);
    chapters.push({
      id: "gains",
      subject: "Gain since creation",
      title: `Since creation, ${countText(every.gained.vaults)} of the ${plural(every.vaults, "open user vault")} gained ${usdText(every.gained.usd)} and ${countText(every.lost.vaults)} lost ${usdText(Math.abs(every.lost.usd))}.`,
      text: `${scope}. ${large && large.floorUsd > every.floorUsd ? `Of the ${countText(large.vaults)} worth ${orMore(large.floorUsd)} now, ${countText(large.gained.vaults)} gained and ${countText(large.lost.vaults)} lost; the ${countText(every.lost.vaults - large.lost.vaults)} others that lost are worth less. ` : ""}Past gain in dollars, deposits left out. It says what happened, not what a depositor earned and not what a vault will do.`,
      figure: <ChapterTable n={++table} caption="Open user vaults by gain since creation" note={sources.cite("list", "public list of vaults", gains)} columns={gainColumns({ max: 0, report: true })} rows={every.classes.filter((row) => row.key !== "none" || row.vaults > 0)} rowId={(row) => row.key} />,
    });
  }
  if (leaders.data && leaders.data.rows.length > 0) {
    const d = leaders.data;
    chapters.push({
      id: "leaders",
      subject: "Leaders with several vaults",
      title: `${plural(d.several.leaders, "leader address", "leader addresses")} ${d.several.leaders === 1 ? "leads" : "lead"} two open vaults or more worth ${usdText(d.floorUsd).replace(".0", "")} or more together; the largest number is ${countText(d.mostVaults)}.`,
      text: "Counted by leader address, not by person.",
      figure: <ChapterTable n={++table} caption="The leader addresses with the largest value across several vaults" note={sources.cite("list", "public list of vaults", leaders)} columns={leaderColumns({})} rows={d.rows} rowId={(row) => row.leader} />,
    });
  }
  const figures: HeadFigure[] = [];
  if (ages.data) {
    figures.push({
      id: "ages",
      caption: "Where the value of open user vaults sits, by age",
      note: `${glance.data ? `Open user vaults, ${countText(glance.data.open)} in all. ` : ""}${sources.cite("list", "public list of vaults", ages)}`,
      drawing: <BarRows heads={{ label: "Age of a vault", value: "Total value", more: "Vaults" }} rows={ages.data.classes.map((row) => ({ id: row.key, label: AGE_LABEL[row.key], parts: [{ value: row.usd, ink: "blue" }], value: usdText(row.usd), more: countText(row.vaults) }))} />,
    });
  }
  if (glance.data) {
    const d = glance.data;
    const top = (id: string, label: string, part: typeof d.topTen) => ({ id, label, parts: [{ value: part.usd, ink: "indigo" as const }], value: usdText(part.usd), more: shareText(part.share) });
    figures.push({
      id: "top",
      caption: `What the largest vaults hold of the ${usdText(d.usd)}`,
      note: `The full width is the value of all open user vaults. ${sources.cite("list", "public list of vaults", glance)}`,
      drawing: <BarRows max={d.usd} heads={{ label: "Vaults", value: "Value", more: "Share" }} rows={[top("10", "10 largest", d.topTen), top("50", "50 largest", d.topFifty), top("100", "100 largest", d.topHundred)]} />,
    });
  }
  return (
    <VaultsReport
      page={data.page}
      tab="User vaults"
      chapters={chapters}
      sources={sources}
      deck="Which user vaults exist, how big and how old they are, what they gained apart from deposits, whether money comes in or leaves, and how much of each is its leader's own."
      method={[
        "The list of all vaults gives the value, the age and the gain of every open vault. The return, the net flow and the leader share are read one vault at a time, for the open vaults worth $100K or more. The value of a vault includes its deposits and withdrawals and is never shown as a performance. The net flow of a window is the change of value minus the gain; the return is time weighted over the points of Hyperliquid, deposits left out, for a named window.",
        "HLP and its inner vaults are not user vaults. Closed vaults are counted by opening quarter only, in no other figure. The full list, with its search and its filters, is on the Screen view. Not shown: the number of depositors, the return and the net flow of the vaults not read, and any yearly rate.",
      ]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
