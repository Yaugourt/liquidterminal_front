"use client";

import { memo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Block, SpotTokensAnswer, SpotTokensBasis, SpotTokensGlance } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { BRIDGED_WAIT, bridgedReady } from "../../shared/figures";
import { splitOf } from "../../shared/marks";
import { blockNote, unreadText } from "../../shared/reasons";
import { verifiedCaps } from "../model";
import type { SpotTokensRead } from "../read";

const pick = (answer: SpotTokensAnswer): Block<unknown> => answer.glance;
const EXPECTED = ["hyperliquid"] as const;

function glanceCells(g: SpotTokensGlance, basis: SpotTokensBasis | null, reasons: readonly string[], ready: boolean) {
  const unread = <NoData reason={unreadText("The token details", reasons)} />;
  const verified = basis ? verifiedCaps(basis) : null;
  const lists = g.holderLists;
  return [
    <RibbonCell
      key="tokens"
      label="Tokens"
      value={formatCount(g.tokens.total)}
      split={splitOf(g.tokens.withPair, g.tokens.total)}
      lines={[
        { label: "In a pair", value: formatCount(g.tokens.withPair) },
        { label: "In no pair", value: formatCount(g.tokens.total - g.tokens.withPair) },
      ]}
    />,
    <RibbonCell
      key="verified"
      label="Market caps verified"
      value={verified === null ? <NoData reason={unreadText("The supply bases", reasons)} /> : formatCount(verified)}
      split={verified === null ? undefined : splitOf(verified, g.base.total)}
      lines={[
        { label: "Of base tokens", value: formatCount(g.base.total) },
        { label: "Traded in 24h", value: formatCount(g.base.traded) },
      ]}
    />,
    // Switched off for the public: the cell is not there, rather than a cell that says so.
    lists && (
      <RibbonCell
        key="lists"
        label="Holder lists read"
        value={formatCount(lists.read)}
        split={lists.read > 0 ? splitOf(lists.overHalf, lists.read) : undefined}
        lines={
          lists.read > 0
            ? [
                { label: "One holder over half", value: formatCount(lists.overHalf) },
                { label: "Half or less", value: formatCount(lists.read - lists.overHalf) },
              ]
            : []
        }
      />
    ),
    <RibbonCell
      key="bridged"
      label="Bridged tokens"
      value={!ready ? <NoData reason={BRIDGED_WAIT.reason} /> : g.bridged ? formatCount(g.bridged.tokens) : unread}
      split={ready && g.bridged && g.bridged.tokens > 0 ? splitOf(g.bridged.baseTokens, g.bridged.tokens) : undefined}
      lines={
        !ready
          ? [{ label: BRIDGED_WAIT.words, value: "" }]
          : g.bridged
          ? [
              { label: "Base of a pair", value: formatCount(g.bridged.baseTokens) },
              { label: "Bridge deployers", value: formatCount(g.bridged.knownDeployers) },
            ]
          : []
      }
    />,
    <RibbonCell
      key="deployers"
      label="Deployers"
      value={g.deployers ? formatCount(g.deployers.addresses) : unread}
      split={g.deployers && g.deployers.addresses > 0 ? splitOf(g.deployers.oneToken, g.deployers.addresses) : undefined}
      lines={
        g.deployers
          ? [
              { label: "One token", value: formatCount(g.deployers.oneToken) },
              { label: "Several tokens", value: formatCount(g.deployers.addresses - g.deployers.oneToken) },
            ]
          : []
      }
    />,
  ].filter((cell) => cell !== null);
}

/** The listed tokens in one ribbon: how many, the verified caps, the holder lists, the bridged ones and the deployers. */
export const GlancePanel = memo(function GlancePanel({ read }: { read: SpotTokensRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data;
  const glance = data?.glance.data ?? null;
  const basis = data?.basis.data ?? null;
  const cells = glance && data ? glanceCells(glance, basis, data.glance.reasons, bridgedReady(data.bridged.data)) : [];

  const verified = basis ? verifiedCaps(basis) : null;
  const claim = glance
    ? `Hyperliquid spot lists ${formatCount(glance.tokens.total)} tokens${verified === null ? "." : `; ${formatCount(verified)} ${verified === 1 ? "has" : "have"} a verified market cap.`}`
    : undefined;
  const note = data ? blockNote(data.glance) : null;
  const legend = [...(glance ? [{ label: "Base token: the first token of at least one pair" }] : []), ...(note ? [{ label: note }] : [])];

  return (
    <Panel
      id="spot-tokens-glance"
      title="Spot tokens"
      flush
      skeleton="kpis"
      skeletonSize={5}
      capture={{ filename: "spot-tokens", claim }}
      legend={legend.length > 0 ? <Legend items={legend} className="!whitespace-normal" /> : undefined}
      {...state}
    >
      {/* The rules between the cells stop short of the notes under them. */}
      <div className="pb-3">
        <Ribbon count={cells.length}>{cells}</Ribbon>
      </div>
    </Panel>
  );
});
