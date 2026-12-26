"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatUtcClock } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, SpotMarkets, SpotMarketsBooks, SpotMarketsGlance } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pairText, shareText } from "../../shared/labels";
import { splitOf } from "../../shared/marks";
import { blockNote, unreadText } from "../../shared/reasons";
import type { SpotMarketsRead } from "../read";

/** The panel is that of `glance`; when only the books are read, it is theirs. */
const pick = (answer: SpotMarkets): Block<unknown> => (answer.glance.data ? answer.glance : answer.books);
const EXPECTED = ["hyperliquid"] as const;

function glanceCells(g: SpotMarketsGlance) {
  const large = formatUsdAxis(g.large.minVolumeUsd);
  return [
    <RibbonCell
      key="pairs"
      label="Pairs"
      value={formatCount(g.pairs.total)}
      split={splitOf(g.pairs.traded, g.pairs.total)}
      lines={[
        { label: "Traded", value: formatCount(g.pairs.traded) },
        { label: "No trade", value: formatCount(g.pairs.idle) },
      ]}
    />,
    <RibbonCell
      key="volume"
      label="Volume"
      value={formatUsdFigure(g.volume24h)}
      split={g.largestPair ? splitOf(g.largestPair.volume24h, g.volume24h) : undefined}
      lines={
        g.largestPair
          ? [
              { label: pairText(g.largestPair), value: formatUsdFigure(g.largestPair.volume24h) },
              { label: "Other pairs", value: formatUsdFigure(g.volume24h - g.largestPair.volume24h) },
            ]
          : []
      }
    />,
    <RibbonCell
      key="large"
      label={`Pairs over ${large}`}
      value={formatCount(g.large.pairs)}
      split={splitOf(g.large.volume24h, g.volume24h)}
      lines={[
        { label: "Their volume", value: formatUsdFigure(g.large.volume24h) },
        { label: "Other pairs", value: formatUsdFigure(g.volume24h - g.large.volume24h) },
      ]}
    />,
    <RibbonCell
      key="priced"
      label="Pairs with a price"
      value={formatCount(g.pairs.withPrice)}
      split={splitOf(g.pairs.withPrice, g.pairs.total)}
      lines={[{ label: "No price", value: formatCount(g.pairs.withoutPrice) }]}
    />,
  ];
}

/** The share of the volume of the books read that trades on a tight one. It says of how many books it speaks. */
function tightCell(books: SpotMarketsBooks | null, reasons: readonly string[]) {
  const label = books ? `Spread under ${formatCount(books.rules.tightBp)} bp` : "Tight spreads";
  const share = books?.summary.tight.share ?? null;
  return (
    <RibbonCell
      key="tight"
      label={label}
      value={share === null ? <NoData reason={books ? "There is no volume to take a share of" : unreadText("The order books", reasons)} /> : shareText(share)}
      split={books && share !== null ? splitOf(books.summary.tight.volume24h, books.summary.volume24h) : undefined}
      lines={
        books
          ? [
              { label: "Tight books", value: formatCount(books.summary.tight.pairs) },
              { label: "Of books read", value: formatCount(books.summary.pairsRead) },
            ]
          : []
      }
    />
  );
}

/** The spot pairs in one ribbon: how many, their volume, the large ones, the priced ones, and the books of the largest. */
export function GlancePanel({ read }: { read: SpotMarketsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data;
  const glance = data?.glance.data ?? null;
  const books = data?.books.data ?? null;
  const source = data ? [...new Set([...data.glance.source, ...data.books.source])] : [];
  const cells = [...(glance ? glanceCells(glance) : []), ...(data ? [tightCell(books, data.books.reasons)] : [])];

  const claim = glance ? `Hyperliquid spot lists ${formatCount(glance.pairs.total)} pairs; ${formatCount(glance.pairs.traded)} traded ${formatUsdFigure(glance.volume24h)} in 24 hours.` : undefined;
  const from = books?.summary.readFrom ?? null;
  const note = data ? (data.books.data ? blockNote(data.books) : unreadText("The order books", data.books.reasons)) : null;
  const legend = [
    ...(glance ? [{ label: "Volumes and shares are of the last 24 hours" }] : []),
    ...(books ? [{ label: "Last cell: a share of the volume of the books read" }] : []),
    ...(from !== null ? [{ label: `Books read from ${formatUtcClock(from)} UTC`, captureHide: true }] : []),
    ...(data && !glance ? [{ label: "The pair and volume figures are not read" }] : []),
    ...(note ? [{ label: note }] : []),
  ];

  return (
    <Panel
      id="spot-markets-glance"
      title="Spot markets"
      suffix="24h"
      flush
      skeleton="kpis"
      skeletonSize={5}
      capture={{ filename: "spot-markets", claim }}
      legend={legend.length > 0 ? <Legend items={legend} className="!whitespace-normal" /> : undefined}
      {...state}
      source={source.length > 0 ? source : state.source}
    >
      {/* The rules between the cells stop short of the notes under them. */}
      <div className="pb-3">
        <Ribbon count={cells.length}>{cells}</Ribbon>
      </div>
    </Panel>
  );
}
