"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import type { BuilderCodesActivity, BuilderCodesOverview, Reasoned } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { changeText, pctText } from "../../../hip3/shared/labels";
import { countText, fullCountText, reasonText, usdText } from "../../shared/labels";
import type { BuilderCodesRead } from "../read";

const pick = (answer: BuilderCodesOverview) => answer.activity;
const EXPECTED = ["hypedexer"] as const;

/** A change, or its en dash with the reason. */
const change = (figure: Reasoned) => (figure.value === null ? <NoData reason={reasonText(figure.reason)} /> : changeText(figure.value));

/**
 * The last 24 hours of builder activity in one ribbon: builder fees with their change and the 24 hours before, volume
 * (buyer side) with its change, fills, the share of Hyperliquid's volume (withheld with its reason until the perimeter of
 * both volumes is confirmed), active builders and unique users. The other windows are the table under it: no figure of a
 * longer window sits here.
 */
export function ActivityPanel({ read }: { read: BuilderCodesRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.activity ?? null;
  const a: BuilderCodesActivity | null = block?.data ?? null;
  if (!block || !a) return null;

  const claim = `Builders earned ${usdText(a.builderFees)} in fees on ${usdText(a.volume)} of volume (buyer side) in the last 24 hours.`;

  return (
    <Panel
      id="builder-codes-activity"
      title="Builder activity"
      suffix="last 24 hours"
      flush
      skeleton="kpis"
      skeletonSize={6}
      capture={{ filename: "builder-codes-activity", claim }}
      legend={<Legend items={[{ label: "Volume is buyer side" }, { label: "Fills count both sides" }, { label: "Builder fees are part of total fees" }]} />}
      {...state}
    >
      <Ribbon count={6}>
        <RibbonCell
          label="Builder fees"
          value={usdText(a.builderFees)}
          lines={[
            { label: "Change", value: change(a.builderFeesChange) },
            { label: "Previous 24h", value: a.builderFeesPrevious === null ? <NoData reason={reasonText(a.builderFeesChange.reason)} /> : usdText(a.builderFeesPrevious) },
          ]}
        />
        <RibbonCell label="Volume, buyer side" value={usdText(a.volume)} lines={[{ label: "Change", value: change(a.volumeChange) }]} />
        <RibbonCell label="Fills" value={countText(a.fills)} lines={[{ label: "Sides", value: "both" }]} />
        <RibbonCell
          label="Share of Hyperliquid volume"
          value={a.shareOfHyperliquidVolume.value === null ? <NoData reason={reasonText(a.shareOfHyperliquidVolume.reason)} /> : pctText(a.shareOfHyperliquidVolume.value)}
          lines={a.shareOfHyperliquidVolume.value === null ? [{ label: "Perimeter", value: <span className="text-text-secondary">unconfirmed</span> }] : []}
        />
        <RibbonCell label="Active builders" value={a.activeBuilders === null ? <NoData reason="The data source did not give this count" /> : fullCountText(a.activeBuilders)} />
        <RibbonCell label="Unique users" value={fullCountText(a.uniqueUsers)} />
      </Ribbon>
    </Panel>
  );
}
