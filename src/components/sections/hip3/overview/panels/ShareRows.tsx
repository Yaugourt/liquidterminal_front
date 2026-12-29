"use client";

import { Fragment } from "react";
import { PanelRow } from "@/components/socle/PanelRow";
import type { Hip3Share } from "@/services/hip3";
import { PhoneFold } from "../../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import type { ReadState } from "../../../perpetuals/shared/read";
import { pctText } from "../../shared/labels";
import { mixRows, mixView, notServed, shareChange, shareView, shareWords } from "../shareModel";
import { MixPanel } from "./MixPanel";
import { SharePanel } from "./SharePanel";

/** The one line of each folded panel on a phone. */
function summaries(data: Hip3Share | null) {
  const view = data?.share.data ? shareView(data.share.data) : null;
  const volume = view ? shareChange(view.days, view.volume).last : null;
  const oi = view ? shareChange(view.days, view.oi).last : null;
  const top = data?.mix.data ? mixRows(mixView(data.mix.data)).find((row) => row.key !== "crypto" && row.key !== "other") : null;
  return {
    share: volume && oi ? `${pctText(volume.share)} of volume, ${pctText(oi.share)} of open interest` : "HIP-3 against all perps, day by day",
    mix: top ? `${top.label} ${pctText(top.share)} of perp volume` : "What trades, by category",
  };
}

/**
 * The two panels of `/hip3/share`, side by side (folded on a phone). A back without the route or without a block draws
 * nothing for it; a block that cannot be read is one line, and one line only when neither can be.
 */
export function ShareRows({ read, phone }: { read: ReadState<Hip3Share>; phone: boolean }) {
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

  if (!phone && panels.length === 2 && panels.every((entry) => entry.words === null)) {
    return (
      <PanelRow variant="halves" className="items-start">
        {panels[0].panel}
        {panels[1].panel}
      </PanelRow>
    );
  }
  return (
    <>
      {panels.map((entry) => (
        <Fragment key={entry.key}>
          {entry.words ? (
            line(entry.words)
          ) : phone ? (
            <PhoneFold title={entry.title} summary={entry.summary}>
              {entry.panel}
            </PhoneFold>
          ) : (
            <PanelRow variant="full">{entry.panel}</PanelRow>
          )}
        </Fragment>
      ))}
    </>
  );
}
