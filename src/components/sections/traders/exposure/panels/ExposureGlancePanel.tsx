"use client";

import { useState } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import type { ExposureGlance, TradersExposure } from "@/services/traders";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, pctText, usdText } from "../../shared/labels";
import { NATIVE_NOTE, TOP_TRADERS_NOTE } from "../model";
import type { ExposureRead } from "../read";

const pick = (answer: TradersExposure) => answer.glance;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: ExposureGlance) => data.addressesRead === 0;

/**
 * Four figures, each said once on the page: the wallets read, the open positions by side, the value long and short, and
 * the largest position. The markets count, the share of the ten largest and the liquidations live in their own panels.
 * On a phone two tiles are open and the others are behind one button.
 */
export function ExposureGlancePanel({ read }: { read: ExposureRead }) {
  const phone = useIsPhone();
  const [more, setMore] = useState(false);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const g = read.data?.glance.data ?? null;
  if (!g) return <Panel id="traders-exposure-glance" title="Exposure at a glance" flush skeleton="kpis" skeletonSize={4} {...state} />;
  const positions = g.longPositions + g.shortPositions;
  const value = g.longValue + g.shortValue;
  const positionsCell = (
    <RibbonCell
      key="positions"
      label="Open positions"
      value={countText(positions)}
      split={[{ value: g.longPositions, tone: "up" }, { value: g.shortPositions, tone: "down" }]}
      lines={[
        { label: "Long", value: countText(g.longPositions), share: pctText(positions > 0 ? g.longPositions / positions : null) },
        { label: "Short", value: countText(g.shortPositions), share: pctText(positions > 0 ? g.shortPositions / positions : null) },
      ]}
    />
  );
  const valueCell = (
    <RibbonCell
      key="value"
      label="Long and short value"
      value={usdText(value)}
      split={[{ value: g.longValue, tone: "up" }, { value: g.shortValue, tone: "down" }]}
      lines={[
        { label: "Long", value: usdText(g.longValue), share: pctText(value > 0 ? g.longValue / value : null) },
        { label: "Short", value: usdText(g.shortValue), share: pctText(value > 0 ? g.shortValue / value : null) },
      ]}
    />
  );
  const walletsCell = (
    <RibbonCell
      key="wallets"
      label="Addresses read"
      value={countText(g.addressesRead)}
      lines={[
        { label: "With a position", value: countText(g.withPosition) },
        { label: "Picked", value: `up to ${countText(g.cohortSize)}` },
      ]}
    />
  );
  const largestCell = (
    <RibbonCell
      key="largest"
      label="Largest position"
      value={g.largest ? usdText(g.largest.value) : ""}
      lines={g.largest ? [{ label: "Market", value: g.largest.coin }, { label: "Side", value: g.largest.side === "long" ? "Long" : "Short" }] : []}
    />
  );

  return (
    <Panel
      id="traders-exposure-glance"
      title="Exposure at a glance"
      suffix={`top traders, ${countText(g.addressesRead)} read`}
      flush
      skeleton="kpis"
      skeletonSize={4}
      emptyLabel="No wallet was read"
      capture={{ filename: "traders-exposure-glance", claim: `${countText(positions)} open positions among ${countText(g.withPosition)} top-trader wallets, ${usdText(g.longValue)} long and ${usdText(g.shortValue)} short.` }}
      legend={<Legend items={[{ label: TOP_TRADERS_NOTE }, { label: NATIVE_NOTE }, { label: "Long", tone: "up" }, { label: "Short", tone: "down" }]} />}
      {...state}
    >
      {phone ? (
        <>
          <Ribbon count={2}>{[positionsCell, valueCell]}</Ribbon>
          {more && <Ribbon count={2}>{[walletsCell, largestCell]}</Ribbon>}
          <div className="px-4 pb-3 pt-1">
            <button type="button" aria-expanded={more} onClick={() => setMore((open) => !open)} className="focus-ring h-11 rounded-control border border-border-subtle bg-surface-2 px-3 text-[13px] text-text-primary">
              {more ? "Fewer figures" : "Addresses read and largest position"}
            </button>
          </div>
        </>
      ) : (
        <Ribbon count={4}>{[walletsCell, positionsCell, valueCell, largestCell]}</Ribbon>
      )}
    </Panel>
  );
}
