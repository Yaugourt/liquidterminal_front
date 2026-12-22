"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell, type RibbonLine } from "@/components/socle/Ribbon";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HIP4_PROTOCOL, type Hip4DeployerPage } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { THREE_BY_TWO, Words } from "../../deployers/cells";
import { deployerScale, plural, WHY } from "../../deployers/labels";
import { deployerLabel } from "../../shared/DeployerName";
import { hip4Door } from "../../shared/doors";
import { collateralText, contractsText } from "../../shared/labels";
import { tradedMarkets } from "../model";
import type { Hip4DeployerPageRead } from "../read";

const pick = (page: Hip4DeployerPage) => page.head;
const EXPECTED = ["hyperliquid"] as const;

/** A line of a cell that is words only, the reason of its dash. */
const words = (label: string): RibbonLine[] => [{ label, value: "" }];

/**
 * The deployer at a glance: its open markets, what they trade and lock with their share of the section, the addresses it
 * delegated to, the fee scale its open outcomes write, and the fees earned, which the service does not keep yet. A
 * deployer with no open market shows its real zeros.
 */
export function ThisDeployerPanel({ read }: { read: Hip4DeployerPageRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const head = read.data?.head.data ?? null;
  if (!head) return null;

  const open = head.marketsOpen;
  const markets = read.data?.markets.data ?? null;
  const traded = markets ? tradedMarkets(markets.rows, markets.total) : null;
  const share = (value: number | null): RibbonLine[] => (value === null || open === 0 ? [] : [{ label: phone ? "Of the section" : "Share of the section", value: pctText(value) }]);
  const scale = deployerScale(head.feeScale, open);
  const label = deployerLabel(head.deployer);
  // The name leads as a label, not as the subject of a sentence: an image of the panel alone still says whose it is.
  const claim = open === 0 ? `${label} · no open market at the read.` : `${label} · ${plural(open, "open market", "open markets")}, ${plural(head.outcomesOpen, "open outcome", "open outcomes")}.`;
  const protocol = head.deployer === HIP4_PROTOCOL;

  return (
    <Panel
      id="hip4-deployer-glance"
      title={protocol ? "Protocol at a glance" : "This deployer"}
      suffix={phone ? undefined : protocol ? "markets and fee scale" : "markets, delegations, fee scale"}
      flush
      skeleton="kpis"
      skeletonSize={6}
      capture={{ filename: `hip4-deployer-${head.deployer}`, claim }}
      legend={<Legend items={[{ label: "Contracts are shares of an outcome, not dollars" }, { label: "Collateral: our own method, not Hyperliquid's" }]} />}
      door={hip4Door("Activity")}
      {...state}
    >
      <div className={THREE_BY_TWO}>
        <Ribbon count={6}>
          <RibbonCell
            label="Open markets"
            value={formatCount(open)}
            split={open > 0 ? [{ value: head.questions, tone: "hip3" }, { value: head.isolated, tone: "muted" }] : undefined}
            lines={
              open === 0
                ? words("no open market")
                : [
                    { label: "Questions", value: formatCount(head.questions) },
                    { label: "Isolated", value: formatCount(head.isolated) },
                    { label: "Open outcomes", value: formatCount(head.outcomesOpen) },
                  ]
            }
          />
          <RibbonCell
            label="Contracts, 24h"
            value={head.contracts24h === null ? <NoData reason={WHY.contracts.reason} /> : contractsText(head.contracts24h)}
            lines={head.contracts24h === null ? words(WHY.contracts.words) : [...share(head.shareOfContracts), ...(traded ? [{ label: phone ? "Traded" : "Markets traded", value: phone ? `${formatCount(traded.traded)}/${formatCount(traded.total)}` : `${formatCount(traded.traded)} of ${formatCount(traded.total)}` }] : [])]}
          />
          <RibbonCell
            label="Collateral, USDC"
            value={head.collateralUsdc === null ? <NoData reason={WHY.collateral.reason} /> : collateralText(head.collateralUsdc)}
            lines={head.collateralUsdc === null ? words(WHY.collateral.words) : share(head.shares.collateralUsdc)}
          />
          <RibbonCell
            label="Delegated addresses"
            value={head.delegates === null ? <NoData reason={(protocol ? WHY.noDelegation : WHY.delegations).reason} /> : formatCount(head.delegates)}
            lines={
              head.delegates === null
                ? words((protocol ? WHY.noDelegation : WHY.delegations).words)
                : head.delegates > 0 && head.delegatesAll !== null
                  ? [{ label: phone ? "Hold them all" : "Hold every permission", value: `${formatCount(head.delegatesAll)} of ${formatCount(head.delegates)}` }]
                  : []
            }
          />
          <RibbonCell
            label="Fee scale"
            value={scale === null ? <NoData reason={WHY.noMarket.reason} /> : head.feeScale?.min === null ? <Words>{scale.main}</Words> : scale.main}
            lines={scale === null ? words("no open market") : words(scale.sub ?? "on every open outcome")}
          />
          <RibbonCell label="Fees earned" value={<NoData reason={WHY.fees.reason} />} lines={words(WHY.fees.words)} />
        </Ribbon>
      </div>
    </Panel>
  );
}
