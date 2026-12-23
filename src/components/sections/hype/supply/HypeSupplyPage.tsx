"use client";

import type { SourceId } from "@/components/socle/sources";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { useHypeSupplyPage } from "@/services/hype";
import { useReadState } from "../../perpetuals/shared/read";
import { countText, hypeText, shareText, usdText } from "../shared/format";
import { HypeShell, type PanelRowEntry } from "../shared/HypeShell";
import { useHypePanel } from "../shared/panel";
import { SUPPLY_FAQ } from "./faq";
import { CohortsPanel } from "./panels/CohortsPanel";
import { GenesisPanel } from "./panels/GenesisPanel";
import { GlancePanel } from "./panels/GlancePanel";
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
  const wait = "Loading";
  const cap = d?.values.data?.rows.find((row) => row.key === "circulating");
  const first = d?.topHolders.data?.rows[0];
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", title: "Supply at a glance", summary: wait, node: <GlancePanel block={d?.glance ?? null} state={glance} /> }] },
    { variant: "full", panels: [{ block: "walk", title: "From maximum to circulating", summary: d?.walk.data ? "Each part taken from the maximum" : wait, node: <WalkPanel block={d?.walk ?? null} state={walk} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "values", title: "Supply and value", summary: cap ? `Circulating supply worth ${usdText(cap.usd)}` : wait, node: <ValuesPanel block={d?.values ?? null} state={values} /> },
        { block: "staking", title: "Staking", summary: d?.staking.data ? `${shareText(d.staking.data.shareOfTotalSupply)} of total supply` : wait, node: <StakingPanel block={d?.staking ?? null} state={staking} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "cohorts", title: "Holders by size", summary: d?.cohorts.data ? `${countText(d.cohorts.data.holders)} addresses` : wait, node: <CohortsPanel block={d?.cohorts ?? null} state={cohorts} /> },
        { block: "genesis", title: "Genesis", summary: d?.genesis.data ? `${countText(d.genesis.data.recipients)} addresses at launch` : wait, node: <GenesisPanel block={d?.genesis ?? null} state={genesis} /> },
      ],
    },
    { variant: "full", panels: [{ block: "topHolders", title: "Largest holders", summary: first ? `The largest holds ${hypeText(first.hype)}` : wait, node: <TopHoldersPanel block={d?.topHolders ?? null} state={top} /> }] },
  ];
  return <HypeShell read={read} href="/hype/supply" subject="The HYPE supply" rows={rows} faq={SUPPLY_FAQ} report={(data) => <SupplyReport data={data} onRetry={read.refetch} />} />;
}

/** The Supply page of the HYPE section, Screen and Report from one read. */
export function HypeSupplyPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <Content />
    </ViewModeProvider>
  );
}
