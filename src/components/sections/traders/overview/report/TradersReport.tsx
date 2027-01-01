"use client";

import type { DataTableColumn } from "@/components/socle/DataTable";
import {
  ReportChapter,
  ReportSheet,
  type ReportFinding,
} from "@/components/socle/ReportSheet";
import { SplitBar } from "@/components/socle/SplitBar";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type {
  Block,
  ConcentrationRow,
  TradersDays,
  TradersOverview,
  WinnersWindow,
} from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import {
  ReportFigure,
  ReportTable,
} from "../../../perpetuals/shared/report-parts";
import {
  BAR_FLOOR,
  countText,
  missingText,
  oldText,
  pctText,
  shortCountText,
  signedUsdText,
  stampText,
  reasonText,
  usdText,
  WINDOW_TEXT,
} from "../../shared/labels";
import { neverTradedOf, neverTradedText } from "../../shared/sizes";
import { reportDays, samplesUnread, type ReportDay } from "../model";

const tone = (value: number) =>
  value > 0 ? "text-up" : value < 0 ? "text-down" : undefined;

interface CountRow {
  id: string;
  label: string;
  count: number;
}

const COUNT_COLUMNS: DataTableColumn<CountRow>[] = [
  {
    id: "window",
    header: "Window",
    width: "minmax(96px,1fr)",
    cell: (row) => row.label,
  },
  {
    id: "count",
    header: "Addresses that traded",
    width: "minmax(96px,1fr)",
    numeric: true,
    cell: (row) => countText(row.count),
  },
];

const winnerColumns = (phone: boolean): DataTableColumn<WinnersWindow>[] => [
  {
    id: "window",
    header: "Window",
    width: "minmax(48px,0.8fr)",
    cell: (row) => WINDOW_TEXT[row.window],
  },
  ...(phone
    ? []
    : [
        {
          id: "split",
          header: "In gain, in loss, at zero, drawn",
          headerHidden: true,
          width: "minmax(32px,1fr)",
          cell: (row: WinnersWindow) => (
            <SplitBar
              className="w-full"
              parts={[
                { value: row.inGain, tone: "up" as const },
                { value: row.inLoss, tone: "down" as const },
                { value: row.atZero, tone: "muted" as const },
              ].filter(
                (part) =>
                  row.traded > 0 && part.value / row.traded >= BAR_FLOOR,
              )}
            />
          ),
        },
      ]),
  {
    id: "traded",
    header: "Traded",
    width: "52px",
    numeric: true,
    cell: (row) => countText(row.traded),
  },
  {
    id: "gain",
    header: "In gain",
    width: "52px",
    numeric: true,
    cell: (row) => countText(row.inGain),
  },
  ...(phone
    ? []
    : [
        {
          id: "loss",
          header: "In loss",
          width: "52px",
          numeric: true,
          cell: (row: WinnersWindow) => countText(row.inLoss),
        },
      ]),
  {
    id: "net",
    header: "Net",
    width: "80px",
    numeric: true,
    cell: (row) => (
      <span className={tone(row.net)}>{signedUsdText(row.net)}</span>
    ),
  },
];

const tooFew = (row: ConcentrationRow) => (
  <NoData
    reason={`Fewer than ${countText(row.top)} listed accounts traded this week`}
  />
);
const CONCENTRATION_COLUMNS: DataTableColumn<ConcentrationRow>[] = [
  {
    id: "top",
    header: "Largest",
    width: "minmax(80px,1fr)",
    cell: (row) => `Top ${countText(row.top)}`,
  },
  {
    id: "volume",
    header: "Of volume",
    width: "minmax(72px,1fr)",
    numeric: true,
    cell: (row) =>
      row.volumeShare === null ? tooFew(row) : pctText(row.volumeShare),
  },
  {
    id: "gains",
    header: "Of gains",
    width: "minmax(72px,1fr)",
    numeric: true,
    cell: (row) =>
      row.gainsShare === null ? tooFew(row) : pctText(row.gainsShare),
  },
];

const dash = (reason: string) => <NoData reason={reason} />;
/** The columns of the days, each dash saying why: a block that was not read is never said to be a day not stored. */
const dayColumns = (days: TradersDays | null): DataTableColumn<ReportDay>[] => [
  {
    id: "day",
    header: "Day (UTC)",
    width: "minmax(64px,1fr)",
    cell: (row) => formatUtcDay(row.day),
  },
  {
    id: "wallets",
    header: "Liquidated",
    width: "minmax(72px,1fr)",
    numeric: true,
    cell: (row) =>
      row.wallets === null
        ? dash(
            days?.liquidated.data
              ? "Not every hour of this day is stored"
              : reasonText(
                  days?.liquidated.reasons ?? [],
                  "The liquidations by day could not be read"
                )
          )
        : countText(row.wallets),
  },
  {
    id: "count",
    header: "Traded",
    width: "minmax(72px,1fr)",
    numeric: true,
    cell: (row) =>
      row.count === null
        ? dash(
            days?.active.data
              ? "No sample for this day"
              : reasonText(
                  days?.active.reasons ?? [],
                  "The daily counts could not be read"
                )
          )
        : countText(row.count),
  },
  {
    id: "each",
    header: "Fees each",
    width: "minmax(72px,1fr)",
    numeric: true,
    cell: (row) =>
      row.each === null
        ? dash(
            days?.fees.data && days.active.data
              ? "No sample for this day"
              : reasonText(
                  [
                    ...(days?.fees.reasons ?? []),
                    ...(days?.active.reasons ?? []),
                  ],
                  "The daily fees could not be read"
                )
          )
        : usdText(row.each),
  },
];

/**
 * The Report of the Traders Overview: the same figures written as sentences about populations (addresses that traded,
 * listed accounts, the cohort), never about a person. A chapter whose block was not read says so in one line.
 */
export function TradersReport({
  data,
  days,
  range,
}: {
  data: TradersOverview;
  /** The closed days; null when they were not read. */
  days: TradersDays | null;
  range: { from: number; to: number };
}) {
  const phone = useIsPhone();
  const g = data.glance.data;
  const week =
    data.winners.data?.windows.find((row) => row.window === "week") ?? null;
  const size = data.accountSize.data;
  const winners = data.winners.data;
  const conc = data.concentration.data;
  const top10 = conc?.rows.find((row) => row.top === 10) ?? null;
  const counts: CountRow[] = g
    ? [
        ...(g.traded24h
          ? [{ id: "24h", label: "24 hours", count: g.traded24h.count }]
          : []),
        ...(g.traded7d
          ? [{ id: "7d", label: "7 days", count: g.traded7d.count }]
          : []),
        ...(g.traded30d
          ? [{ id: "30d", label: "30 days", count: g.traded30d.count }]
          : []),
        ...(g.tradedAll
          ? [
              {
                id: "all",
                label: "Since the source starts",
                count: g.tradedAll.count,
              },
            ]
          : []),
      ]
    : [];
  const liq = data.liquidated.data;
  const positions = data.positions.data;
  const closed = reportDays(days);
  const never = size ? neverTradedOf(size.classes) : null;
  const short = liq && shortCountText(liq);
  const notRead = (what: string, block?: Block<unknown> | null) => (
    <p className="text-text-secondary">{missingText(what, block)}</p>
  );

  const findings: ReportFinding[] = [
    ...(g?.traded24h
      ? [
          {
            id: "traded",
            text: `${countText(g.traded24h.count)} addresses traded in the last 24 hours.`,
          },
        ]
      : []),
    ...(week && week.traded > 0
      ? [
          {
            id: "winners",
            text: `${pctText(week.inGain / week.traded)} of the listed accounts that traded in 7 days are in gain over the week.`,
          },
        ]
      : []),
    ...(top10?.volumeShare != null
      ? [
          {
            id: "concentration",
            text: `The 10 listed accounts with the most volume made ${pctText(top10.volumeShare)} of the week's listed volume.`,
          },
        ]
      : []),
    ...(liq
      ? [
          {
            id: "liquidated",
            text: `${short ? "At least " : ""}${countText(liq.wallets)} wallets were liquidated in ${liq.hours} hours.`,
          },
        ]
      : []),
  ];

  return (
    <ReportSheet
      kicker="Traders"
      title="Who trades on Hyperliquid, counted three ways"
      deck="Addresses that traded, accounts Hyperliquid lists, and the cohort of top traders: three populations, never added together."
      readAt={new Date(range.from)}
      findings={findings}
      sources={[
        {
          n: 1,
          label:
            "Hyperliquid, public ranking file (listed accounts, names set by holders)",
        },
        {
          n: 2,
          label:
            "The data source, 24 hour count and rankings of addresses that traded",
        },
        {
          n: 3,
          label:
            "Liquid Terminal API, liquidation table and positioning cohort",
        },
      ]}
    >
      <ReportChapter
        id="traded"
        n={1}
        subject="Addresses that traded"
        title="How many addresses traded"
        figure={
          counts.length > 1 && (
            <ReportFigure
              label="Table 1"
              caption="Addresses with at least one fill, by window"
              note="Each window counts addresses on its own; the longer ones contain the shorter ones."
            >
              <ReportTable
                caption="Addresses that traded, by window"
                columns={COUNT_COLUMNS}
                rows={counts}
                rowId={(row) => row.id}
              />
            </ReportFigure>
          )
        }
      >
        {g ? (
          <p>
            {g.traded24h ? (
              `${countText(g.traded24h.count)} addresses had at least one fill in the last 24 hours (read ${stampText(g.traded24h.readAt)}).`
            ) : (
              <NoData reason="The 24 hour count was not read" />
            )}
            {counts.length > 1 ? " The longer windows are in Table 1." : ""}
            {oldText(data.glance)}
          </p>
        ) : (
          notRead("The counts of addresses", data.glance)
        )}
      </ReportChapter>
      <ReportChapter
        id="winners"
        n={2}
        subject="Listed accounts"
        title="Results of the listed accounts that traded"
        figure={
          winners &&
          winners.windows.length > 1 && (
            <ReportFigure
              label="Table 2"
              caption="Listed accounts that traded, by result"
              note="Listed accounts only, never all traders. An account with no volume in the window is not counted."
            >
              <ReportTable
                caption="Listed accounts that traded, by result, in each window"
                columns={winnerColumns(phone)}
                rows={winners.windows}
                rowId={(row) => row.window}
              />
            </ReportFigure>
          )
        }
      >
        {week && size ? (
          <p>{`Hyperliquid's ranking file lists ${countText(size.listed)} accounts worth ${usdText(size.valueListed)} now.${never ? ` ${neverTradedText(never, size.valueListed)}.` : ""} Over 7 days ${countText(week.traded)} of them traded: ${countText(week.inGain)} are in gain and ${countText(week.inLoss)} in loss, for a net of ${signedUsdText(week.net)}.${oldText(data.winners)}`}</p>
        ) : (
          notRead("The ranking file", data.winners)
        )}
      </ReportChapter>
      <ReportChapter
        id="concentration"
        n={3}
        subject="Listed accounts"
        title="How concentrated the week is"
        figure={
          conc && (
            <ReportFigure
              label="Table 3"
              caption="Share of the week held by the largest listed accounts"
              note="Each measure ranks the accounts on its own. Of the listed accounts that traded, not of the market."
            >
              <ReportTable
                caption="Share of the week's volume and gains held by the largest listed accounts"
                columns={CONCENTRATION_COLUMNS}
                rows={conc.rows}
                rowId={(row) => String(row.top)}
              />
            </ReportFigure>
          )
        }
      >
        {top10 && top10.volumeShare !== null && top10.gainsShare !== null ? (
          <p>{`Among the listed accounts that traded this week, the 10 largest by volume hold ${pctText(top10.volumeShare)} of the volume, and the 10 largest by gains hold ${pctText(top10.gainsShare)} of the gains.${oldText(data.concentration)}`}</p>
        ) : (
          notRead("The concentration", data.concentration)
        )}
      </ReportChapter>
      <ReportChapter
        id="liquidated"
        n={4}
        subject="Liquidations"
        title="Wallets liquidated"
      >
        {liq ? (
          <p>{`In the last ${liq.hours} hours our liquidation table records ${countText(liq.events)} events (${countText(liq.longs)} longs, ${countText(liq.shorts)} shorts) for ${usdText(liq.notional)}, on ${countText(liq.wallets)} wallets, ${countText(liq.walletsRepeat)} of them more than once. The largest event is ${usdText(liq.largest)}.${short ? ` ${short}.` : ""}${oldText(data.liquidated)}`}</p>
        ) : (
          notRead("The liquidation table", data.liquidated)
        )}
      </ReportChapter>
      <ReportChapter
        id="positions"
        n={5}
        subject="Top traders"
        title="Open positions of the cohort"
      >
        {positions ? (
          <p>{`The positioning loop read ${countText(positions.addressesRead)} of the ${countText(positions.cohortSize)} addresses it picked from the 24 hour lists. They hold ${countText(positions.positionsOpen)} open positions on native perpetuals. This is a cohort of top traders, not the market.${oldText(data.positions)}`}</p>
        ) : (
          notRead("The cohort", data.positions)
        )}
      </ReportChapter>
      <ReportChapter
        id="days"
        n={6}
        subject="Closed days"
        title="Day by day"
        figure={
          closed.length > 0 && (
            <ReportFigure
              label="Table 4"
              caption="Wallets liquidated, addresses that traded and fees of an address, by UTC day"
              note="Fees each is all the fees of the day over the addresses that traded: an average that a few large accounts lift."
            >
              <ReportTable
                caption="Wallets liquidated, addresses that traded and fees of an address, by UTC day"
                columns={dayColumns(days)}
                rows={closed}
                rowId={(row) => String(row.day)}
              />
            </ReportFigure>
          )
        }
      >
        {closed.length > 0 ? (
          <p>{`Table 4 gives the last ${countText(closed.length)} closed UTC days. A day that is not stored whole shows a dash.${samplesUnread(days) ? " The addresses that traded and the fees could not be read for this Report." : ""}${[days?.active, days?.fees, days?.liquidated].some((block) => block?.status === "stale") ? " At least one of its columns stopped before the last closed day." : ""}`}</p>
        ) : (
          notRead("The closed days", days?.active)
        )}
      </ReportChapter>
    </ReportSheet>
  );
}
