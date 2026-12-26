"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { SpotTokenPage } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { FactList } from "../FactList";
import { originAge, originFacts } from "../origin";

const pick = (page: SpotTokenPage) => page.origin;
const EXPECTED = ["hyperliquid"] as const;

/** Where the token came from: when and by whom it was deployed, or its deploy slot sold. */
export function OriginPanel({ read, split }: { read: ReadState<SpotTokenPage>; split: boolean }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const page = read.data;
  const block = page?.origin ?? null;
  const data = block?.data ?? null;
  const head = page?.head.data ?? null;
  const note = block ? blockNote(block) : null;
  const sale = data?.from === "sale";
  const age = data && page ? originAge(data, page.asOf) : null;
  const claim = head && data?.deployedAt != null ? `${head.token.name} was ${sale ? "sold as a deploy slot" : "deployed"} on ${dayText(data.deployedAt)}.` : undefined;

  return (
    <Panel
      id="spot-token-origin"
      title="Origin"
      suffix="launch"
      capture={{ filename: "spot-token-origin", claim }}
      figures={
        data && (
          <Figures>
            <Figure label={sale ? "Deploy slot sold" : "Deployed"} value={data.deployedAt === null ? <NoData reason="No date of deploy is given for this token" /> : dayText(data.deployedAt)} sub={age ?? "no date given"} />
          </Figures>
        )
      }
      legend={data && note ? <Legend className="!whitespace-normal" items={[{ label: note }]} /> : undefined}
      skeletonSize={5}
      reserveHeight={180}
      {...state}
    >
      {data && <FactList split={split} facts={originFacts(data, head)} />}
    </Panel>
  );
}
