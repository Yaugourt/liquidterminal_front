"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotOverview } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { spotDoor } from "../../shared/doors";
import { LabelLines } from "../../shared/LabelLines";
import { BRIDGED_WAIT, bridgedReady } from "../../shared/figures";
import { blockNote } from "../../shared/reasons";
import { bridgedState } from "../model";
import type { SpotRead } from "../read";

const pick = (answer: SpotOverview) => answer.bridged;
const EXPECTED = ["hyperliquid"] as const;

/** The bridged tokens in short: what they make of the volume, how many there are and who deploys them. */
export function BridgedPanel({ read }: { read: SpotRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.bridged ?? null;
  const data = block?.data ?? null;
  const known = data ? bridgedState(data) : null;
  const floor = known === "floor";
  const note = block ? blockNote(block) : null;
  const total = read.data?.glance.data?.volume24h ?? null;
  const claim = data && data.share !== null && known !== "unread" ? `${floor ? "At least " : ""}${pctText(data.share)} of the spot volume of 24 hours is on bridged tokens.` : undefined;
  const waiting = data !== null && !bridgedReady(data);
  const unread = <NoData reason={waiting ? BRIDGED_WAIT.reason : "The deployers of the tokens are not read"} />;
  const unreadWords = waiting ? BRIDGED_WAIT.words : "not read";

  return (
    <Panel
      id="spot-bridged"
      title="Bridged assets"
      suffix="24h"
      capture={{ filename: "spot-bridged-assets", claim }}
      figures={
        data && (
          <Figures>
            <Figure
              label="Share of spot volume"
              value={known === "unread" ? unread : data.share === null ? <NoData reason="There is no volume to take a share of" /> : pctText(data.share)}
              sub={known === "unread" ? unreadWords : floor ? `at least, ${formatUsdFigure(data.volume24h)}` : formatUsdFigure(data.volume24h)}
            />
            <Figure label="Bridged tokens" size="sm" value={known === "unread" ? unread : floor ? `${formatCount(data.tokens)}+` : formatCount(data.tokens)} sub={known === "unread" ? unreadWords : `${formatCount(data.activeTokens)} traded in 24h`} />
          </Figures>
        )
      }
      legend={
        <Legend
          className="!whitespace-normal"
          items={[
            // One short note: it must hold on one line beside the tokens at 1440 px, or a void opens under them.
            { label: data ? `By one of ${formatCount(data.knownDeployers)} known bridge deployers; reserve not checked` : "By a known bridge deployer; reserve not checked" },
            ...(note && !floor && known !== "unread" ? [{ label: note }] : []),
          ]}
        />
      }
      door={spotDoor("Tokens")}
      skeletonSize={2}
      reserveHeight={72}
      {...state}
    >
      {data && (
        <LabelLines
          lines={[
            // The rest of the market, only once every deployer is read: before that, some of it may be bridged.
            ...(known === "whole" && total !== null ? [{ label: "Volume on other tokens", value: formatUsdFigure(total - data.volume24h) }] : []),
            ...(data.deployerUnread > 0 ? [{ label: "Tokens with no deployer read", value: formatCount(data.deployerUnread) }] : []),
          ]}
        />
      )}
    </Panel>
  );
}
