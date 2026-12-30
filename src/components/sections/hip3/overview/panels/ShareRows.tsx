"use client";

import type { BoardRow } from "@/components/socle/PanelBoard";
import type { Hip3Share } from "@/services/hip3";
import { PhoneFold } from "../../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import type { ReadState } from "../../../perpetuals/shared/read";
import { pctText } from "../../shared/labels";
import { oiMix } from "../charts-model";
import { mixRows, mixView, notServed, shareChange, shareView, shareWords } from "../shareModel";
import { MixPanel } from "./MixPanel";
import { OiMixPanel } from "./OiMixPanel";
import { SharePanel } from "./SharePanel";

/** The one line of each folded panel on a phone. */
function summaries(data: Hip3Share | null) {
  const view = data?.share.data ? shareView(data.share.data) : null;
  const volume = view ? shareChange(view.days, view.volume).last : null;
  const oi = view ? shareChange(view.days, view.oi).last : null;
  const top = data?.mix.data ? mixRows(mixView(data.mix.data)).find((row) => row.key !== "crypto" && row.key !== "other") : null;
  const oiView = data?.mix.data ? oiMix(data.mix.data) : null;
  const outside = oiView && oiView.last !== null ? oiView.categories.find((category) => category.key === "crypto")?.share[oiView.last] : null;
  return {
    oiMix: typeof outside === "number" ? `${pctText(1 - outside)} outside crypto` : "Open interest, by category",
    share: volume && oi ? `${pctText(volume.share)} of volume, ${pctText(oi.share)} of open interest` : "HIP-3 against all perps, day by day",
    mix: top ? `${top.label} ${pctText(top.share)} of perp volume` : "What trades, by category",
  };
}

/**
 * The rows of the panels of `/hip3/share`: the share and the volume by category side by side when both can be drawn, one a
 * row otherwise (folded on a phone), then the open interest by category on a row of its own. A back without the route or
 * without a block draws nothing for it, and a back that does not send the open interest draws no panel for it; a block
 * that cannot be read is one line, and one line only when neither can be.
 */
export function shareRows(read: ReadState<Hip3Share>, phone: boolean): BoardRow[] {
  const data = read.data;
  const served = (block: "share" | "mix") => !data || !notServed(data[block]);
  const wordsOf = (block: "share" | "mix") => (data ? shareWords(data[block], block) : null);
  const line = (words: NonNullable<ReturnType<typeof shareWords>>) => (
    <StatusLine title={words.title} action={words.retry ? { label: "Retry", onClick: read.refetch } : undefined}>
      {words.text}
    </StatusLine>
  );
  const summary = summaries(data);
  const shareLine = wordsOf("share");
  const mixLine = wordsOf("mix");
  const panels = [
    served("share") && { key: "share", title: "HIP-3 share of all perps", summary: summary.share, words: shareLine, panel: <SharePanel read={read} /> },
    served("mix") && !(shareLine && mixLine) && { key: "mix", title: "Perp volume by category", summary: summary.mix, words: mixLine, panel: <MixPanel read={read} /> },
  ].flatMap((entry) => (entry ? [entry] : []));

  const boardPanels = panels.map((entry) => ({
    key: entry.key,
    kind: "chart" as const,
    node: entry.words ? (
      line(entry.words)
    ) : (
      <PhoneFold title={entry.title} summary={entry.summary}>
        {entry.panel}
      </PhoneFold>
    ),
  }));
  // The open interest comes with the volume by category: it is drawn only once the answer is known to carry it.
  const oiRows: BoardRow[] =
    data?.mix.data && oiMix(data.mix.data)
      ? [
          {
            panels: [
              {
                key: "oi-mix",
                kind: "chart",
                node: (
                  <PhoneFold title="Perp open interest by category" summary={summary.oiMix}>
                    <OiMixPanel read={read} />
                  </PhoneFold>
                ),
              },
            ],
          },
        ]
      : [];
  if (!phone && panels.length === 2 && panels.every((entry) => entry.words === null)) return [{ variant: "halves", align: "start", panels: boardPanels }, ...oiRows];
  return [...boardPanels.map((panel) => ({ panels: [panel] })), ...oiRows];
}
