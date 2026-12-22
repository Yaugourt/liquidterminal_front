"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell, type RibbonLine } from "@/components/socle/Ribbon";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HIP4_PROTOCOL, type Hip4Deployers, type Hip4DeployersGlance } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { collateralText, contractsText } from "../../shared/labels";
import { hip4Door } from "../../shared/doors";
import { plural, WHY } from "../labels";
import { delegateRange, largestDeployer, shareOf, type Measure } from "../model";
import type { Hip4DeployersRead } from "../read";

const pick = (answer: Hip4Deployers) => answer.glance;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4DeployersGlance) => data.marketsOpen.total === 0 && data.registry.entries === 0;

/** Six cells on two rows of three from 761 px (the kit's ribbon sets six side by side, too narrow for their lines). */
const THREE_BY_TWO =
  "min-[761px]:[&_[data-ribbon]]:grid-cols-3 min-[761px]:[&_[data-ribbon]>:nth-child(4)]:border-l-0 min-[761px]:[&_[data-ribbon]>:nth-child(n+4)]:border-t";

/**
 * The deployers at a glance: the registry, the open markets they run against those of the protocol, the contracts and the
 * collateral with the largest deployer's part, the delegated addresses, and the fees earned, which the service does not
 * keep yet: an en dash and its reason, never a figure from a sample.
 */
export function GlancePanel({ read }: { read: Hip4DeployersRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.glance ?? null;
  const g = block?.data ?? null;
  if (!block || !g) return null;

  const rows = read.data?.table.data?.rows ?? [];
  const shares = read.data?.shares.data ?? null;
  const { registry, marketsOpen } = g;
  const delegated = g.delegatedAddresses;
  const range = delegateRange(rows);
  const protocol = rows.find((row) => row.deployer === HIP4_PROTOCOL) ?? null;
  // A phone's cell is too narrow for a third column and for the long labels: it keeps a short label and the value.
  const part = (value: number | null) => (phone || value === null ? undefined : pctText(value));

  /** The largest deployer's and the protocol's figure of a measure, each with its share of the section. */
  const parts = (measure: Measure, text: (value: number) => string): RibbonLine[] => {
    const figures = shares ? (measure === "contracts" ? shares.contracts24h : shares.collateralUsdc) : null;
    const largest = largestDeployer(rows, measure);
    const own = protocol ? (measure === "contracts" ? protocol.contracts24h : protocol.collateralUsdc) : null;
    return [
      ...(largest ? [{ label: phone ? "Largest" : "Largest deployer", value: text(largest.value), share: part(shareOf(figures, largest.row.deployer)) }] : []),
      ...(protocol && own !== null ? [{ label: "Protocol", value: text(own), share: part(shareOf(figures, protocol.deployer)) }] : []),
    ];
  };

  // One line in the image: the two rows of the ribbon need the height a second line would take.
  const claim = `${formatCount(registry.withOpenMarkets)} of the ${plural(registry.entries, "deployer", "deployers")} in the registry run ${formatCount(marketsOpen.byDeployers)} of the ${formatCount(marketsOpen.total)} open markets.`;

  return (
    <Panel
      id="hip4-deployers-glance"
      title="Deployers at a glance"
      suffix={phone ? "the registry" : "the registry and its open markets"}
      flush
      skeleton="kpis"
      skeletonSize={6}
      emptyLabel="No deployer and no open market"
      capture={{ filename: "hip4-deployers-at-a-glance", claim }}
      legend={<Legend items={[{ label: "Contracts are shares of an outcome, not dollars" }, { label: "Collateral: our own method, not Hyperliquid's" }]} />}
      door={hip4Door("Markets")}
      {...state}
    >
      <div className={THREE_BY_TWO}>
        <Ribbon count={6}>
          <RibbonCell
            label="Deployers in the registry"
            value={formatCount(registry.entries)}
            split={[{ value: registry.withOpenMarkets, tone: "hip3" }, { value: registry.withoutOpenMarkets, tone: "muted" }]}
            lines={[
              { label: "With open markets", value: formatCount(registry.withOpenMarkets), share: part(registry.entries > 0 ? registry.withOpenMarkets / registry.entries : null) },
              { label: "With none", value: formatCount(registry.withoutOpenMarkets), share: part(registry.entries > 0 ? registry.withoutOpenMarkets / registry.entries : null) },
            ]}
          />
          <RibbonCell
            label="Open markets"
            value={formatCount(marketsOpen.total)}
            split={[{ value: marketsOpen.byDeployers, tone: "hip3" }, { value: marketsOpen.byProtocol, tone: "muted" }]}
            lines={[
              { label: "Run by deployers", value: formatCount(marketsOpen.byDeployers), share: part(marketsOpen.total > 0 ? marketsOpen.byDeployers / marketsOpen.total : null) },
              { label: "Run by Protocol", value: formatCount(marketsOpen.byProtocol), share: part(marketsOpen.total > 0 ? marketsOpen.byProtocol / marketsOpen.total : null) },
            ]}
          />
          <RibbonCell label="Contracts, 24h" value={g.contracts24h === null ? <NoData reason={WHY.contracts.reason} /> : contractsText(g.contracts24h)} lines={g.contracts24h === null ? [{ label: WHY.contracts.words, value: "" }] : parts("contracts", contractsText)} />
          <RibbonCell label="Collateral, USDC" value={g.collateralUsdc.value === null ? <NoData reason={WHY.collateral.reason} /> : collateralText(g.collateralUsdc.value)} lines={g.collateralUsdc.value === null ? [{ label: WHY.collateral.words, value: "" }] : parts("collateral", collateralText)} />
          <RibbonCell
            label="Delegated addresses"
            value={delegated === null ? <NoData reason={WHY.delegations.reason} /> : formatCount(delegated.distinct)}
            lines={
              delegated === null
                ? [{ label: WHY.delegations.words, value: "" }]
                : range
                  ? [
                      { label: "Most for one deployer", value: formatCount(range.most) },
                      { label: "Fewest", value: formatCount(range.fewest) },
                    ]
                  : []
            }
          />
          <RibbonCell label={phone ? "Deployers' fees" : "Fees earned by deployers"} value={<NoData reason={WHY.fees.reason} />} lines={[{ label: WHY.fees.words, value: "" }]} />
        </Ribbon>
      </div>
    </Panel>
  );
}
