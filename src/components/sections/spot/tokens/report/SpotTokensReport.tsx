"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, SpotBasisRow, SpotDeployerRow, SpotTokensAnswer, SpotTokensRow } from "@/services/spot";
import { track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { createSourceList, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { bridgedWaiting } from "../../shared/cells";
import { bridgedReady } from "../../shared/figures";
import { BASIS_LABEL, shareText } from "../../shared/labels";
import { noted, ReportMethod, sourceText } from "../../shared/report-parts";
import { FitTable, LinesTable, type Line } from "../../shared/report-tables";
import { capShown } from "../basis";
import { bridgedList, heldOutsideValue, holderShareValue, largestHolderValue, listAgeValue, type BridgedRow } from "../bridged";
import { volumeSpread, type VolumeClass } from "../charts-model";
import { basisValue, priceValue, supplyValue, TokenCell, volumeValue } from "../cells";
import { deployerLink, lastLaunchValue } from "../deployers";
import { listFloor, oldestReadAt, verifiedCaps } from "../model";
import { buildSpotTokensReport, REPORT_TOKENS, type SpotTokensChapter } from "./model";

const share = (value: number | null) => (value === null ? <NoData reason="There is no volume to take a share of" /> : shareText(value));

const tokenColumns = (floor: number | null): ReadonlyArray<FitColumn<SpotTokensRow>> => [
  { id: "token", header: "Token", width: track(104, true), need: 104, fold: 0, cell: (row) => <TokenCell row={row} mark={false} /> },
  { id: "volume", header: "Volume", width: track(64), need: 64, fold: 0, numeric: true, cell: volumeValue },
  { id: "price", header: "Price", width: track(80), need: 80, fold: 1, numeric: true, cell: priceValue },
  { id: "supply", header: "Supply", width: track(64), need: 64, fold: 2, numeric: true, cell: supplyValue },
  { id: "basis", header: "Supply basis", width: track(116), need: 116, fold: 0, cell: (row) => basisValue(row, floor, false) },
];

const BASIS_COLUMNS: ReadonlyArray<FitColumn<SpotBasisRow>> = [
  { id: "basis", header: "Supply basis", width: track(128, true), need: 128, fold: 0, cell: (row) => <span className="truncate">{BASIS_LABEL[row.basis]}</span> },
  { id: "tokens", header: "Tokens", width: track(48), need: 48, fold: 0, numeric: true, cell: (row) => formatCount(row.tokens) },
  { id: "volume", header: "Volume", width: track(64), need: 64, fold: 1, numeric: true, cell: (row) => formatUsdFigure(row.volume24h) },
  { id: "share", header: "Share", width: track(52), need: 52, fold: 0, numeric: true, cell: (row) => share(row.share) },
  { id: "cap", header: "Market cap", width: track(72), need: 72, fold: 2, cell: capShown },
];

const SPREAD_COLUMNS: ReadonlyArray<FitColumn<VolumeClass>> = [
  { id: "bracket", header: "24h volume", width: track(104, true), need: 104, fold: 0, cell: (row) => row.label },
  { id: "tokens", header: "Tokens", width: track(48), need: 48, fold: 0, numeric: true, cell: (row) => formatCount(row.tokens) },
  { id: "of", header: "Of tokens", width: track(72), need: 72, fold: 2, numeric: true, cell: (row) => shareText(row.tokenShare) },
  { id: "volume", header: "Volume", width: track(64), need: 64, fold: 1, numeric: true, cell: (row) => formatUsdFigure(row.volume) },
  { id: "share", header: "Share", width: track(52), need: 52, fold: 0, numeric: true, cell: (row) => shareText(row.volumeShare) },
];

const holderColumns = (floor: number | null, asOf: number): ReadonlyArray<FitColumn<BridgedRow>> => [
  { id: "token", header: "Token", width: track(112, true), need: 112, fold: 0, cell: (row) => <TokenCell row={row.token} mark={false} /> },
  { id: "holder", header: "Largest holder", width: track(116), need: 116, fold: 2, cell: (row) => largestHolderValue(row, floor) },
  { id: "share", header: "Its share", width: track(56), need: 56, fold: 0, numeric: true, cell: holderShareValue },
  { id: "outside", header: "Held outside it", width: track(96), need: 96, fold: 1, numeric: true, cell: heldOutsideValue },
  { id: "age", header: "List age", width: track(64), need: 64, fold: 3, numeric: true, cell: (row) => listAgeValue(row, asOf) },
];

const BRIDGED_VOLUME_COLUMNS: ReadonlyArray<FitColumn<BridgedRow>> = [
  { id: "token", header: "Token", width: track(120, true), need: 120, fold: 0, cell: (row) => <TokenCell row={row.token} mark={false} /> },
  { id: "bridge", header: "Bridge", width: track(64), need: 64, fold: 1, cell: (row) => row.bridge?.name ?? <NoData reason="The bridge of this token is not named" /> },
  { id: "volume", header: "Volume", width: track(72), need: 72, fold: 0, numeric: true, cell: (row) => volumeValue(row.token) },
];

const DEPLOYER_COLUMNS: ReadonlyArray<FitColumn<SpotDeployerRow>> = [
  { id: "deployer", header: "Deployer", width: track(104, true), need: 104, fold: 0, cell: deployerLink },
  { id: "tokens", header: "Tokens", width: track(48), need: 48, fold: 0, numeric: true, cell: (row) => formatCount(row.tokens) },
  { id: "paired", header: "Base of a pair", width: track(88), need: 88, fold: 1, numeric: true, cell: (row) => formatCount(row.baseTokens) },
  { id: "volume", header: "Volume", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => formatUsdFigure(row.volume24h) },
  { id: "last", header: "Last launch", width: track(84), need: 84, fold: 2, numeric: true, cell: lastLaunchValue },
];

/**
 * The Report of the Spot Tokens tab: the same page written on paper, from the answer the screen already holds (no second
 * read). The title is the strongest finding, Figure 1 the volume by supply basis, then one chapter per subject with its
 * table, the method and the numbered sources with their read times. A block that was not read leaves its chapter unwritten.
 */
export function SpotTokensReport({ data, onRetry }: { data: SpotTokensAnswer; onRetry: () => void }) {
  const phone = useIsPhone();
  const model = useMemo(() => buildSpotTokensReport(data), [data]);
  const readAt = oldestReadAt(data);
  if (model.chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="Nothing to report yet" />;

  const sources = createSourceList();
  const cite = (key: keyof Omit<SpotTokensAnswer, "asOf">, what: string) => sources.cite(key, sourceText(what, data[key] as Block<unknown>));
  const tokensSource = () => cite("tokens", "the list of the spot tokens, their 24 hour figures, details and holder lists");
  const basisSource = () => cite("basis", "the supply bases of the base tokens");
  const counters = { table: 0 };
  const label = () => `Table ${++counters.table}`;
  const floor = listFloor(data);
  const basis = data.basis.data;

  const traded = basis?.rows.filter((row) => row.volume24h > 0) ?? [];
  const figureOne =
    basis && traded.length > 0 ? (
      <ReportFigure label="Figure 1" caption="Spot volume of 24 hours by supply basis" note={noted("Volumes in dollars. A basis without volume is not drawn.", data.basis, [basisSource()])}>
        <RankBar
          caption="Spot volume by supply basis"
          head={["Supply basis", "", "Volume", "Share"]}
          rows={traded.map((row) => ({ id: row.basis, label: BASIS_LABEL[row.basis], segments: [{ value: row.volume24h, tone: "hip3" }], value: formatUsdFigure(row.volume24h), share: share(row.share) }))}
          max={Math.max(1, ...traded.map((row) => row.volume24h))}
        />
      </ReportFigure>
    ) : undefined;

  const draw = (chapter: SpotTokensChapter): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "glance": {
        const g = data.glance.data;
        if (!g) return null;
        const floors = (g.deployers?.unread ?? 0) > 0 ? ", at least" : "";
        const lines: Line[] = [
          { id: "total", label: "Tokens", value: formatCount(g.tokens.total) },
          { id: "paired", label: "In a pair", value: formatCount(g.tokens.withPair) },
          { id: "base", label: "Base tokens", value: formatCount(g.base.total) },
          { id: "traded", label: "Base tokens traded in 24h", value: formatCount(g.base.traded) },
          ...(basis ? [{ id: "verified", label: "Market caps verified", value: formatCount(verifiedCaps(basis)) }] : []),
          ...(g.holderLists
            ? [
                { id: "lists", label: "Holder lists read", value: formatCount(g.holderLists.read) },
                { id: "over", label: "One holder over half", value: formatCount(g.holderLists.overHalf) },
              ]
            : []),
          ...(!bridgedReady(data.bridged.data) ? [{ id: "bridged", label: "Bridged tokens", value: bridgedWaiting }] : g.bridged ? [{ id: "bridged", label: `Bridged tokens${floors}`, value: formatCount(g.bridged.tokens) }] : []),
          ...(g.deployers
            ? [
                { id: "deployers", label: `Deployers${floors}`, value: formatCount(g.deployers.addresses) },
                { id: "one", label: "Deployers of one token", value: formatCount(g.deployers.oneToken) },
              ]
            : []),
        ];
        return { label: label(), caption: "The spot tokens", note: noted("Outcome and perpetual markets are not tokens of this list.", data.glance, [cite("glance", "the registry of the spot tokens and their 24 hour figures")]), figure: <LinesTable caption="The spot tokens" head="Measure" rows={lines} /> };
      }
      case "basis": {
        if (!basis) return null;
        return {
          label: label(),
          caption: "The base tokens by what their market cap stands on",
          note: noted("Each token is under the first reason that holds.", data.basis, [basisSource()]),
          figure: <FitTable caption="Base tokens by supply basis" columns={BASIS_COLUMNS} rows={basis.rows} rowId={(row) => row.basis} />,
        };
      }
      case "largest": {
        const top = (data.tokens.data?.rows ?? []).filter((row) => (row.volume24h ?? 0) > 0).slice(0, REPORT_TOKENS);
        return {
          label: label(),
          caption: `The ${formatCount(top.length)} most traded tokens`,
          // The price and the supply are folded on a narrow sheet: their notes go with them.
          note: noted(phone ? "Volumes in dollars." : "Volumes in dollars. The price is the mid of the USDC pair.", data.tokens, [tokensSource()]),
          figure: <FitTable caption="The most traded tokens" columns={tokenColumns(floor)} rows={top} rowId={(row) => String(row.index)} />,
        };
      }
      case "spread": {
        const spread = volumeSpread(data.tokens.data?.rows ?? []);
        if (!spread) return null;
        return {
          label: label(),
          caption: "The base tokens by their 24 hour volume",
          note: noted(spread.unknown > 0 ? `${formatCount(spread.unknown)} with no volume figure are left out.` : "Each token counts once.", data.tokens, [tokensSource()]),
          figure: <FitTable caption="Base tokens by 24 hour volume" columns={SPREAD_COLUMNS} rows={spread.classes} rowId={(row) => row.label} />,
        };
      }
      case "bridged": {
        if (!bridgedReady(data.bridged.data)) {
          const rows: Line[] = [{ id: "share", label: "Share of spot volume", value: bridgedWaiting }, { id: "tokens", label: "Bridged tokens", value: bridgedWaiting }];
          return { label: label(), caption: "The bridged assets", note: noted("", data.bridged, [cite("bridged", "the deployers of the tokens")]), figure: <LinesTable caption="The bridged assets" head="Measure" rows={rows} /> };
        }
        const list = bridgedList(data);
        if (list.length === 0) return null;
        const read = list.filter((row) => row.token.holderShare !== null);
        const unread = list.filter((row) => row.token.holderShare === null);
        const rest = read.length > 0 && unread.length > 0 ? `No holder list is read for: ${unread.map((row) => row.token.name).join(", ")}. ` : "";
        return {
          label: label(),
          caption: read.length > 0 ? "Who holds the bridged assets" : "The bridged assets",
          note: noted(read.length > 0 ? `${rest}A share is of all the balances held.` : "Volumes in dollars.", data.tokens, [tokensSource()]),
          figure:
            read.length > 0 ? (
              <FitTable caption="The largest holder of each bridged asset read" columns={holderColumns(floor, data.asOf)} rows={read} rowId={(row) => String(row.token.index)} />
            ) : (
              <FitTable caption="The bridged assets" columns={BRIDGED_VOLUME_COLUMNS} rows={list} rowId={(row) => String(row.token.index)} />
            ),
        };
      }
      case "deployers": {
        const d = data.deployers.data;
        if (!d) return null;
        return {
          label: label(),
          caption: "The addresses that deployed the most tokens",
          note: noted("A deployer is the address in the details of a token or, for a token without details, in the past sale of its deploy slot.", data.deployers, [cite("deployers", "the deployers of the spot tokens, from their details and the past deploy sales")]),
          figure: <FitTable caption="Deployers" columns={DEPLOYER_COLUMNS} rows={d.rows} rowId={(row) => row.address} />,
        };
      }
    }
  };

  // Figure 1 is drawn before the chapters, so its source is the first one cited; the chapters come before the list too.
  const drawn = model.chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);

  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker="Spot · Tokens" title={model.title} deck={model.deck} readAt={new Date(readAt)} findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))} figure={figureOne} sources={sources.list()}>
        {drawn.map(({ chapter, figure }, index) => (
          <div key={chapter.id}>
            {chapter.part && <h2 className="mt-12 text-[13px] font-semibold uppercase leading-5 tracking-[0.06em] text-text-tertiary">{chapter.part}</h2>}
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <ReportMethod paragraphs={model.method} />
      </ReportSheet>
    </PageSection>
  );
}
