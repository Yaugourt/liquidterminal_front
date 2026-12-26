"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { RankBar } from "@/components/socle/RankBar";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import type { SpotTokenPage, SpotTokenSupply } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { TOKEN_SUPPLY_REASON } from "../../shared/figure-reasons";
import { amountText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { supplyRows } from "../supply";

const pick = (page: SpotTokenPage) => page.supply;
const EXPECTED = ["hyperliquid"] as const;

const circulatingReason = (data: SpotTokenSupply) => {
  const code = data.circulatingReason;
  if (code === null || code === "details_unread") return { short: "not read", long: "The details of this token are not read" };
  return TOKEN_SUPPLY_REASON[code];
};

/** What exists of the token and what circulates, in the token. Never a fully diluted value. */
export function SupplyPanel({ read, unit }: { read: ReadState<SpotTokenPage>; unit: string }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.supply ?? null;
  const data = block?.data ?? null;
  const note = block ? blockNote(block) : null;
  const rows = data ? supplyRows(data) : [];
  const reason = data && data.circulating === null ? circulatingReason(data) : null;
  const claim = data?.circulating != null ? `${amountText(data.circulating)} ${unit} circulate.` : undefined;

  return (
    <Panel
      id="spot-token-supply"
      title="Supply"
      suffix={`in ${unit}`}
      capture={{ filename: "spot-token-supply", claim }}
      figures={
        data && (
          <Figures>
            <Figure
              label="Circulating supply"
              value={data.circulating === null ? <NoData reason={reason?.long ?? "The circulating supply is not read"} /> : amountText(data.circulating)}
              sub={data.circulating === null ? reason?.short : data.circulatingFrom === "details" ? "from the token's details" : "from the market reading"}
            />
          </Figures>
        )
      }
      legend={
        data && (
          <Legend
            className="!whitespace-normal"
            items={[...(data.detailsReadAt !== null ? [{ label: `Token details read ${formatReadTime(data.detailsReadAt, "stamp")}` }] : []), ...(note ? [{ label: note }] : [])]}
          />
        )
      }
      skeletonSize={3}
      reserveHeight={124}
      {...state}
    >
      {data && <RankBar caption={`Supply of ${unit}`} head={["Supply", "", unit]} rows={rows} max={Math.max(1, data.max ?? 0, data.total ?? 0, data.circulating ?? 0)} />}
    </Panel>
  );
}
