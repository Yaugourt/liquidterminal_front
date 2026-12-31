"use client";

import type { SourceId } from "@/components/socle/sources";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelView } from "@/components/socle/PanelView";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { useHypeSupplyPage } from "@/services/hype";
import { useReadState } from "../../perpetuals/shared/read";
import { countText, hypeText, shareText, usdText } from "../shared/format";
import { HypeShell, type PanelRowEntry } from "../shared/HypeShell";
import { useHypePanel } from "../shared/panel";
import { useTwinPart } from "../shared/Twin";
import { SUPPLY_FAQ } from "./faq";
import { circulatingParts, concentrationSummary, TITLE } from "./model";
import { BuysVsRewardsPanel } from "./panels/BuysVsRewardsPanel";
import { CirculatingPanel } from "./panels/CirculatingPanel";
import { CohortsPanel } from "./panels/CohortsPanel";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { GenesisPanel } from "./panels/GenesisPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { LaunchPanel } from "./panels/LaunchPanel";
import { LaunchSizesPanel } from "./panels/LaunchSizesPanel";
import { StakingPanel } from "./panels/StakingPanel";
import { TopHoldersPanel } from "./panels/TopHoldersPanel";
import { ValuesPanel } from "./panels/ValuesPanel";
import { WalkPanel } from "./panels/WalkPanel";
import { SupplyReport } from "./SupplyReport";

const HL: readonly SourceId[] = ["hyperliquid"];
const OURS: readonly SourceId[] = ["liquidterminal"];

function Content() {
  const read = useReadState(useHypeSupplyPage());
  const d = read.data;
  const glance = useHypePanel(read, d?.glance ?? null, HL);
  const walk = useHypePanel(read, d?.walk ?? null, HL);
  const values = useHypePanel(read, d?.values ?? null, HL);
  const staking = useHypePanel(read, d?.staking ?? null, HL);
  const cohorts = useHypePanel(read, d?.cohorts ?? null, OURS);
  const genesis = useHypePanel(read, d?.genesis ?? null, HL);
  const top = useHypePanel(read, d?.topHolders ?? null, OURS);
  const concentration = useHypePanel(read, d?.concentration ?? null, OURS);
  const launch = useHypePanel(read, d?.launch ?? null, OURS);
  const buys = useHypePanel(read, d?.buysVsRewards ?? null, HL);
  const part = useTwinPart("table");
  const launchPart = useTwinPart("chart");
  const tables = usePanelView() === "tables";
  const wait = "Loading";
  const where = circulatingParts(d?.glance.data, d?.staking.data);
  const [bought, gone] = [d?.buysVsRewards.data, d?.launch.data];
  const cap = d?.values.data?.rows.find((row) => row.key === "circulating");
  const first = d?.topHolders.data?.rows[0];
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", title: "Supply at a glance", kind: "figures", summary: wait, node: <GlancePanel block={d?.glance ?? null} state={glance} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "buysVsRewards", title: "Does the fund buy more HYPE than staking creates?", kind: "chart", summary: bought ? `${hypeText(bought.meanBoughtHype)} bought a day, ${hypeText(bought.rewards.perDayHype)} of rewards` : wait, node: <BuysVsRewardsPanel block={d?.buysVsRewards ?? null} state={buys} /> },
        { block: "glance", id: "circulating", title: "Where does the circulating HYPE sit?", kind: "chart", summary: where ? `${shareText(where[0].share)} of it is staked` : d ? "The stake or the HyperEVM balance was not read" : wait, node: <CirculatingPanel glance={d?.glance ?? null} staking={d?.staking ?? null} state={glance} /> },
      ],
    },
    { variant: "full", panels: [{ block: "walk", title: TITLE.walk[part], kind: "mixed", size: "wide", summary: d?.walk.data ? "Each part taken from the maximum" : wait, node: <WalkPanel block={d?.walk ?? null} state={walk} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "values", title: "Supply and value", kind: "table", size: "medium", summary: cap ? `Circulating supply worth ${usdText(cap.usd)}` : wait, node: <ValuesPanel block={d?.values ?? null} state={values} /> },
        { block: "staking", title: "Staking", kind: "table", size: "medium", summary: d?.staking.data ? `${shareText(d.staking.data.shareOfTotalSupply)} of total supply` : wait, node: <StakingPanel block={d?.staking ?? null} state={staking} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "cohorts", title: TITLE.cohorts[part], kind: "mixed", size: "medium", summary: d?.cohorts.data ? `${countText(d.cohorts.data.holders)} addresses` : wait, node: <CohortsPanel block={d?.cohorts ?? null} state={cohorts} /> },
        { block: "genesis", title: "Genesis", kind: "table", size: "medium", summary: d?.genesis.data ? `${countText(d.genesis.data.recipients)} addresses at launch` : wait, node: <GenesisPanel block={d?.genesis ?? null} state={genesis} /> },
      ],
    },
    { variant: "full", panels: [{ block: "concentration", title: "How much do the largest addresses hold?", kind: "chart", summary: d?.concentration.data ? concentrationSummary(d.concentration.data) : wait, node: <ConcentrationPanel block={d?.concentration ?? null} state={concentration} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "launch", title: TITLE.launch[launchPart], kind: "mixed", size: tables ? "wide" : "medium", summary: gone ? `${hypeText(gone.totals.hype)} of ${hypeText(gone.totals.launchHype)} HYPE` : wait, node: <LaunchPanel block={d?.launch ?? null} state={launch} /> },
        { block: "launch", id: "launchSizes", title: "Was the launch shared widely?", kind: "chart", summary: gone ? `${countText(gone.checked)} wallets, by size` : wait, node: <LaunchSizesPanel block={d?.launch ?? null} state={launch} /> },
      ],
    },
    { variant: "full", panels: [{ block: "topHolders", title: TITLE.topHolders[part], kind: "mixed", size: "wide", summary: first ? `The largest holds ${hypeText(first.hype)}` : wait, node: <TopHoldersPanel block={d?.topHolders ?? null} state={top} /> }] },
  ];
  return <HypeShell read={read} href="/hype/supply" subject="The HYPE supply" rows={rows} faq={SUPPLY_FAQ} report={(data) => <SupplyReport data={data} onRetry={read.refetch} />} />;
}

/** The Supply page of the HYPE section, Screen and Report from one read. */
export function HypeSupplyPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
