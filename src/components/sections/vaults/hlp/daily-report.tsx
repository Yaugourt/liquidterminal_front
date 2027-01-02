import { SOURCES } from "@/components/socle/sources";
import type { HlpDaily } from "@/services/vaults/hlp-daily";
import { countText, dayText, plural, returnText, signedUsdText, usdText } from "../shared/format";
import type { FoldColumn } from "../shared/FoldTable";
import { daySpanText, storedText } from "./daily";
import { ChapterTable, type VaultsChapter, type vaultsSources } from "../shared/report";

interface GroupRow {
  label: string;
  days: number;
  up: number;
  medianUsd: number;
}
const GROUP_COLUMNS: readonly FoldColumn<GroupRow>[] = [
  { id: "group", header: "Days", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "count", header: "Number", width: "72px", numeric: true, cell: (row) => countText(row.days) },
  { id: "up", header: "HLP gained", width: "88px", numeric: true, phone: true, cell: (row) => countText(row.up) },
  { id: "median", header: "Median day", width: "96px", numeric: true, phone: true, cell: (row) => signedUsdText(row.medianUsd) },
];

interface ChangeRow {
  label: string;
  from: string;
  to: string;
  change: string;
}
const CHANGE_COLUMNS: readonly FoldColumn<ChangeRow>[] = [
  { id: "measure", header: "Measure", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "from", header: "First", width: "88px", numeric: true, cell: (row) => row.from },
  { id: "to", header: "Last", width: "88px", numeric: true, phone: true, cell: (row) => row.to },
  { id: "change", header: "Change", width: "80px", numeric: true, phone: true, cell: (row) => row.change },
];

/** The chapters of the two daily panels. A block with no figure, collected or not, has none: a Report prints what was read. */
export function dailyChapters(daily: HlpDaily | null, sources: ReturnType<typeof vaultsSources>, nextTable: () => number): VaultsChapter[] {
  const chapters: VaultsChapter[] = [];
  const provider = SOURCES.hypedexer.label;
  const compare = daily?.results.data?.compare;
  if (daily && compare) {
    const span = daySpanText(daily.results.data!.days.filter((row) => row.liquidatedUsd !== null));
    chapters.push({
      id: "liquidation-days",
      subject: "HLP on liquidation days",
      title: `HLP gained on ${countText(compare.heavy.up)} of the ${plural(compare.heavy.days, "day")} with most liquidations, and on ${countText(compare.others.up)} of the ${countText(compare.others.days)} others.`,
      text: `A day counts among those with most liquidations from ${usdText(compare.heavy.fromUsd)} liquidated: the top quarter. The result is that of HLP itself, inner vaults included, without the deposits and withdrawals. ${span ? `${span}, and both figures cover the same ones. ` : ""}${storedText(daily.results.data!)}. Two things on the same day are not a cause.`,
      figure: (
        <ChapterTable
          n={nextTable()}
          caption="HLP's daily result, by liquidated value"
          note={sources.cite("daily-results", `daily series of HLP, against the liquidations recorded by ${SOURCES.liquidterminal.label}`, daily.results)}
          columns={GROUP_COLUMNS}
          rows={[
            { label: "Most liquidations", ...compare.heavy },
            { label: "The others", ...compare.others },
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  const change = daily?.followers.data?.change;
  if (daily && change && change.followers[0] > 0 && change.valueUsd[0] > 0) {
    const [people, worth] = [returnText(change.followers[1] / change.followers[0] - 1), returnText(change.valueUsd[1] / change.valueUsd[0] - 1)];
    chapters.push({
      id: "followers",
      subject: "HLP followers and value",
      title: `Between ${dayText(change.from)} and ${dayText(change.to)} the followers of HLP changed by ${people} and its value by ${worth}.`,
      text: "The two figures do not say who left: the value also moves with the result of HLP, a follower can take out a part only, and the data source does not say who it counts.",
      figure: (
        <ChapterTable
          n={nextTable()}
          caption="Followers and value of HLP"
          note={sources.cite("daily-followers", `value of HLP, against the followers counted by ${provider}`, daily.followers)}
          columns={CHANGE_COLUMNS}
          rows={[
            { label: "Followers", from: countText(change.followers[0]), to: countText(change.followers[1]), change: people },
            { label: "Value", from: usdText(change.valueUsd[0]), to: usdText(change.valueUsd[1]), change: worth },
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  return chapters;
}
