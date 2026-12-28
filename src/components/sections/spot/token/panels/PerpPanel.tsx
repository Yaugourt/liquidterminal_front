"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatUtcClock } from "@/lib/formatters/dateFormatting";
import { formatPct } from "@/lib/formatters/numberFormatting";
import type { SpotTokenPage, SpotTokenPerp } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { priceText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { FactList, type Fact } from "../FactList";
import { gapPhrase, gapReason, gapText, perpStatus, spotPairName } from "../perp";

const pick = (page: SpotTokenPage) => page.perp;
const EXPECTED = ["hyperliquid"] as const;

type Perp = NonNullable<SpotTokenPerp["perp"]>;

const mid = (value: number | null, what: string) => (value === null ? <NoData reason={`The ${what} has no mid price`} /> : priceText(value));

/**
 * The token beside the perpetual of the same name, or of the asset a Unit token is meant to follow. The difference is the plain
 * difference of two mids, given only under the back's limit: past it, the two may not be the same asset.
 */
export function PerpPanel({ read }: { read: ReadState<SpotTokenPage> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.perp ?? null;
  const data = block?.data ?? null;
  const perp: Perp | null = data?.perp ?? null;
  const pairs = read.data?.pairs.data?.rows ?? [];
  const note = block ? blockNote(block) : null;
  const reason = perp && perp.gap === null ? gapReason(perp, data?.maxGap ?? 0) : null;
  const spotName = perp ? spotPairName(perp.spotPair, pairs) : null;

  const facts: Fact[] = perp
    ? [
        { label: "Perpetual market", value: `${perp.coin}, ${perp.match === "unit" ? "the asset this Unit token is meant to follow" : "same name"}` },
        { label: "Perpetual", value: perpStatus(perp) },
      ]
    : [];

  return (
    <Panel
      id="spot-token-perp"
      title="Spot and perpetual"
      capture={{ filename: "spot-token-perpetual", claim: perp?.gap != null ? `Spot ${spotName ?? ""} is ${gapPhrase(perp.gap, perp.coin)}.` : undefined }}
      figures={
        perp && (
          <Figures>
            <Figure label="Difference" value={perp.gap === null ? <NoData reason={reason?.long ?? "No difference is given"} /> : gapText(perp.gap)} sub={perp.gap === null ? reason?.short : "spot over perpetual"} />
            <Figure label="Spot" size="sm" value={mid(perp.spotMid, "spot pair")} sub={spotName ? `${spotName}, ${formatUtcClock(perp.spotAt)} UTC` : "no USDC pair"} />
            <Figure label="Perpetual" size="sm" value={mid(perp.perpMid, "perpetual")} sub={`${perp.coin}, ${formatUtcClock(perp.perpAt)} UTC`} />
          </Figures>
        )
      }
      legend={
        data && (
          <Legend className="!whitespace-normal" items={[{ label: reason?.long ?? `Difference of the two mids, given up to ${formatPct(data.maxGap, { decimals: 0 })}` }, ...(note ? [{ label: note }] : [])]} />
        )
      }
      door={{ label: "Perpetuals", href: "/perpetuals" }}
      skeletonSize={3}
      reserveHeight={100}
      emptyLabel="No perpetual of this name"
      {...state}
    >
      {perp && <FactList facts={facts} />}
    </Panel>
  );
}
